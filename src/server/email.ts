import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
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

export function createEmailVerificationCode(): {
  code: string;
  expiresAt: number;
} {
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const expiresAt = Date.now() + 15 * 60 * 1000;
  return { code, expiresAt };
}

export function hashVerificationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function buildWelcomeVerificationCopy(
  name: string,
  verifyUrl: string,
  verificationCode?: string,
): {
  subject: string;
  plainText: string;
  html: string;
  shortMessage: string;
} {
  const safeName = name.trim() || 'Guest';
  const cleanCode = verificationCode?.trim() || '';
  const subject = cleanCode
    ? `${cleanCode} is your Jane's World verification code`
    : "Welcome to Jane's World — Confirm Your Account";
  const shortMessage = cleanCode
    ? `Enter the 6-digit verification code sent to your email (or click the confirmation link) to activate your Jane's World account.`
    : `Hello ${safeName}, please click the link to confirm your Jane's World account creation and verify your email.`;

  const plainTextLines = [
    `Hello ${safeName},`,
    '',
    `Welcome to Jane's World Unisex Hair Salon!`,
  ];
  if (cleanCode) {
    plainTextLines.push(
      '',
      'Your 6-digit verification code is:',
      cleanCode,
      '',
      'This code expires in 15 minutes. Enter it on the sign-in screen to confirm your email and access your account.',
    );
  }
  plainTextLines.push(
    '',
    'Or click the confirmation link below (valid for 24 hours):',
    verifyUrl,
    '',
    'If you did not request this account, you can safely ignore this email.',
  );
  const plainText = plainTextLines.join('\n');

  const safeHref = escapeHtml(verifyUrl);
  const htmlName = escapeHtml(safeName);
  const htmlCode = escapeHtml(cleanCode);
  const codeBlock = cleanCode
    ? `
          <div style="margin:20px 0 22px;padding:18px 20px;background:#FAF7F5;border:1px solid #E8E0DC;border-radius:12px;text-align:center;">
            <p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#806F69;">
              Your 6-digit verification code
            </p>
            <p style="margin:0;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#231714;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;">
              ${htmlCode}
            </p>
            <p style="margin:8px 0 0;font-size:12px;color:#806F69;">
              Expires in 15 minutes
            </p>
          </div>`
    : '';

  const html = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#FAF7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#231714;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E8E0DC;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:26px 32px;background:#1B120F;color:#FFFFFF;">
          <h1 style="margin:0;font-size:21px;font-weight:700;letter-spacing:-0.02em;">Jane&apos;s World Unisex Hair Salon</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:32px;">
          <h2 style="margin:0 0 10px;font-size:20px;color:#231714;">Hello ${htmlName},</h2>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#4A3B36;">
            ${
              cleanCode
                ? 'Welcome to Jane&apos;s World. Enter this 6-digit code on the verification screen to confirm your email address and unlock your account:'
                : 'Welcome to Jane&apos;s World. Click the button below to confirm your account creation and verify your email address.'
            }
          </p>${codeBlock}
          <p style="margin:18px 0 10px;font-size:13px;line-height:1.5;color:#665550;">
            ${cleanCode ? 'Prefer one click? You can also confirm with this link (expires in 24 hours):' : 'Click below to confirm your email (expires in 24 hours):'}
          </p>
          <p style="margin:14px 0 20px;">
            <a href="${safeHref}" style="display:inline-block;padding:12px 24px;background:#E04843;color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
              Confirm My Account
            </a>
          </p>
          <p style="margin:0;font-size:12px;color:#806F69;">
            If you did not create this account, you can safely ignore this email.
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

function parseSmtpPort(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
    return parsed;
  }
  return 465;
}

