import { useState } from 'react';
import { CheckCircle2, Mail, RefreshCw, X } from 'lucide-react';
import { useApp } from '../store/AppContext';

export function EmailVerificationBanner() {
  const {
    currentUser,
    verificationNotice,
    dismissVerificationNotice,
    verifyEmailToken,
    resendVerificationEmail,
  } = useApp();
  const [busy, setBusy] = useState(false);

  if (!currentUser || !currentUser.email || currentUser.role === 'admin' || currentUser.emailVerified) {
    return null;
  }

  const shouldShow = Boolean(verificationNotice) || currentUser.emailVerified === false;
  if (!shouldShow) return null;

  const extractTokenFromUrl = (url?: string): string | null => {
    if (!url) return null;
    try {
      const parsed = new URL(url, window.location.origin);
      return parsed.searchParams.get('verify_email');
    } catch {
      return null;
    }
  };

  const previewToken = extractTokenFromUrl(verificationNotice?.verifyUrl);

  const handleConfirmNow = async () => {
    if (!previewToken || busy) return;
    setBusy(true);
    try {
      await verifyEmailToken(previewToken);
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await resendVerificationEmail();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="status"
      className="bg-[#FDF0EF] border-b border-[#E04843]/25 px-4 sm:px-6 lg:px-8 py-3.5"
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#E04843]/15 text-[#C53631] flex items-center justify-center shrink-0 mt-0.5">
            <Mail className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="text-xs sm:text-sm text-[#231714] leading-relaxed min-w-0">
            <p className="font-semibold">
              {verificationNotice?.subject || 'Welcome to Glamworld — Please Confirm Your Account'}
            </p>
            <p className="text-[#4A3B36] mt-0.5">
              {verificationNotice?.message ||
                `Hello ${currentUser.name}, welcome! Thank you for choosing Glamworld. Please confirm your account creation using the verification link sent to ${currentUser.email}.`}
            </p>
            {previewToken && (
              <p className="text-[11px] text-[#806F69] mt-1">
                Preview mode: live email delivery activates once <code>RESEND_API_KEY</code> is added. Click Confirm Account below to test verification right away.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 pl-11 md:pl-0">
          {previewToken && (
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmNow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D625C] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Confirm Account</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleResend}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E04843]/35 bg-white hover:bg-[#FAF7F5] disabled:opacity-60 text-[#231714] text-xs font-semibold whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
            <span>Resend Email</span>
          </button>
          {verificationNotice && (
            <button
              type="button"
              onClick={dismissVerificationNotice}
              aria-label="Dismiss verification notice"
              className="p-1.5 rounded-lg text-[#806F69] hover:text-[#231714]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
