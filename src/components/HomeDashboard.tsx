import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Copy, Scissors, Star } from 'lucide-react';
import { PHOTOS, STUDIO_POLICIES } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { formatDateShort, formatNaira, formatPriceRange } from '../utils/format';
import { StudioImage } from './StudioImage';

type HomeFilter = 'all' | 'hair' | 'grooming' | 'care';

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

  const [homeFilter, setHomeFilter] = useState<HomeFilter>('all');

  const myAppointments = appointments.filter((a) => a.userId === currentUser?.id);
  const nextAppointment = myAppointments.find(
    (a) => a.status === 'confirmed' || a.status === 'pending' || a.status === 'reschedule_requested',
  );
  const outstandingBalance = myAppointments
    .filter((a) => a.status !== 'cancelled' && a.paymentStatus !== 'refunded')
    .reduce((sum, a) => sum + Math.max(0, a.totalAmount - a.amountPaidConfirmed), 0);
  const myReferralCount = referrals.filter((r) => r.referrerUserId === currentUser?.id).length;

  const displayedServices = useMemo(() => {
    const active = services.filter((s) => s.active);
    if (homeFilter === 'hair') {
      return active.filter((s) => s.category === 'Wigs & Frontals' || s.category === 'Braids');
    }
    if (homeFilter === 'grooming') {
      return active.filter((s) => s.category === 'Haircuts');
    }
    if (homeFilter === 'care') {
      return active.filter((s) => s.category === 'Styling' || s.category === 'Hair Care');
    }
    return active.slice(0, 6);
  }, [services, homeFilter]);

  const featuredStylists = stylists.filter((st) => st.active).slice(0, 4);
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
    <div className="view-enter space-y-20 pb-4">
      {/* Lively Unisex Editorial Hero Collage */}
      <section className="bg-gradient-to-b from-[#FAF7F5] to-white border-b border-[#EFE8E4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wider text-[#C53631]">
                Welcome back, {currentUser?.name.split(' ')[0]} · Unisex Hair &amp; Grooming
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-[#231714] leading-[1.06] text-balance">
                Every crown, every fade, one lively studio.
              </h1>
              <p className="text-[15px] sm:text-base text-[#665550] leading-relaxed max-w-lg">
                Seamless HD wig installations, tension-free knotless braids, sleek packing gel,
                mature men&apos;s fades, and gentle children&apos;s haircuts — pick a top-rated
                stylist or barber and lock your chair with 60% upfront.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('book')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('catalog')}
                  className="px-6 py-3 rounded-xl border border-[#D8CDC7] bg-white hover:border-[#231714] text-[#231714] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Hair Catalog
                </button>
              </div>
            </div>

            {/* Balanced 3-photo unisex collage */}
            <div className="lg:col-span-7 grid grid-cols-12 gap-3.5 sm:gap-4 min-h-[340px] sm:min-h-[430px]">
              <div className="col-span-7">
                <StudioImage
                  src={PHOTOS.heroSalon}
                  alt="Women's braiding and styling studio at Jane's World"
                  containerClassName="w-full h-full rounded-2xl min-h-[340px]"
                  priceLabel="₦15,000 – ₦30,000"
                  subLabel="Braids & Wig Studio"
                />
              </div>
              <div className="col-span-5 flex flex-col gap-3.5 sm:gap-4">
                <div className="flex-1 min-h-0">
                  <StudioImage
                    src={PHOTOS.salonFullInterior}
                    alt="Warm modern interior of Jane's World hair and grooming studio"
                    containerClassName="w-full h-full rounded-2xl min-h-[160px]"
                    priceLabel="Modern Interior"
                    subLabel="Inside the Studio"
                  />
                </div>
                <div className="flex-1 min-h-0">
                  <StudioImage
                    src={PHOTOS.childHaircut}
                    alt="Gentle school-ready haircut for children"
                    containerClassName="w-full h-full rounded-2xl min-h-[160px]"
                    priceLabel="₦1,500"
                    subLabel="Children's Cuts"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Full-width personal dashboard strip below hero */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E8E0DC] rounded-2xl bg-white shadow-sm divide-y sm:divide-y-0 sm:divide-x divide-[#E8E0DC]">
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
                  Schedule your visit
                </button>
              )}
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-medium text-[#665550]">Pending Balance</span>
              <p className="font-display text-2xl font-bold text-[#231714] tabular-nums">
                {formatNaira(outstandingBalance)}
              </p>
              <button
                type="button"
                onClick={() => navigate('payments')}
                className="text-xs font-semibold text-[#C53631] hover:underline w-fit"
              >
                Pay 60% or request 5% refund
              </button>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-medium text-[#665550]">Your Appointments</span>
              <p className="font-display text-2xl font-bold text-[#231714] tabular-nums">
                {myAppointments.length}
              </p>
              <button
                type="button"
                onClick={() => navigate('appointments')}
                className="text-xs font-semibold text-[#665550] hover:text-[#231714] w-fit"
              >
                Reschedule, cancel or review
              </button>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2">
              <span className="text-xs font-medium text-[#665550]">
                Referral Code · {myReferralCount} joined
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-bold text-[#231714] tracking-wide tabular-nums">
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
        </div>
      </section>

      {/* Dual-Track Unisex Lounge Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-7">
          <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
            Two Worlds, One Roof
          </h2>
          <p className="mt-1.5 text-sm text-[#665550]">
            Dedicated specialists for women&apos;s styling, men&apos;s precision barbering, and
            relaxed family visits.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 items-stretch">
          <button
            type="button"
            onClick={() => {
              setHomeFilter('hair');
              document.getElementById('signature-services')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="group relative text-left rounded-2xl overflow-hidden min-h-[260px] flex flex-col justify-end card-lift border border-[#E8E0DC]"
          >
            <div className="absolute inset-0">
              <StudioImage
                src={PHOTOS.wigInstall}
                alt="Women's hair and wig studio lounge"
                containerClassName="w-full h-full"
                className="group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1B120F]/90 via-[#1B120F]/35 to-transparent" />
            </div>
            <div className="relative z-10 p-6 sm:p-8 space-y-1.5">
              <p className="text-xs font-semibold text-[#F8B4B1]">Women&apos;s Studio</p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Wigs, Braids &amp; Hair Care
              </h3>
              <p className="text-xs text-white/80 tabular-nums">
                Wig &amp; Frontal Install ₦20k–₦25k · Knotless ₦15k–₦30k · Packing Gel · Revamping
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setHomeFilter('grooming');
              document.getElementById('signature-services')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="group relative text-left rounded-2xl overflow-hidden min-h-[260px] flex flex-col justify-end card-lift border border-[#E8E0DC]"
          >
            <div className="absolute inset-0">
              <StudioImage
                src={PHOTOS.salonInterior}
                alt="Bright modern interior chairs and mirrors at Jane's World unisex salon"
                containerClassName="w-full h-full"
                className="group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1B120F]/90 via-[#1B120F]/35 to-transparent" />
            </div>
            <div className="relative z-10 p-6 sm:p-8 space-y-1.5">
              <p className="text-xs font-semibold text-[#9FE3DC]">Barber &amp; Family Lounge</p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Men&apos;s &amp; Children&apos;s Cuts
              </h3>
              <p className="text-xs text-white/80 tabular-nums">
                Mature Men&apos;s Cut ₦3,000 · Children&apos;s Cut ₦1,500 · Sharp Lineups &amp; Fades
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Interactive Signature Services Grid */}
      <section
        id="signature-services"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
              Signature Services
            </h2>
            <p className="mt-1.5 text-sm text-[#665550]">
              Prices are placed directly on real studio photos with zero hidden fees.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-[#F3ECE6] rounded-xl overflow-x-auto w-fit max-w-full">
            {[
              { id: 'all' as HomeFilter, label: 'Featured' },
              { id: 'hair' as HomeFilter, label: 'Wigs & Braids' },
              { id: 'grooming' as HomeFilter, label: 'Men & Kids' },
              { id: 'care' as HomeFilter, label: 'Styling & Care' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHomeFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  homeFilter === tab.id
                    ? 'bg-white text-[#231714] shadow-sm'
                    : 'text-[#665550] hover:text-[#231714]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {displayedServices.map((service) => (
            <article
              key={service.id}
              className="group card-lift flex flex-col border border-[#E8E0DC] rounded-2xl overflow-hidden bg-white"
            >
              <StudioImage
                src={service.imageUrl}
                alt={`${service.name} priced at ${formatPriceRange(service.priceMin, service.priceMax)}`}
                containerClassName="aspect-[4/3] w-full"
                className="group-hover:scale-[1.04]"
                priceLabel={formatPriceRange(service.priceMin, service.priceMax)}
                subLabel={service.category}
              />
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-[#231714] leading-snug">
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

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => navigate('services')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] hover:border-[#231714] text-sm font-semibold text-[#231714] transition-colors"
          >
            <Scissors className="w-4 h-4 text-[#E04843]" aria-hidden="true" />
            View all {services.filter((s) => s.active).length} services &amp; price list
          </button>
        </div>
      </section>

      {/* Recommended Unisex Team */}
      <section className="bg-[#FAF7F5] border-y border-[#E8E0DC] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
            <div>
              <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
                Stylists &amp; Master Barbers
              </h2>
              <p className="mt-1.5 text-sm text-[#665550]">
                Recommended specialists matched to your chosen look when booking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('book')}
              className="text-sm font-semibold text-[#C53631] hover:underline inline-flex items-center gap-1 w-fit"
            >
              Book with a specialist
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredStylists.map((stylist) => (
              <div
                key={stylist.id}
                className="card-lift bg-white border border-[#E8E0DC] rounded-2xl overflow-hidden flex flex-col"
              >
                <StudioImage
                  src={stylist.imageUrl}
                  alt={stylist.name}
                  containerClassName="aspect-square w-full"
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
                    {stylist.specialties.join(' · ')}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('book', { stylistId: stylist.id })}
                    className="mt-2 w-full py-2.5 px-3 rounded-xl border border-[#E8E0DC] hover:border-[#231714] hover:bg-[#231714] hover:text-white text-xs font-semibold text-[#231714] transition-colors"
                  >
                    Book {stylist.name.split(' ')[0]}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dark Espresso Client Stories + Porcelain Studio Policies */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-[#1F1512] text-white p-7 sm:p-10 space-y-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-3xl font-bold tracking-tight">Guest Voices</h2>
            <span className="text-xs text-white/65 tabular-nums">{reviews.length} reviews</span>
          </div>
          <div className="divide-y divide-white/10">
            {recentReviews.map((review) => (
              <div key={review.id} className="py-5 first:pt-2 last:pb-0 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-sm">
                    <span className="font-semibold text-white">{review.userName}</span>
                    <span className="mx-2 text-white/30" aria-hidden="true">·</span>
                    <span className="text-white/70">{review.serviceName}</span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < review.rating ? 'fill-[#F06863] text-[#F06863]' : 'text-white/25'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-white/85 leading-relaxed">&ldquo;{review.comment}&rdquo;</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#FAF7F5] border border-[#E8E0DC] p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <h2 className="font-display text-3xl font-bold text-[#231714] tracking-tight">
              Studio Policies
            </h2>
            <div className="space-y-4">
              {STUDIO_POLICIES.slice(0, 3).map((policy) => (
                <div key={policy.title} className="pb-4 border-b border-[#E5DBD6] last:border-b-0 last:pb-0">
                  <h3 className="text-sm font-semibold text-[#231714]">{policy.title}</h3>
                  <p className="mt-1 text-xs text-[#665550] leading-relaxed">{policy.body}</p>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="text-sm font-semibold text-[#C53631] hover:underline inline-flex items-center gap-1 w-fit"
          >
            Read all policies &amp; contact us
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