function summarizeSmtpError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const responseCode =
    err && typeof err === 'object' && 'responseCode' in err
      ? Number((err as { responseCode?: unknown }).responseCode)
      : 0;
  const message = err instanceof Error ? err.message.toLowerCase() : '';

  if (
    code === 'EAUTH' ||
    responseCode === 535 ||
    message.includes('invalid login') ||
    message.includes('username and password not accepted')
  ) {
    return 'Gmail SMTP rejected the login. Make sure 2-Step Verification is enabled and SMTP_PASS is your 16-character Gmail App Password (not your normal password).';
  }
  if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET' || code === 'ENOTFOUND') {
    return 'Could not connect to the SMTP mail server right now. Check SMTP_HOST and SMTP_PORT and try again.';
  }
  return 'Verification email could not be sent via SMTP right now. Double-check SMTP_USER and SMTP_PASS and try resending.';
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
    return 'Resend is still in testing mode: either configure Gmail SMTP (SMTP_USER + SMTP_PASS) or verify your own domain in resend.com.';
  }
  if (
    (status === 403 || status === 422) &&
    (lower.includes('domain') || lower.includes('from') || lower.includes('sender'))
  ) {
    return `The sender address (${fromAddress}) is not verified in Resend yet. Configure Gmail SMTP (SMTP_USER + SMTP_PASS) or verify your domain in resend.com.`;
  }
  if (status === 429) {
    return 'Email sending limit reached briefly. Please wait a minute and try resending.';
  }
  return `Verification email could not be sent right now (provider status ${status}). Please check your email settings and try again.`;
}

export async function sendWelcomeVerificationEmail(params: {
  to: string;
  name: string;
  verifyUrl: string;
  verificationCode?: string;
  isProd: boolean;
}): Promise<EmailVerificationNotice> {
  const copy = buildWelcomeVerificationCopy(params.name, params.verifyUrl, params.verificationCode);

  const smtpUser = stripQuotes(process.env.SMTP_USER);
  const smtpPass = stripQuotes(process.env.SMTP_PASS).replace(/\s+/g, '');
  if (smtpUser && smtpPass) {
    const smtpHost = stripQuotes(process.env.SMTP_HOST) || 'smtp.gmail.com';
    const smtpPort = parseSmtpPort(stripQuotes(process.env.SMTP_PORT));
    const smtpFrom = stripQuotes(process.env.SMTP_FROM) || `Jane's World <${smtpUser}>`;

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });

      await transporter.sendMail({
        from: smtpFrom,
        to: params.to,
        subject: copy.subject,
        text: copy.plainText,
        html: copy.html,
      });

      return {
        sent: true,
        mode: 'sent',
        provider: 'smtp',
        to: params.to,
        subject: copy.subject,
        message: copy.shortMessage,
      };
    } catch (err) {
      const errCode =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
      console.error('SMTP verification email error:', errCode || 'unknown');
      return {
        sent: false,
        mode: 'failed',
        provider: 'smtp',
        to: params.to,
        subject: copy.subject,
        message: copy.shortMessage,
        error: summarizeSmtpError(err),
        ...(!params.isProd
          ? {
              verifyUrl: params.verifyUrl,
              ...(params.verificationCode ? { previewCode: params.verificationCode } : {}),
            }
          : {}),
      };
    }
  }

  const resendKey = stripQuotes(process.env.RESEND_API_KEY);
  const fromAddress =
    stripQuotes(process.env.EMAIL_FROM) || "Jane's World <onboarding@resend.dev>";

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
          provider: 'resend',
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
        provider: 'resend',
        to: params.to,
        subject: copy.subject,
        message: copy.shortMessage,
        error: summarizeResendError(response.status, providerMessage, fromAddress),
        ...(!params.isProd
          ? {
              verifyUrl: params.verifyUrl,
              ...(params.verificationCode ? { previewCode: params.verificationCode } : {}),
            }
          : {}),
      };
    } catch (err) {
      console.error('Welcome email delivery error:', err instanceof Error ? err.message : 'unknown');
      return {
        sent: false,
        mode: 'failed',
        provider: 'resend',
        to: params.to,
        subject: copy.subject,
        message: copy.shortMessage,
        error: 'Could not reach the email delivery service right now. Please try resending in a moment.',
        ...(!params.isProd
          ? {
              verifyUrl: params.verifyUrl,
              ...(params.verificationCode ? { previewCode: params.verificationCode } : {}),
            }
          : {}),
      };
    }
  }

  return {
    sent: false,
    mode: 'preview',
    to: params.to,
    subject: copy.subject,
    message: copy.shortMessage,
    ...(!params.isProd
      ? {
          verifyUrl: params.verifyUrl,
          ...(params.verificationCode ? { previewCode: params.verificationCode } : {}),
        }
      : {}),
  };
}
