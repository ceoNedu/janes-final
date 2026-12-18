import React, { useState } from 'react';
import { ArrowRight, KeyRound, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { PHOTOS, STUDIO_CONTACT } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { StudioImage } from './StudioImage';

type PortalTab = 'user' | 'admin';
type UserAuthMode = 'login' | 'signup';
type MethodTab = 'email' | 'phone' | 'google';

export function AuthGate() {
  const {
    loginUser,
    registerUser,
    loginWithPhoneOtp,
    loginWithGoogle,
    loginAdmin,
    capturedRefCode,
  } = useApp();

  const [portal, setPortal] = useState<PortalTab>('user');
  const [mode, setMode] = useState<UserAuthMode>(capturedRefCode ? 'signup' : 'login');
  const [method, setMethod] = useState<MethodTab>('email');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(capturedRefCode);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [expectedOtp, setExpectedOtp] = useState('');

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [error, setError] = useState('');
  const clearError = () => setError('');

  const handleEmailAuth = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (mode === 'signup') {
      const res = registerUser({
        name,
        email,
        phone,
        password,
        authMethod: 'email',
        referralCodeUsed: referralCode,
      });
      if (!res.ok) setError(res.error || 'Could not create account.');
    } else {
      const res = loginUser(email, password, 'email');
      if (!res.ok) setError(res.error || 'Could not sign in.');
    }
  };

  const handleSendOtp = () => {
    clearError();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) {
      setError('Enter a valid phone number (at least 7 digits) to receive your code.');
      return;
    }
    const generated = String(100000 + (digits.charCodeAt(digits.length - 1) * 7919) % 899999);
    setExpectedOtp(generated);
    setOtpCode('');
    setOtpSent(true);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    if (!otpSent) {
      handleSendOtp();
      return;
    }
    if (otpCode.trim() !== expectedOtp) {
      setError('The verification code does not match. Check the code shown above and try again.');
      return;
    }
    const res = loginWithPhoneOtp(phone, name, referralCode);
    if (!res.ok) setError(res.error || 'Phone verification failed.');
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    const res = loginWithGoogle(email, name || email.split('@')[0] || 'Guest', referralCode);
    if (!res.ok) setError(res.error || 'Google sign-in failed.');
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    const res = loginAdmin(adminEmail, adminPassword);
    if (!res.ok) setError(res.error || 'Invalid admin credentials.');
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
                src={PHOTOS.maleHaircut}
                alt="Precision men's fade haircut at Jane's World barbershop"
                containerClassName="w-full h-full rounded-2xl bg-[#2A1D19]"
                subLabel="Men's Grooming"
                priceLabel="₦3,000"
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
                ? 'Admin Console Sign In'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-[#665550]">
              {portal === 'admin'
                ? 'Restricted access for authorized studio managers and owners.'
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
                    <div>
                      <label className="block text-xs font-medium text-[#231714] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Chidinma Osei or David Musa"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#231714] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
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
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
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
                    className="w-full h-11 bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 mt-1"
                  >
                    <span>{mode === 'signup' ? 'Create Account & Enter' : 'Sign In'}</span>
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
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0803 555 0199"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714] disabled:bg-[#FAF7F5]"
                    />
                  </div>

                  {!otpSent && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] mb-1">
                          Full Name (for new accounts)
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
                        Demo verification code sent to <strong>{phone}</strong>:{' '}
                        <span className="font-semibold tabular-nums text-[#C53631]">
                          {expectedOtp}
                        </span>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#231714] mb-1">
                          Enter 6-digit Code
                        </label>
                        <input
                          type="text"
                          required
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
                    className="w-full h-11 bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    {otpSent ? 'Verify & Sign In' : 'Send Verification Code'}
                  </button>

                  {otpSent && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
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
                    className="w-full h-11 bg-[#231714] hover:bg-[#3A2A25] text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    Continue with Google
                  </button>
                </form>
              )}
            </>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#E8E0DC] bg-[#F3ECE6] px-4 py-3 text-xs text-[#4A3B36] space-y-1">
                <p className="font-semibold text-[#231714]">Admin demo sign-in</p>
                <p>
                  Email: <span className="font-semibold text-[#231714]">admin@janesworld.ng</span>
                </p>
                <p>
                  Password: <span className="font-semibold text-[#231714]">JaneAdmin2026!</span>
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#231714] mb-1">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@janesworld.ng"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#231714] mb-1">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] text-sm text-[#231714]"
                />
              </div>
              <button
                type="submit"
                className="w-full h-11 bg-[#231714] hover:bg-[#3A2A25] text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Enter Admin Console</span>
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
