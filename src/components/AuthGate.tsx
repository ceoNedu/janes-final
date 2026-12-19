import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { PHOTOS, STUDIO_CONTACT } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { StudioImage } from './StudioImage';

type PortalTab = 'user' | 'admin';
type UserAuthMode = 'login' | 'signup';
type MethodTab = 'email' | 'phone' | 'google';

export function AuthGate() {
  const {
    adminStatus,
    setupAdmin,
    loginUser,
    registerUser,
    sendPhoneOtp,
    verifyPhoneOtp,
    loginWithGoogle,
    loginAdmin,
    capturedRefCode,
  } = useApp();

  const [portal, setPortal] = useState<PortalTab>('user');
  const [mode, setMode] = useState<UserAuthMode>(capturedRefCode ? 'signup' : 'login');
  const [method, setMethod] = useState<MethodTab>('email');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(capturedRefCode);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  const [adminName, setAdminName] = useState('Studio Admin');
  const [adminEmail, setAdminEmail] = useState(adminStatus.adminEmailHint || '');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const clearError = () => setError('');

  useEffect(() => {
    if (!adminEmail && adminStatus.adminEmailHint) {
      setAdminEmail(adminStatus.adminEmailHint);
    }
  }, [adminStatus.adminEmailHint, adminEmail]);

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
          phone,
          password,
          authMethod: 'email',
          referralCodeUsed: referralCode,
        });
        if (!res.ok) setError(res.error || 'Could not create account.');
      } else {
        const res = await loginUser(email, password, 'email');
        if (!res.ok) setError(res.error || 'Could not sign in.');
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
      if (!res.ok) setError(res.error || 'Google sign-in failed.');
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
    <div className="min-h-screen bg-[#1B120F] grid lg:grid-cols-12">
      {/* Left unisex editorial showcase collage */}
      <div className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-10 xl:p-12 overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <span className="font-display text-2xl font-bold tracking-tight text-white">
            Jane&apos;s World
          </span>
          <span className="text-xs font-medium text-white/70 tracking-wide">
            Unisex Hair &amp; Grooming Studio
          </span>
        </div>

        {/* 3-photo balanced unisex collage */}
        <div className="relative z-10 my-8 grid grid-cols-12 gap-4 items-stretch h-[420px]">
          <div className="col-span-7 h-full">
            <StudioImage
              src={PHOTOS.heroSalon}
              alt="Women's styling and braiding session at Jane's World"
              containerClassName="w-full h-full rounded-2xl bg-[#2A1D19]"
              subLabel="Hair & Wig Studio"
              priceLabel="₦8,000 – ₦30,000"
            />
          </div>
          <div className="col-span-5 flex flex-col gap-4 h-full">
            <div className="flex-1 min-h-0">
              <StudioImage
                src={PHOTOS.salonFullInterior}
                alt="Bright modern interior of Jane's World hair and grooming studio"
                containerClassName="w-full h-full rounded-2xl bg-[#2A1D19]"
                subLabel="Inside the Studio"
                priceLabel="Modern Lounge"
              />
            </div>
            <div className="flex-1 min-h-0">
              <StudioImage
                src={PHOTOS.childHaircut}
                alt="Gentle children's haircut chair at Jane's World"
                containerClassName="w-full h-full rounded-2xl bg-[#2A1D19]"
                subLabel="Kids' Cuts"
                priceLabel="₦1,500"
              />
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-3">
          <h1 className="font-display text-4xl font-bold text-white leading-[1.1] text-balance">
            Built for everyone who walks through the door.
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-white/75 tabular-nums pt-1">
            <span>Wigs &amp; Frontals</span>
            <span aria-hidden="true">·</span>
            <span>Knotless Braids</span>
            <span aria-hidden="true">·</span>
            <span>Men&apos;s Fades</span>
            <span aria-hidden="true">·</span>
            <span>Kids&apos; Grooming</span>
            <span aria-hidden="true">·</span>
            <span>Hair Maintenance</span>
          </div>
        </div>
      </div>

      {/* Right crisp login panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-[#FAF7F5]">
        <div className="w-full max-w-md bg-white border border-[#E8E0DC] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="lg:hidden mb-6 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold tracking-tight text-[#231714]">
              Jane&apos;s World
            </span>
            <span className="text-[11px] font-medium text-[#665550]">
              Unisex Studio
            </span>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#231714] tracking-tight">
              {portal === 'admin'
                ? adminStatus.configured
                  ? 'Admin Console Sign In'
                  : 'Claim Admin Access'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-[#665550]">
              {portal === 'admin'
                ? adminStatus.configured
                  ? 'Restricted access for authorized studio managers and owners.'
                  : 'One-time setup: choose a strong admin password to lock your studio console.'
                : 'Sign in or register to book stylists, barbers, and manage your appointments.'}
            </p>
          </div>

          {/* Portal switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3ECE6] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setPortal('user');
                clearError();
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                portal === 'user'
                  ? 'bg-white text-[#231714] shadow-sm'
                  : 'text-[#665550] hover:text-[#231714]'
              }`}
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              Login as User
            </button>
            <button
              type="button"
              onClick={() => {
                setPortal('admin');
                clearError();
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                portal === 'admin'
                  ? 'bg-[#231714] text-white shadow-sm'
                  : 'text-[#665550] hover:text-[#231714]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Login as Admin
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#E04843]/30 bg-[#FDF0EF] px-3.5 py-2.5 text-xs font-medium text-[#A12622]"
            >
              {error}
            </div>
          )}

          {portal === 'user' ? (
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
                        ? 'border-[#E04843] bg-[#FDF0EF] text-[#C53631]'
                        : 'border-[#E8E0DC] bg-white text-[#665550] hover:border-[#C9BDB8]'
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
                        <label className="block text-xs font-medium text-[#231714] mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Chidinma Osei"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] mb-1">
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
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
                    />
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-medium text-[#231714] mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 0803 123 4567"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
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
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
                    />
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-medium text-[#231714] mb-1">
                        Referral Code (optional)
                      </label>
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="e.g. JW-JANE0001"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm uppercase tracking-wide text-[#231714] placeholder:text-[#9A8A85] placeholder:normal-case placeholder:tracking-normal"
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

                  <p className="text-center text-xs text-[#665550] pt-1">
                    {mode === 'signup' ? 'Already have an account?' : 'New to Jane’s World?'}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode(mode === 'signup' ? 'login' : 'signup');
                        clearError();
                      }}
                      className="font-semibold text-[#C53631] hover:underline"
                    >
                      {mode === 'signup' ? 'Sign in here' : 'Create an account'}
                    </button>
                  </p>
                </form>
              )}

              {method === 'phone' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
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
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] disabled:bg-[#FAF7F5]"
                    />
                  </div>

                  {!otpSent && (
                    <>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#231714] mb-1">
                            Full Name (new account)
                          </label>
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Zainab Yusuf"
                            className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#231714] mb-1">
                            Username (optional)
                          </label>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) =>
                              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30))
                            }
                            placeholder="e.g. zainab_y"
                            className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] mb-1">
                          Referral Code (optional)
                        </label>
                        <input
                          type="text"
                          value={referralCode}
                          onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                          placeholder="e.g. JW-JANE0001"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm uppercase tracking-wide"
                        />
                      </div>
                    </>
                  )}

                  {otpSent && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] px-3.5 py-2.5 text-xs text-[#231714]">
                        {previewOtp ? (
                          <>
                            Preview verification code for <strong>{phone}</strong>:{' '}
                            <span className="font-semibold tabular-nums text-[#C53631]">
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
                        <label className="block text-xs font-medium text-[#231714] mb-1">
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
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm tracking-widest tabular-nums text-[#231714]"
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
                      className="w-full text-xs text-[#665550] hover:text-[#231714] font-medium"
                    >
                      Use a different phone number
                    </button>
                  )}
                </form>
              )}

              {method === 'google' && (
                <form onSubmit={handleGoogleSubmit} className="space-y-4">
                  <p className="text-xs text-[#665550] leading-relaxed bg-[#FAF7F5] border border-[#E8E0DC] rounded-xl p-3">
                    Enter your Google account details to continue directly into Jane&apos;s World.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
                      Google Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Precious Adebayo"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
                      Google Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
                      Referral Code (optional)
                    </label>
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="e.g. JW-JANE0001"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm uppercase tracking-wide"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 bg-[#231714] hover:bg-[#3A2A25] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    {submitting ? 'Signing in...' : 'Continue with Google'}
                  </button>
                </form>
              )}
            </>
          ) : adminStatus.loading ? (
            <p className="py-8 text-center text-sm text-[#665550]">Checking admin status...</p>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {!adminStatus.configured && (
                <div className="rounded-xl border border-[#0F766E]/25 bg-[#F0FAF9] px-4 py-3 text-xs text-[#115E59] leading-relaxed">
                  First-run setup: create the administrator account now. Once saved, this setup
                  screen locks permanently and requires your password to sign in.
                </div>
              )}

              {!adminStatus.configured && (
                <div>
                  <label className="block text-xs font-medium text-[#231714] mb-1">
                    Admin Name
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Studio Admin"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#231714] mb-1">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@janesworld.ng"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#231714] mb-1">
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
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                />
              </div>

              {!adminStatus.configured && (
                <div>
                  <label className="block text-xs font-medium text-[#231714] mb-1">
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
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 bg-[#231714] hover:bg-[#3A2A25] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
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

          <p className="mt-6 text-center text-[11px] text-[#806F69]">
            Questions before booking? Reach us at {STUDIO_CONTACT.phone}
          </p>
        </div>
      </div>
    </div>
  );
}
