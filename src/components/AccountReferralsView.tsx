import React, { useEffect, useMemo, useState } from 'react';
import { Copy, History, Receipt, Share2, Star, UserCheck } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDateShort, formatNaira, isValidImageUrl } from '../utils/format';

export function AccountReferralsView() {
  const {
    currentUser,
    services,
    stylists,
    referrals,
    reviews,
    receipts,
    activityLogs,
    updateProfile,
    submitReview,
    resendVerificationEmail,
    pushToast,
    navigate,
  } = useApp();

  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [stylistId, setStylistId] = useState(stylists[0]?.id || '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profileUsername, setProfileUsername] = useState(currentUser?.username || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setProfileName(currentUser.name);
    setProfileUsername(currentUser.username || '');
    setProfilePhone(currentUser.phone || '');
  }, [currentUser]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      await updateProfile({
        name: profileName.trim(),
        username: profileUsername.trim().toLowerCase(),
        phone: profilePhone.trim(),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const inviteUrl = useMemo(() => {
    if (!currentUser) return '';
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.searchParams.set('ref', currentUser.referralCode);
      return url.toString();
    } catch {
      return `${window.location.origin}/?ref=${currentUser.referralCode}`;
    }
  }, [currentUser]);

  const myReferrals = useMemo(
    () => referrals.filter((r) => r.referrerUserId === currentUser?.id),
    [referrals, currentUser?.id],
  );

  const myReviews = useMemo(
    () => reviews.filter((r) => r.userId === currentUser?.id),
    [reviews, currentUser?.id],
  );

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast(`${label} copied to clipboard!`);
    } catch {
      pushToast(`${label}: ${text}`, 'info');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join me at Jane's World",
          text: `Use my referral code ${currentUser?.referralCode} when signing up at Jane's World!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copy below.
      }
    }
    copyText(inviteUrl, 'Invite link');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceId || !comment.trim()) return;
    const created = await submitReview({ serviceId, stylistId, rating, comment });
    if (created) {
      setComment('');
      setRating(5);
    }
  };

  if (!currentUser) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
      <div className="pb-6 border-b border-[#E8E0DC] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-[#231714] tracking-tight">
            Account &amp; Referrals
          </h1>
          <p className="mt-1.5 text-[15px] text-[#665550] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Signed in as <strong className="text-[#231714]">{currentUser.name}</strong>
              {currentUser.username && (
                <span className="text-[#806F69]"> (@{currentUser.username})</span>
              )}{' '}
              · {currentUser.email || currentUser.phone}
            </span>
            {currentUser.email && currentUser.role !== 'admin' && (
              currentUser.emailVerified ? (
                <span className="text-xs font-semibold text-[#0F766E]">Email Verified</span>
              ) : (
                <button
                  type="button"
                  onClick={() => void resendVerificationEmail()}
                  className="text-xs font-semibold text-[#C53631] hover:underline"
                >
                  Verify Email (Resend link)
                </button>
              )
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('contact')}
          className="text-sm font-semibold text-[#C53631] hover:underline w-fit"
        >
          Contact &amp; Studio Policies
        </button>
      </div>

      {/* Profile Details (stored & change-tracked) */}
      <section className="border border-[#E8E0DC] rounded-xl bg-white p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-bold text-[#231714]">Profile Details</h2>
            <p className="text-xs text-[#665550]">
              Keep your username and phone number up to date. Changes are recorded in your account
              history.
            </p>
          </div>
        </div>
        <form onSubmit={handleProfileSave} className="grid sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#231714] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E8E0DC] bg-[#FAF7F5] text-sm text-[#231714]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#231714] mb-1">Username</label>
            <input
              type="text"
              required
              value={profileUsername}
              onChange={(e) =>
                setProfileUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30))
              }
              placeholder="your_username"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E8E0DC] bg-[#FAF7F5] text-sm text-[#231714]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#231714] mb-1">Phone Number</label>
            <input
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              placeholder="e.g. 0803 123 4567"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E8E0DC] bg-[#FAF7F5] text-sm text-[#231714]"
            />
          </div>
          <div className="sm:col-span-3 flex items-center justify-between gap-4 pt-1">
            <p className="text-xs text-[#806F69] tabular-nums">
              Member since {formatDateShort(currentUser.joinedAt)}
              {currentUser.lastLoginAt
                ? ` · Last sign-in ${formatDateShort(currentUser.lastLoginAt)}`
                : ''}
            </p>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-lg bg-[#231714] hover:bg-[#E04843] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </section>

      {/* Invite & Referral Link Section */}
      <section className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 border border-[#E8E0DC] rounded-xl bg-[#FAF7F5] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-[#231714]">
              Invite Friends to Jane&apos;s World
            </h2>
            <p className="text-sm text-[#665550]">
              Send new users your unique referral code or direct invite link. Every signup using
              your link is tracked automatically under your account.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#665550] mb-1.5">
                Your Referral Code
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-11 px-4 rounded-lg bg-white border border-[#E8E0DC] flex items-center font-display text-lg font-bold tracking-wider text-[#231714] tabular-nums">
                  {currentUser.referralCode}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(currentUser.referralCode, 'Referral code')}
                  className="h-11 px-4 rounded-lg bg-[#231714] hover:bg-[#3A2A25] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Code
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#665550] mb-1.5">
                Shareable Invite Link
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  className="flex-1 h-11 px-3.5 rounded-lg bg-white border border-[#E8E0DC] text-xs text-[#231714] truncate"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(inviteUrl, 'Invite link')}
                    className="h-11 px-4 rounded-lg border border-[#E8E0DC] bg-white hover:bg-[#F5EEEC] text-[#231714] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="h-11 px-4 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Share
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#E8E0DC] rounded-xl bg-white p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-lg font-bold text-[#231714]">Your Invites</h3>
            <span className="text-xs font-semibold text-[#665550] tabular-nums">
              {myReferrals.length} joined
            </span>
          </div>

          {myReferrals.length === 0 ? (
            <p className="text-sm text-[#665550] leading-relaxed">
              No friends have joined with your code yet. Copy your invite link and share it on
              WhatsApp or Instagram to start tracking referrals.
            </p>
          ) : (
            <ul className="divide-y divide-[#F0EAE7]">
              {myReferrals.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-[#231714]">{r.referredName}</p>
                    <p className="text-xs text-[#806F69]">{formatDateShort(r.createdAt)}</p>
                  </div>
                  <span className="text-xs font-semibold capitalize text-[#15803D]">
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Write a Service Review */}
      <section className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-[#E8E0DC]">
        <form
          onSubmit={handleReviewSubmit}
          className="lg:col-span-6 border border-[#E8E0DC] rounded-xl bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-2xl font-bold text-[#231714]">
            Give a Service Review
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#231714] mb-1">Service</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E8E0DC] bg-white text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#231714] mb-1">Stylist</label>
              <select
                value={stylistId}
                onChange={(e) => setStylistId(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E8E0DC] bg-white text-sm"
              >
                {stylists.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#231714] mb-1">Star Rating</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className="p-1"
                  aria-label={`${num} stars`}
                >
                  <Star
                    className={`w-6 h-6 ${
                      num <= rating ? 'fill-[#E04843] text-[#E04843]' : 'text-[#D6CAC5]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#231714] mb-1">
              Your Experience
            </label>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell other guests what you loved..."
              className="w-full p-3.5 rounded-lg border border-[#E8E0DC] text-sm"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold"
          >
            Publish Review
          </button>
        </form>

        <div className="lg:col-span-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-[#231714]">Your Posted Reviews</h3>
          {myReviews.length === 0 ? (
            <p className="text-sm text-[#665550]">
              You haven&apos;t posted a review yet. Share feedback on any service you&apos;ve
              booked.
            </p>
          ) : (
            <div className="divide-y divide-[#E8E0DC] border-t border-b border-[#E8E0DC]">
              {myReviews.map((rev) => (
                <div key={rev.id} className="py-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#665550]">
                    <span className="font-semibold text-[#231714]">{rev.serviceName}</span>
                    <span className="tabular-nums">{rev.rating}/5 stars</span>
                  </div>
                  <p className="text-sm text-[#4A3B36]">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Transaction Receipts & Activity History (RLS-scoped to current user) */}
      <section className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-[#E8E0DC]">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#231714] inline-flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#E04843]" aria-hidden="true" />
              Transaction Receipts ({receipts.length})
            </h2>
          </div>
          {receipts.length === 0 ? (
            <div className="border border-[#E8E0DC] rounded-xl bg-[#FAF7F5] p-6 text-sm text-[#665550]">
              Receipts for your deposits and balance payments are stored here automatically after
              you submit a payment.
            </div>
          ) : (
            <div className="space-y-3">
              {receipts.slice(0, 12).map((rcp) => (
                <div
                  key={rcp.id}
                  className="border border-[#E8E0DC] rounded-xl bg-white p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-[#231714] tabular-nums">
                        {rcp.receiptNumber}
                      </p>
                      <p className="text-xs text-[#665550]">
                        {rcp.serviceName} · Ref: {rcp.reference}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-base font-bold text-[#231714] tabular-nums">
                        {formatNaira(rcp.amount)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold capitalize ${
                          rcp.status === 'confirmed'
                            ? 'text-[#0F766E]'
                            : rcp.status === 'rejected'
                              ? 'text-[#C53631]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {rcp.status.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#806F69] tabular-nums">
                    Issued {formatDateShort(rcp.issuedAt)} ·{' '}
                    {rcp.method === 'bank_transfer'
                      ? 'Bank Transfer'
                      : `${rcp.cardBrand || 'Card'} •••• ${rcp.cardLast4 || '0000'}`}
                    {rcp.remainingBalance !== undefined
                      ? ` · Balance ${formatNaira(rcp.remainingBalance)}`
                      : ''}
                  </p>
                  {rcp.receiptImage && isValidImageUrl(rcp.receiptImage) && (
                    <img
                      src={rcp.receiptImage}
                      alt={`Receipt ${rcp.receiptNumber}`}
                      className="max-h-32 rounded-lg border border-[#E8E0DC] object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#231714] inline-flex items-center gap-2">
            <History className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            Account Activity &amp; Changes ({activityLogs.length})
          </h2>
          {activityLogs.length === 0 ? (
            <div className="border border-[#E8E0DC] rounded-xl bg-[#FAF7F5] p-6 text-sm text-[#665550]">
              Your bookings, profile updates, and payment actions will appear here.
            </div>
          ) : (
            <div className="divide-y divide-[#F0EAE7] border border-[#E8E0DC] rounded-xl bg-white max-h-[420px] overflow-y-auto">
              {activityLogs.slice(0, 30).map((log) => (
                <div key={log.id} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#806F69] tabular-nums">
                    <span className="font-semibold text-[#231714] capitalize">
                      {log.action.replace('.', ' · ').replace(/_/g, ' ')}
                    </span>
                    <span>{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-[#4A3B36]">{log.description}</p>
                  {log.changes && log.changes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {log.changes.map((ch, idx) => (
                        <span
                          key={`${log.id}-${ch.field}-${idx}`}
                          className="text-[11px] px-2 py-0.5 rounded bg-[#FAF7F5] border border-[#E8E0DC] text-[#4A3B36]"
                        >
                          <strong>{ch.field}:</strong> {String(ch.before ?? '—')} →{' '}
                          {String(ch.after ?? '—')}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
