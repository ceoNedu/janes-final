import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Mail, Phone, ShieldCheck } from 'lucide-react';
import { STUDIO_CONTACT } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { ThemeToggle } from './ThemeToggle';

type PortalTab = 'user' | 'admin';
type UserAuthMode = 'login' | 'signup';
type MethodTab = 'email' | 'phone' | 'google';

function isAdminPortalRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const portalParam = params.get('portal')?.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return portalParam === 'admin' || hash === '#admin' || path.endsWith('/admin');
}

function clearAdminPortalRoute(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.delete('portal');
  if (url.hash.toLowerCase() === '#admin') {
    url.hash = '';
  }
  if (url.pathname.replace(/\/+$/, '').toLowerCase().endsWith('/admin')) {
    url.pathname = url.pathname.replace(/\/admin\/?$/i, '') || '/';
  }
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
}

interface AuthGateProps {
  initialMode?: UserAuthMode;
  onBackToPreview?: () => void;
}

export function AuthGate({ initialMode, onBackToPreview }: AuthGateProps = {}) {
  const {
    adminStatus,
    setupAdmin,
    loginUser,
    registerUser,
    sendPhoneOtp,
    verifyPhoneOtp,
    loginWithGoogle,
    loginAdmin,
    pendingVerification,
    clearPendingVerification,
    verifyEmailToken,
    verifyEmailCode,
    resendVerificationEmail,
    capturedRefCode,
  } = useApp();

  const [portal, setPortal] = useState<PortalTab>(() =>
    isAdminPortalRoute() ? 'admin' : 'user',
  );
  const [mode, setMode] = useState<UserAuthMode>(
    capturedRefCode ? 'signup' : initialMode || 'login',
  );
  const [method, setMethod] = useState<MethodTab>('email');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(capturedRefCode);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  const [adminName, setAdminName] = useState('Studio Admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const clearError = () => setError('');

  useEffect(() => {
    const syncPortal = () => {
      setPortal(isAdminPortalRoute() ? 'admin' : 'user');
      setError('');
    };
    window.addEventListener('hashchange', syncPortal);
    window.addEventListener('popstate', syncPortal);
    return () => {
      window.removeEventListener('hashchange', syncPortal);
      window.removeEventListener('popstate', syncPortal);
    };
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    clearError();
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await registerUser({
          name,
          username,
          email,
          password,
          authMethod: 'email',
          referralCodeUsed: referralCode,
        });
        if (!res.ok) setError(res.error || 'Could not create account.');
      } else {
        const res = await loginUser(email, password, 'email');
        if (!res.ok && !res.requiresVerification) setError(res.error || 'Could not sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    if (submitting) return;
    clearError();
    setSubmitting(true);
    try {
      const res = await sendPhoneOtp(phone, name, referralCode, username);
      if (!res.ok) {
        setError(res.error || 'Could not send verification code.');
        return;
      }
      setPreviewOtp(res.previewOtp || null);
      setOtpCode('');
      setOtpSent(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    clearError();
    if (!otpSent) {
      await handleSendOtp();
      return;
    }
    setSubmitting(true);
    try {
      const res = await verifyPhoneOtp(phone, otpCode);
      if (!res.ok) setError(res.error || 'Phone verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    clearError();
    setSubmitting(true);
    try {
      const res = await loginWithGoogle(email, name || email.split('@')[0] || 'Guest', referralCode);
      if (!res.ok && !res.requiresVerification) setError(res.error || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    clearError();
    setSubmitting(true);
    try {
      if (!adminStatus.configured) {
        if (adminPassword.length < 10) {
          setError('Admin password must be at least 10 characters long.');
          return;
        }
        if (adminPassword !== adminConfirmPassword) {
          setError('Admin passwords do not match.');
          return;
        }
        const res = await setupAdmin(adminEmail, adminPassword, adminName);
        if (!res.ok) setError(res.error || 'Could not complete admin setup.');
      } else {
        const res = await loginAdmin(adminEmail, adminPassword);
        if (!res.ok) setError(res.error || 'Invalid admin credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-[#FAF7F5] dark:bg-[#140F0D] px-5 py-8 sm:p-8 transition-colors duration-200">
      {onBackToPreview && portal === 'user' && !pendingVerification && (
        <button
          type="button"
          onClick={onBackToPreview}
          className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20 h-10 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#221A17] hover:bg-[#FAF7F5] dark:hover:bg-[#2C221E] text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] transition-colors"
        >
          ← Back to site
        </button>
      )}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle variant="labeled" />
      </div>

      <main className="w-full max-w-md flex flex-col items-center pt-10 sm:pt-4">
        <div className="flex flex-col items-center text-center mb-5">
          <div
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#E04843] to-[#231714] dark:from-[#E04843] dark:to-[#4A2520] text-white flex items-center justify-center shadow-sm ring-1 ring-[#E04843]/20 mb-2.5"
          >
            <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
              <path
                d="M12.5 10v10.2c0 3.2-1.8 5.2-4.6 5.2-1.1 0-2-.3-2.7-.9"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 11l2.7 14 3.3-9.5 3.3 9.5 2.7-14"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="font-display text-2xl font-bold tracking-tight text-[#231714] dark:text-[#F5EFEA] leading-tight">
            Jane&apos;s World
          </span>
          <span className="text-xs font-medium text-[#665550] dark:text-[#B8A9A1] mt-0.5">
            Unisex Hair Salon
          </span>
        </div>

        <div className="w-full bg-white dark:bg-[#1C1614] border border-[#E8E0DC] dark:border-[#322723] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
              {portal === 'admin'
                ? adminStatus.configured
                  ? 'Admin Console Sign In'
                  : 'Claim Admin Access'
                : pendingVerification
                  ? 'Verify your email'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
              {portal === 'admin'
                ? adminStatus.configured
                  ? 'Restricted access for authorized studio managers and owners.'
                  : 'One-time setup: choose a strong admin password to lock your studio console.'
                : pendingVerification
                  ? `Confirm your email address (${pendingVerification.email}) to unlock your account.`
                  : 'Sign in or register using Email, Phone, or Google.'}
            </p>
          </div>

          {portal === 'user' && pendingVerification && (
            <div className="space-y-4">
              {pendingVerification.notice?.mode === 'failed' ? (
                <div className="rounded-xl border border-[#E04843]/30 bg-[#FDF0EF] dark:bg-[#E04843]/15 p-4 text-xs text-[#7F1D1D] dark:text-[#FECACA] leading-relaxed space-y-2">
                  <p className="font-semibold text-sm">Verification email could not be delivered</p>
                  <p>
                    Your account for <strong>{pendingVerification.email}</strong> was created and
                    stays locked until verified, but the email provider returned an error:
                  </p>
                  <p className="font-medium">
                    {pendingVerification.notice.error ||
                      'Please check your email settings and click Resend Verification Code.'}
                  </p>
                </div>
              ) : pendingVerification.notice?.mode === 'preview' &&
                !pendingVerification.notice?.verifyUrl &&
                !pendingVerification.notice?.previewCode ? (
                <div className="rounded-xl border border-[#B45309]/30 bg-[#FFFBEB] dark:bg-[#78350F]/20 p-4 text-xs text-[#92400E] dark:text-[#FDE68A] leading-relaxed space-y-2">
                  <p className="font-semibold text-sm">Email delivery is not configured yet</p>
                  <p>
                    Your account for <strong>{pendingVerification.email}</strong> was created and
                    stays locked until verified. Configure Gmail SMTP (<code>SMTP_USER</code> and{' '}
                    <code>SMTP_PASS</code>) or <code>RESEND_API_KEY</code> on the server to send
                    real verification codes.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#0F766E]/25 bg-[#F0FAF9] dark:bg-[#0F766E]/15 p-4 text-xs text-[#115E59] dark:text-[#99F6E4] leading-relaxed space-y-2">
                  <p className="font-semibold text-sm">Enter your 6-digit verification code</p>
                  <p>
                    We sent a 6-digit code and confirmation link to{' '}
                    <strong>{pendingVerification.email}</strong>. Check your Inbox as well as
                    Spam/Junk, then enter the code below to sign in right away.
                  </p>
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (submitting) return;
                  const cleanCode = emailCode.replace(/\D+/g, '').slice(0, 6);
                  if (cleanCode.length !== 6) {
                    setError('Please enter the 6-digit verification code from your email.');
                    return;
                  }
                  setSubmitting(true);
                  clearError();
                  try {
                    const res = await verifyEmailCode(pendingVerification.email, cleanCode);
                    if (!res.ok) setError(res.error || 'Verification failed.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label
                    htmlFor="email-verify-code"
                    className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1.5"
                  >
                    6-digit code from your email
                  </label>
                  <input
                    id="email-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full h-12 px-4 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-center font-mono text-xl font-bold tracking-[0.35em] text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]/60 placeholder:tracking-[0.35em]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || emailCode.length !== 6}
                  className="w-full h-11 rounded-xl bg-[#E04843] hover:bg-[#C53631] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? 'Verifying...' : 'Verify Code & Sign In'}
                </button>
              </form>

              {(pendingVerification.notice?.previewCode || pendingVerification.notice?.verifyUrl) && (
                <div className="rounded-xl border border-[#E04843]/30 bg-[#FDF0EF] dark:bg-[#E04843]/15 p-4 text-xs text-[#7F1D1D] dark:text-[#FECACA] space-y-2.5">
                  <p>
                    Preview mode: live email delivery activates once <code>SMTP_USER</code> /{' '}
                    <code>SMTP_PASS</code> (Gmail App Password) or <code>RESEND_API_KEY</code> is
                    configured.
                  </p>
                  {pendingVerification.notice?.previewCode && (
                    <p className="text-sm font-semibold">
                      Preview code:{' '}
                      <span className="font-mono tracking-[0.2em]">
                        {pendingVerification.notice.previewCode}
                      </span>
                    </p>
                  )}
                  {pendingVerification.notice?.verifyUrl && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={async () => {
                        const raw = new URL(pendingVerification.notice!.verifyUrl!).searchParams.get(
                          'verify_email',
                        );
                        if (!raw) return;
                        setSubmitting(true);
                        clearError();
                        try {
                          const res = await verifyEmailToken(raw);
                          if (!res.ok) setError(res.error || 'Verification failed.');
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                      className="w-full h-9 rounded-lg border border-[#E04843]/40 bg-white dark:bg-[#221A17] hover:bg-[#FAF7F5] dark:hover:bg-[#2C221E] disabled:opacity-60 text-[#C53631] dark:text-[#F89C98] text-xs font-semibold transition-colors"
                    >
                      {submitting ? 'Verifying...' : 'Confirm via Link Instead (Preview)'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  clearError();
                  try {
                    const res = await resendVerificationEmail(pendingVerification.email);
                    if (res.ok) setEmailCode('');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="w-full h-11 rounded-xl bg-[#231714] dark:bg-[#3A2D28] hover:bg-[#3A2A25] dark:hover:bg-[#4A3B35] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {submitting ? 'Sending...' : 'Resend Code & Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  clearPendingVerification();
                  setEmailCode('');
                  setMode('login');
                  clearError();
                }}
                className="w-full text-xs font-semibold text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-white py-1"
              >
                Back to Sign In
              </button>
            </div>
          )}

          {/* Admin portal is only reachable via the private admin URL (?portal=admin or #admin). */}
          {portal === 'admin' && (
            <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-[#231714]/15 dark:border-[#E04843]/30 bg-[#FAF7F5] dark:bg-[#261D1A] px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#231714] dark:text-[#F5EFEA]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
                Private Admin Console
              </span>
              <button
                type="button"
                onClick={() => {
                  clearAdminPortalRoute();
                  setPortal('user');
                  clearError();
                }}
                className="font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline whitespace-nowrap"
              >
                Back to user sign in
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#E04843]/30 bg-[#FDF0EF] dark:bg-[#E04843]/15 px-3.5 py-2.5 text-xs font-medium text-[#A12622] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          {portal === 'user' && !pendingVerification ? (
            <>
              <div className="grid grid-cols-3 gap-1.5 mb-5">
                {[
                  { id: 'email' as MethodTab, label: 'Email', icon: Mail },
                  { id: 'phone' as MethodTab, label: 'Phone', icon: Phone },
                  { id: 'google' as MethodTab, label: 'Google', icon: KeyRound },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMethod(id);
                      setOtpSent(false);
                      setPreviewOtp(null);
                      clearError();
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                      method === id
                        ? 'border-[#E04843] bg-[#FDF0EF] dark:bg-[#E04843]/20 text-[#C53631] dark:text-[#F89C98]'
                        : 'border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#221A17] text-[#665550] dark:text-[#C5B8B1] hover:border-[#C9BDB8] dark:hover:border-[#5C4942]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>

              {method === 'email' && (
                <form onSubmit={handleEmailAuth} className="space-y-3.5">
                  {mode === 'signup' && (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Chidinma Osei"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                          Username
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={username}
                          onChange={(e) =>
                            setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30))
                          }
                          placeholder="e.g. chidinma_o"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={mode === 'signup' ? 8 : 1}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
                    />
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                        Referral Code (optional)
                      </label>
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="e.g. JW-JANE0001"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm uppercase tracking-wide text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] placeholder:normal-case placeholder:tracking-normal"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 bg-[#E04843] hover:bg-[#C53631] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 mt-1"
                  >
                    <span>
                      {submitting
                        ? 'Please wait...'
                        : mode === 'signup'
                          ? 'Create Account & Enter'
                          : 'Sign In'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <p className="text-center text-xs text-[#665550] dark:text-[#B8A9A1] pt-1">
                    {mode === 'signup' ? 'Already have an account?' : 'New to Jane’s World?'}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode(mode === 'signup' ? 'login' : 'signup');
                        clearError();
                      }}
                      className="font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline"
                    >
                      {mode === 'signup' ? 'Sign in here' : 'Create an account'}
                    </button>
                  </p>
                </form>
              )}

              {method === 'phone' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      disabled={otpSent}
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0803 555 0199"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA] disabled:bg-[#FAF7F5] dark:disabled:bg-[#261D1A]"
                    />
                  </div>

                  {!otpSent && (
                    <>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                            Full Name (new account)
                          </label>
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Zainab Yusuf"
                            className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                            Username (optional)
                          </label>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) =>
                              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30))
                            }
                            placeholder="e.g. zainab_y"
                            className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                          Referral Code (optional)
                        </label>
                        <input
                          type="text"
                          value={referralCode}
                          onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                          placeholder="e.g. JW-JANE0001"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm uppercase tracking-wide text-[#231714] dark:text-[#F5EFEA]"
                        />
                      </div>
                    </>
                  )}

                  {otpSent && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-[#FAF7F5] dark:bg-[#241B18] px-3.5 py-2.5 text-xs text-[#231714] dark:text-[#EDE4DF]">
                        {previewOtp ? (
                          <>
                            Preview verification code for <strong>{phone}</strong>:{' '}
                            <span className="font-semibold tabular-nums text-[#C53631] dark:text-[#F89C98]">
                              {previewOtp}
                            </span>{' '}
                            (expires in 5 minutes)
                          </>
                        ) : (
                          <>
                            A 6-digit verification code has been sent to <strong>{phone}</strong>.
                            It expires in 5 minutes.
                          </>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                          Enter 6-digit Code
                        </label>
                        <input
                          type="text"
                          required
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter code"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm tracking-widest tabular-nums text-[#231714] dark:text-[#F5EFEA]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 bg-[#E04843] hover:bg-[#C53631] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    {submitting
                      ? 'Please wait...'
                      : otpSent
                        ? 'Verify & Sign In'
                        : 'Send Verification Code'}
                  </button>

                  {otpSent && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                        setPreviewOtp(null);
                      }}
                      className="w-full text-xs text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-white font-medium"
                    >
                      Use a different phone number
                    </button>
                  )}
                </form>
              )}

              {method === 'google' && (
                <form onSubmit={handleGoogleSubmit} className="space-y-4">
                  <p className="text-xs text-[#665550] dark:text-[#C5B8B1] leading-relaxed bg-[#FAF7F5] dark:bg-[#241B18] border border-[#E8E0DC] dark:border-[#3A2D28] rounded-xl p-3">
                    Enter your Google account details to continue directly into Jane&apos;s World.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                      Google Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Precious Adebayo"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                      Google Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                      Referral Code (optional)
                    </label>
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="e.g. JW-JANE0001"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm uppercase tracking-wide text-[#231714] dark:text-[#F5EFEA]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 bg-[#231714] dark:bg-[#E04843] hover:bg-[#3A2A25] dark:hover:bg-[#C53631] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    {submitting ? 'Signing in...' : 'Continue with Google'}
                  </button>
                </form>
              )}
            </>
          ) : portal === 'user' && pendingVerification ? null : adminStatus.loading ? (
            <p className="py-8 text-center text-sm text-[#665550] dark:text-[#B8A9A1]">
              Checking admin status...
            </p>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {!adminStatus.configured && (
                <div className="rounded-xl border border-[#0F766E]/25 bg-[#F0FAF9] dark:bg-[#0F766E]/15 px-4 py-3 text-xs text-[#115E59] dark:text-[#99F6E4] leading-relaxed">
                  First-run setup: create the administrator account now. Once saved, this setup
                  screen locks permanently and requires your password to sign in.
                </div>
              )}

              {!adminStatus.configured && (
                <div>
                  <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                    Admin Name
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Studio Admin"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="Enter authorized admin email"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                  {adminStatus.configured ? 'Admin Password' : 'Choose Admin Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={adminStatus.configured ? 1 : 10}
                  autoComplete={adminStatus.configured ? 'current-password' : 'new-password'}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder={
                    adminStatus.configured ? 'Enter admin password' : 'At least 10 characters'
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                />
              </div>

              {!adminStatus.configured && (
                <div>
                  <label className="block text-xs font-medium text-[#231714] dark:text-[#EDE4DF] mb-1">
                    Confirm Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    autoComplete="new-password"
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder="Re-enter admin password"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#16100E] text-sm text-[#231714] dark:text-[#F5EFEA]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 bg-[#231714] dark:bg-[#E04843] hover:bg-[#3A2A25] dark:hover:bg-[#C53631] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Please wait...'
                    : adminStatus.configured
                      ? 'Enter Admin Console'
                      : 'Lock & Create Admin Account'}
                </span>
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-[11px] text-[#806F69] dark:text-[#A3938B]">
            Questions before booking? Reach us at {STUDIO_CONTACT.phone}
          </p>
        </div>
      </main>
    </div>
  );
}
