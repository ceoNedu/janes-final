import { ArrowRight, Calendar, Copy, Star } from 'lucide-react';
import { PHOTOS, STUDIO_POLICIES } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { formatDateShort, formatNaira, formatPriceRange } from '../utils/format';
import { StudioImage } from './StudioImage';

export function HomeDashboard() {
  const {
    currentUser,
    services,
    stylists,
    appointments,
    reviews,
    referrals,
    navigate,
    pushToast,
  } = useApp();

  const myAppointments = appointments.filter((a) => a.userId === currentUser?.id);
  const nextAppointment = myAppointments.find(
    (a) => a.status === 'confirmed' || a.status === 'pending' || a.status === 'reschedule_requested',
  );
  const outstandingBalance = myAppointments
    .filter((a) => a.status !== 'cancelled' && a.paymentStatus !== 'refunded')
    .reduce((sum, a) => sum + Math.max(0, a.totalAmount - a.amountPaidConfirmed), 0);
  const myReferralCount = referrals.filter((r) => r.referrerUserId === currentUser?.id).length;

  const featuredServices = services.filter((s) => s.active).slice(0, 6);
  const recommendedStylists = stylists.filter((st) => st.active && st.recommended).slice(0, 4);
  const recentReviews = reviews.slice(0, 3);

  const handleCopyRef = async () => {
    if (!currentUser) return;
    try {
      await navigator.clipboard.writeText(currentUser.referralCode);
      pushToast(`Referral code ${currentUser.referralCode} copied!`);
    } catch {
      pushToast(`Your referral code is ${currentUser.referralCode}`, 'info');
    }
  };

  return (
    <div className="space-y-20">
      {/* Bold editorial hero split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-wider text-[#C53631]">
              Welcome back, {currentUser?.name.split(' ')[0]}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-[#231714] leading-[1.08] text-balance">
              Flawless hair, sharp cuts, booked in minutes.
            </h1>
            <p className="text-base text-[#665550] leading-relaxed max-w-xl">
              From seamless HD wig &amp; frontal installations and tension-free knotless braids to
              gentle kids&apos; cuts and mature men&apos;s fades — pick a top-rated stylist and
              secure your chair with a 60% upfront deposit.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('book')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Book Appointment</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('services')}
                className="px-6 py-3 rounded-lg border border-[#E8E0DC] bg-white hover:bg-[#FAF7F5] text-[#231714] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Explore Services
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[320px] sm:min-h-[420px]">
            <StudioImage
              src={PHOTOS.heroSalon}
              alt="Real client styling session inside Jane's World beauty studio"
              containerClassName="w-full h-full rounded-xl min-h-[320px]"
              priceLabel="Wigs ₦20k – ₦25k · Braids ₦15k – ₦30k"
              subLabel="Signature Studio Rates"
            />
          </div>
        </div>

        {/* Full-width dashboard strip below hero split */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E8E0DC] rounded-xl bg-[#FAF7F5] divide-y sm:divide-y-0 sm:divide-x divide-[#E8E0DC]">
          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-[#665550]">Next Appointment</span>
            {nextAppointment ? (
              <div>
                <p className="font-semibold text-sm text-[#231714] truncate">
                  {nextAppointment.serviceName}
                </p>
                <p className="text-xs text-[#665550] tabular-nums mt-0.5">
                  {formatDateShort(nextAppointment.date)} · {nextAppointment.time}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('book')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C53631] hover:underline w-fit"
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                Schedule your first visit
              </button>
            )}
          </div>

          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-[#665550]">Balance Pending</span>
            <p className="font-display text-xl font-bold text-[#231714] tabular-nums">
              {formatNaira(outstandingBalance)}
            </p>
            <button
              type="button"
              onClick={() => navigate('payments')}
              className="text-xs font-semibold text-[#C53631] hover:underline w-fit"
            >
              Manage payments &amp; refunds
            </button>
          </div>

          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-[#665550]">My Bookings</span>
            <p className="font-display text-xl font-bold text-[#231714] tabular-nums">
              {myAppointments.length}
            </p>
            <button
              type="button"
              onClick={() => navigate('appointments')}
              className="text-xs font-semibold text-[#665550] hover:text-[#231714] w-fit"
            >
              Reschedule or review
            </button>
          </div>

          <div className="p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-[#665550]">
              Referral Code · {myReferralCount} joined
            </span>
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-base font-bold text-[#231714] tracking-wide tabular-nums">
                {currentUser?.referralCode}
              </span>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C53631] hover:underline"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Services with real human photos carrying prices */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
              Signature Services
            </h2>
            <p className="mt-1.5 text-sm text-[#665550]">
              Transparent Naira pricing displayed directly on real studio looks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('services')}
            className="text-sm font-semibold text-[#C53631] hover:underline inline-flex items-center gap-1 w-fit whitespace-nowrap shrink-0"
          >
            View all {services.filter((s) => s.active).length} services
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {featuredServices.map((service) => (
            <article
              key={service.id}
              className="group flex flex-col border border-[#E8E0DC] rounded-xl overflow-hidden bg-white hover:shadow-md transition-shadow"
            >
              <StudioImage
                src={service.imageUrl}
                alt={`${service.name} priced at ${formatPriceRange(service.priceMin, service.priceMax)}`}
                containerClassName="aspect-[4/3] w-full"
                className="group-hover:scale-[1.03]"
                priceLabel={formatPriceRange(service.priceMin, service.priceMax)}
                subLabel={service.category}
              />
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-semibold text-[#231714] leading-snug">
                    {service.name}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#231714] tabular-nums shrink-0 mt-0.5">
                    <Star className="w-3.5 h-3.5 fill-[#E04843] text-[#E04843]" aria-hidden="true" />
                    {service.rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-sm text-[#665550] line-clamp-2 flex-1">{service.description}</p>
                <div className="pt-3 border-t border-[#F0EAE7] flex items-center justify-between gap-3">
                  <span className="text-xs text-[#665550] tabular-nums">
                    60% deposit: {formatNaira(Math.round(service.priceMin * 0.6))}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('book', { serviceId: service.id })}
                    className="px-4 py-2 rounded-lg bg-[#231714] hover:bg-[#E04843] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Recommended Stylists */}
      <section className="bg-[#FAF7F5] border-y border-[#E8E0DC] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
                Recommended Stylists
              </h2>
              <p className="mt-1.5 text-sm text-[#665550]">
                Handpicked senior artists matched to your hairstyle when you book.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('book')}
              className="text-sm font-semibold text-[#C53631] hover:underline inline-flex items-center gap-1 w-fit"
            >
              Choose a stylist
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendedStylists.map((stylist) => (
              <div
                key={stylist.id}
                className="bg-white border border-[#E8E0DC] rounded-xl overflow-hidden flex flex-col"
              >
                <StudioImage
                  src={stylist.imageUrl}
                  alt={stylist.name}
                  containerClassName="aspect-[4/4] w-full"
                  className="object-top"
                />
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#231714] truncate">
                      {stylist.name}
                    </h3>
                    <span className="text-xs font-semibold tabular-nums inline-flex items-center gap-1 shrink-0">
                      <Star className="w-3.5 h-3.5 fill-[#E04843] text-[#E04843]" aria-hidden="true" />
                      {stylist.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-[#665550]">
                    {stylist.title} · {stylist.experienceYears} yrs
                  </p>
                  <p className="text-xs text-[#806F69] flex-1">
                    {stylist.specialties.join(' / ')}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('book', { stylistId: stylist.id })}
                    className="mt-2 w-full py-2 px-3 rounded-lg border border-[#E8E0DC] hover:border-[#231714] hover:bg-[#231714] hover:text-white text-xs font-semibold text-[#231714] transition-colors"
                  >
                    Book with {stylist.name.split(' ')[0]}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Client Reviews + Policies Snapshot */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
            Client Reviews
          </h2>
          <div className="divide-y divide-[#E8E0DC] border-t border-b border-[#E8E0DC]">
            {recentReviews.map((review) => (
              <div key={review.id} className="py-5 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-sm">
                    <span className="font-semibold text-[#231714]">{review.userName}</span>
                    <span className="mx-2 text-[#C9BDB8]" aria-hidden="true">·</span>
                    <span className="text-[#665550]">{review.serviceName}</span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < review.rating
                            ? 'fill-[#E04843] text-[#E04843]'
                            : 'text-[#DDD2CE]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-[#4A3B36] leading-relaxed">&ldquo;{review.comment}&rdquo;</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
            Studio Policies
          </h2>
          <div className="space-y-4">
            {STUDIO_POLICIES.slice(0, 3).map((policy) => (
              <div key={policy.title} className="pb-4 border-b border-[#E8E0DC]">
                <h3 className="text-sm font-semibold text-[#231714]">{policy.title}</h3>
                <p className="mt-1 text-xs text-[#665550] leading-relaxed">{policy.body}</p>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="text-sm font-semibold text-[#C53631] hover:underline inline-flex items-center gap-1"
          >
            Read full policies &amp; contact us
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
