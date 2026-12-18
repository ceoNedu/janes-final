import React, { useMemo, useState } from 'react';
import { Copy, Share2, Star } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { formatDateShort } from '../utils/format';

export function AccountReferralsView() {
  const {
    currentUser,
    services,
    stylists,
    referrals,
    reviews,
    submitReview,
    resendVerificationEmail,
    pushToast,
    navigate,
  } = useApp();

  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [stylistId, setStylistId] = useState(stylists[0]?.id || '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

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
              Signed in as <strong className="text-[#231714]">{currentUser.name}</strong> ·{' '}
              {currentUser.email || currentUser.phone}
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
    </div>
  );
}
