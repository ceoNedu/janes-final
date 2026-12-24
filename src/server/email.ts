import crypto from 'node:crypto';
import type { EmailVerificationNotice } from '../types.ts';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createEmailVerificationToken(): {
  rawToken: string;
  tokenHash: string;
  expiresAt: number;
} {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  return { rawToken, tokenHash, expiresAt };
}

export function hashVerificationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function buildWelcomeVerificationCopy(name: string, verifyUrl: string): {
  subject: string;
  plainText: string;
  html: string;
  shortMessage: string;
} {
  const safeName = name.trim() || 'Guest';
  const subject = 'Welcome to Glamworld — Please Confirm Your Account';
  const shortMessage = `Hello ${safeName}, welcome! Thank you for choosing Glamworld. Please click the link to confirm your account creation and verify your email.`;
  const plainText = [
    `Hello ${safeName},`,
    '',
    `Dear ${safeName}, welcome! Thank you for choosing Glamworld.`,
    'Please click the link below to confirm your account creation and complete your email verification:',
    verifyUrl,
    '',
    'This link expires in 24 hours. If you did not create this account, you can safely ignore this email.',
  ].join('\n');

  const safeHref = escapeHtml(verifyUrl);
  const htmlName = escapeHtml(safeName);
  const html = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#FAF7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#231714;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E8E0DC;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px;background:#1B120F;color:#FFFFFF;">
          <h1 style="margin:0;font-size:22px;font-weight:700;letter-spacing:-0.02em;">Glamworld · Jane&apos;s World</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:32px;">
          <h2 style="margin:0 0 12px;font-size:20px;color:#231714;">Hello ${htmlName},</h2>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#4A3B36;">
            Dear ${htmlName}, welcome! Thank you for choosing Glamworld. Please click the button below to confirm your account creation and verify your email address.
          </p>
          <p style="margin:24px 0;">
            <a href="${safeHref}" style="display:inline-block;padding:12px 24px;background:#E04843;color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
              Confirm My Account
            </a>
          </p>
          <p style="margin:0 0 8px;font-size:12px;color:#806F69;">
            Or copy and paste this link into your browser:
          </p>
          <p style="margin:0 0 20px;font-size:12px;color:#C53631;word-break:break-all;">
            ${safeHref}
          </p>
          <p style="margin:0;font-size:12px;color:#806F69;">
            This verification link expires in 24 hours.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  return { subject, plainText, html, shortMessage };
}

function stripQuotes(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function summarizeResendError(status: number, rawMessage: string, fromAddress: string): string {
  const lower = rawMessage.toLowerCase();
  if (status === 401 || lower.includes('api key is invalid') || lower.includes('unauthorized')) {
    return 'Email service rejected the API key. Double-check RESEND_API_KEY in your environment variables.';
  }
  if (
    status === 403 &&
    (lower.includes('only send testing emails') ||
      lower.includes('verify a domain') ||
      lower.includes('not verified'))
  ) {
    return 'Resend is still in testing mode: verify your own domain in resend.com and set EMAIL_FROM to an address on that domain to deliver emails to other users.';
  }
  if (
    (status === 403 || status === 422) &&
    (lower.includes('domain') || lower.includes('from') || lower.includes('sender'))
  ) {
    return `The sender address (${fromAddress}) is not verified in Resend yet. Verify that domain in resend.com and update EMAIL_FROM.`;
  }
  if (status === 429) {
    return 'Email sending limit reached briefly. Please wait a minute and try resending.';
  }
  return `Verification email could not be sent right now (provider status ${status}). Please check your Resend configuration and try again.`;
}

export async function sendWelcomeVerificationEmail(params: {
  to: string;
  name: string;
  verifyUrl: string;
  isProd: boolean;
}): Promise<EmailVerificationNotice> {
  const copy = buildWelcomeVerificationCopy(params.name, params.verifyUrl);
  const resendKey = stripQuotes(process.env.RESEND_API_KEY);
  const fromAddress =
    stripQuotes(process.env.EMAIL_FROM) || 'Glamworld <onboarding@resend.dev>';

  if (resendKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject: copy.subject,
          html: copy.html,
          text: copy.plainText,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        return {
          sent: true,
          mode: 'sent',
          to: params.to,
          subject: copy.subject,
          message: copy.shortMessage,
        };
      }
      let providerMessage = '';
      try {
        const errBody = (await response.json()) as { message?: string; name?: string };
        providerMessage = typeof errBody?.message === 'string' ? errBody.message : '';
      } catch {
        // Ignore non-JSON provider error bodies.
      }
      console.error('Welcome email delivery returned status:', response.status, providerMessage);
      return {
        sent: false,
        mode: 'failed',
        to: params.to,
        subject: copy.subject,
        message: copy.shortMessage,
        error: summarizeResendError(response.status, providerMessage, fromAddress),
        ...(!params.isProd ? { verifyUrl: params.verifyUrl } : {}),
      };
    } catch (err) {
      console.error('Welcome email delivery error:', err instanceof Error ? err.message : 'unknown');
      return {
        sent: false,
        mode: 'failed',
        to: params.to,
        subject: copy.subject,
        message: copy.shortMessage,
        error: 'Could not reach the email delivery service right now. Please try resending in a moment.',
        ...(!params.isProd ? { verifyUrl: params.verifyUrl } : {}),
      };
    }
  }

  return {
    sent: false,
    mode: 'preview',
    to: params.to,
    subject: copy.subject,
    message: copy.shortMessage,
    ...(!params.isProd ? { verifyUrl: params.verifyUrl } : {}),
  };
}
