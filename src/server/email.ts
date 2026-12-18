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

export async function sendWelcomeVerificationEmail(params: {
  to: string;
  name: string;
  verifyUrl: string;
  isProd: boolean;
}): Promise<EmailVerificationNotice> {
  const copy = buildWelcomeVerificationCopy(params.name, params.verifyUrl);
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress = process.env.EMAIL_FROM?.trim() || 'Glamworld <onboarding@resend.dev>';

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
      console.error('Welcome email delivery returned status:', response.status);
    } catch (err) {
      console.error('Welcome email delivery error:', err instanceof Error ? err.message : 'unknown');
    }
  }

  return {
    sent: true,
    mode: 'preview',
    to: params.to,
    subject: copy.subject,
    message: copy.shortMessage,
    ...(!params.isProd ? { verifyUrl: params.verifyUrl } : {}),
  };
}
