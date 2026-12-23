import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Copy,
  CreditCard,
  MessageSquare,
  Scissors,
  Star,
  UserCheck,
} from 'lucide-react';
import { PHOTOS, STUDIO_POLICIES } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { CatalogCategory, ServiceCategory } from '../types';
import { formatDateShort, formatNaira, formatPriceRange } from '../utils/format';
import { StudioImage } from './StudioImage';

type HomeFilter = 'all' | 'hair' | 'grooming' | 'care';

interface CategoryTile {
  id: string;
  title: string;
  subtitle: string;
  priceHint: string;
  image: string;
  alt: string;
  action: 'service' | 'catalog';
  serviceCategory?: ServiceCategory;
  catalogCategory?: CatalogCategory;
}

const STUDIO_CATEGORIES: CategoryTile[] = [
  {
    id: 'cat-wigs',
    title: 'Wigs & Frontals',
    subtitle: 'HD lace melts, closure installs & wig revamping',
    priceHint: '₦12,000 – ₦25,000',
    image: PHOTOS.wigInstall,
    alt: 'Woman wearing sleek long dark hair installation',
    action: 'service',
    serviceCategory: 'Wigs & Frontals',
  },
  {
    id: 'cat-braids',
    title: 'Braids',
    subtitle: 'Tension-free knotless, box braids & Ghana weaving',
    priceHint: '₦10,000 – ₦30,000',
    image: PHOTOS.knotlessWithAttach,
    alt: 'Woman wearing neat glossy waist-length knotless braids',
    action: 'service',
    serviceCategory: 'Braids',
  },
  {
    id: 'cat-styling',
    title: 'Styling',
    subtitle: 'Sleek packing gel, silk presses & event waves',
    priceHint: '₦8,000 – ₦12,000',
    image: PHOTOS.femaleStyling,
    alt: 'Finished sleek women hair styling session',
    action: 'service',
    serviceCategory: 'Styling',
  },
  {
    id: 'cat-care',
    title: 'Hair Care & Scalp',
    subtitle: 'Deep conditioning, steam baths & natural hair therapy',
    priceHint: 'From ₦10,000',
    image: PHOTOS.hairMaintenance,
    alt: 'Healthy hair wash and deep conditioning treatment',
    action: 'service',
    serviceCategory: 'Hair Care',
  },
  {
    id: 'cat-haircuts',
    title: "Men's & Kids' Cuts",
    subtitle: 'Precision skin fades, beard shaping & gentle kids cuts',
    priceHint: '₦1,500 – ₦3,000',
    image: PHOTOS.maleHaircut,
    alt: 'Well-groomed man seated in modern caramel leather chair with sharp fade',
    action: 'service',
    serviceCategory: 'Haircuts',
  },
  {
    id: 'cat-catalog',
    title: 'Hair & Care Shop',
    subtitle: 'Virgin bundles, ready-to-wear wigs, attachments & oils',
    priceHint: 'Shop Catalog',
    image: PHOTOS.hairOilBottles,
    alt: 'Amber hair serum bottle, styling butter jar, brush, and satin bonnet on travertine',
    action: 'catalog',
  },
];

export function HomeDashboard() {
  const {
    currentUser,
    services,
    catalog,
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

  const handleCategoryClick = (cat: CategoryTile) => {
    if (cat.action === 'catalog') {
      navigate('catalog', cat.catalogCategory ? { catalogCategory: cat.catalogCategory } : undefined);
      return;
    }
    navigate('services', cat.serviceCategory ? { serviceCategory: cat.serviceCategory } : undefined);
  };

  const getCategoryCount = (cat: CategoryTile) => {
    if (cat.action === 'catalog') return `${catalog.length} products`;
    const count = services.filter((s) => s.active && s.category === cat.serviceCategory).length;
    return `${count} ${count === 1 ? 'service' : 'services'}`;
  };

  return (
    <div className="view-enter space-y-16 sm:space-y-20 pb-4">
      {/* Lively Unisex Editorial Hero Collage */}
      <section className="bg-gradient-to-b from-[#FAF7F5] to-white dark:from-[#1B1412] dark:to-[#140F0D] border-b border-[#EFE8E4] dark:border-[#2C221E] transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 lg:pt-14 pb-10 sm:pb-12">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center space-y-5 sm:space-y-6">
              <p className="text-xs font-semibold tracking-wider text-[#C53631] dark:text-[#F89C98]">
                Welcome back, {currentUser?.name.split(' ')[0]} · Unisex Hair &amp; Grooming
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-[#231714] dark:text-[#F5EFEA] leading-[1.06] text-balance">
                Every crown, every fade, one lively studio.
              </h1>
              <p className="text-[15px] sm:text-base text-[#665550] dark:text-[#B8A9A1] leading-relaxed max-w-lg">
                Seamless HD wig installations, tension-free knotless braids, sleek packing gel,
                mature men&apos;s fades, and gentle children&apos;s haircuts — pick a top-rated
                stylist or barber and lock your chair with 60% upfront.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('book')}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('catalog')}
                  className="px-6 py-3 min-h-[44px] rounded-xl border border-[#D8CDC7] dark:border-[#3A2D28] bg-white dark:bg-[#1E1715] hover:border-[#231714] dark:hover:border-[#F5EFEA] text-[#231714] dark:text-[#F5EFEA] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Hair Catalog
                </button>
              </div>
            </div>

            {/* Balanced 3-photo unisex collage tuned for phone, tablet & desktop */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-3.5 sm:gap-4 min-h-[300px] sm:min-h-[380px] lg:min-h-[430px]">
              <div className="sm:col-span-7">
                <StudioImage
                  src={PHOTOS.heroSalon}
                  alt="Smiling woman with glossy silk-press lace frontal waves seated in Jane's World sunlit studio"
                  containerClassName="w-full h-full rounded-2xl aspect-[4/3] sm:aspect-auto sm:min-h-[360px] lg:min-h-[430px]"
                  className="object-top"
                  priceLabel="₦15,000 – ₦30,000"
                  subLabel="Hair & Wig Studio"
                />
              </div>
              <div className="sm:col-span-5 grid grid-cols-2 sm:flex sm:flex-col gap-3.5 sm:gap-4">
                <div className="sm:flex-1 min-h-0">
                  <StudioImage
                    src={PHOTOS.maleHaircut}
                    alt="Precision men's skin fade in Jane's World grooming lounge"
                    containerClassName="w-full h-full rounded-2xl aspect-[4/3] sm:aspect-auto sm:min-h-[175px]"
                    className="object-top"
                    priceLabel="₦3,000"
                    subLabel="Men's Grooming"
                  />
                </div>
                <div className="sm:flex-1 min-h-0">
                  <StudioImage
                    src={PHOTOS.childHaircut}
                    alt="Gentle school-ready haircut for children"
                    containerClassName="w-full h-full rounded-2xl aspect-[4/3] sm:aspect-auto sm:min-h-[175px]"
                    className="object-top"
                    priceLabel="₦1,500"
                    subLabel="Children's Cuts"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Full-width personal dashboard strip below hero */}
          <div className="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614] shadow-sm overflow-hidden">
            <div className="p-5 flex flex-col justify-between gap-2 border-b sm:border-b-0 sm:border-r lg:border-r border-[#E8E0DC] dark:border-[#322723]">
              <span className="text-xs font-medium text-[#665550] dark:text-[#B8A9A1]">
                Next Appointment
              </span>
              {nextAppointment ? (
                <div>
                  <p className="font-semibold text-sm text-[#231714] dark:text-[#F5EFEA] truncate">
                    {nextAppointment.serviceName}
                  </p>
                  <p className="text-xs text-[#665550] dark:text-[#B8A9A1] tabular-nums mt-0.5">
                    {formatDateShort(nextAppointment.date)} · {nextAppointment.time}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('book')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline w-fit"
                >
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  Schedule your visit
                </button>
              )}
            </div>

            <div className="p-5 flex flex-col justify-between gap-2 border-b sm:border-b-0 lg:border-r border-[#E8E0DC] dark:border-[#322723]">
              <span className="text-xs font-medium text-[#665550] dark:text-[#B8A9A1]">
                Pending Balance
              </span>
              <p className="font-display text-2xl font-bold text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                {formatNaira(outstandingBalance)}
              </p>
              <button
                type="button"
                onClick={() => navigate('payments')}
                className="text-xs font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline w-fit"
              >
                Pay 60% or request 5% refund
              </button>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2 border-b sm:border-b-0 sm:border-t sm:border-r lg:border-t-0 border-[#E8E0DC] dark:border-[#322723]">
              <span className="text-xs font-medium text-[#665550] dark:text-[#B8A9A1]">
                Your Appointments
              </span>
              <p className="font-display text-2xl font-bold text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                {myAppointments.length}
              </p>
              <button
                type="button"
                onClick={() => navigate('appointments')}
                className="text-xs font-semibold text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-white w-fit"
              >
                Reschedule, cancel or review
              </button>
            </div>

            <div className="p-5 flex flex-col justify-between gap-2 sm:border-t lg:border-t-0 border-[#E8E0DC] dark:border-[#322723]">
              <span className="text-xs font-medium text-[#665550] dark:text-[#B8A9A1]">
                Referral Code · {myReferralCount} joined
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA] tracking-wide tabular-nums">
                  {currentUser?.referralCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Explore Every Category Showcase (Mobile 1-col, Tablet 2-col, Desktop 3-col) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
              Explore Every Category
            </h2>
            <p className="mt-1.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
              Jump straight to the department, grooming lane, or hair collection that fits your
              next look.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('services')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline w-fit shrink-0"
          >
            Full menu
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {STUDIO_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryClick(cat)}
              className="group card-lift text-left flex flex-col rounded-2xl overflow-hidden border border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#1C1614]"
            >
              <StudioImage
                src={cat.image}
                alt={cat.alt}
                containerClassName="aspect-[4/3] w-full"
                className="object-top group-hover:scale-[1.04]"
                subLabel={getCategoryCount(cat)}
                priceLabel={cat.priceHint}
              />
              <div className="p-5 flex items-start justify-between gap-4 flex-1">
                <div className="space-y-1 min-w-0">
                  <h3 className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA] leading-snug">
                    {cat.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#665550] dark:text-[#B8A9A1] leading-relaxed">
                    {cat.subtitle}
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full border border-[#E8E0DC] dark:border-[#3A2D28] bg-[#FAF7F5] dark:bg-[#261D1A] group-hover:bg-[#E04843] group-hover:border-[#E04843] group-hover:text-white text-[#231714] dark:text-[#F5EFEA] flex items-center justify-center shrink-0 transition-colors">
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Studio Quick-Access Destinations across Mobile, Tablet & Desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] divide-y sm:divide-y-0 sm:grid-flow-row overflow-hidden">
          {[
            {
              title: 'Schedule & Calendar',
              desc: 'Pick any day or type a custom time slot',
              icon: Calendar,
              page: 'book' as const,
            },
            {
              title: 'Payments & Receipts',
              desc: '60% deposit, balance plan & 5% refund fee',
              icon: CreditCard,
              page: 'payments' as const,
            },
            {
              title: 'Profile & Referrals',
              desc: 'Invite friends & review account activity',
              icon: UserCheck,
              page: 'account' as const,
            },
            {
              title: 'Contact & Policies',
              desc: 'Studio hours, inquiries & booking terms',
              icon: MessageSquare,
              page: 'contact' as const,
            },
          ].map(({ title, desc, icon: Icon, page }, idx) => (
            <button
              key={title}
              type="button"
              onClick={() => navigate(page)}
              className={`group text-left p-5 flex items-start gap-3.5 hover:bg-white dark:hover:bg-[#231B18] transition-colors ${
                idx % 2 === 1 ? 'sm:border-l sm:border-[#E8E0DC] dark:sm:border-[#322723]' : ''
              } ${
                idx >= 2 ? 'sm:border-t sm:border-[#E8E0DC] dark:sm:border-[#322723] lg:border-t-0' : ''
              } ${idx >= 1 ? 'lg:border-l lg:border-[#E8E0DC] dark:lg:border-[#322723]' : ''}`}
            >
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#261D1A] border border-[#E8E0DC] dark:border-[#3A2D28] text-[#E04843] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="font-display text-sm font-bold text-[#231714] dark:text-[#F5EFEA] group-hover:text-[#C53631] dark:group-hover:text-[#F89C98] transition-colors">
                  {title}
                </p>
                <p className="text-xs text-[#665550] dark:text-[#B8A9A1] leading-snug">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Dual-Track Unisex Lounge Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-7">
          <h2 className="font-display text-3xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
            Two Worlds, One Roof
          </h2>
          <p className="mt-1.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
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
            className="group relative text-left rounded-2xl overflow-hidden min-h-[280px] sm:min-h-[320px] lg:min-h-[360px] flex flex-col justify-end card-lift border border-[#E8E0DC] dark:border-[#322723]"
          >
            <div className="absolute inset-0">
              <StudioImage
                src={PHOTOS.wigInstall}
                alt="Women's hair and wig studio lounge"
                containerClassName="w-full h-full"
                className="object-top group-hover:scale-[1.04]"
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
            className="group relative text-left rounded-2xl overflow-hidden min-h-[280px] sm:min-h-[320px] lg:min-h-[360px] flex flex-col justify-end card-lift border border-[#E8E0DC] dark:border-[#322723]"
          >
            <div className="absolute inset-0">
              <StudioImage
                src={PHOTOS.salonInterior}
                alt="Bright modern interior chairs and mirrors at Jane's World unisex salon"
                containerClassName="w-full h-full"
                className="object-center group-hover:scale-[1.04]"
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
            <h2 className="font-display text-3xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
              Signature Services
            </h2>
            <p className="mt-1.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
              Prices are placed directly on studio photos with zero hidden fees.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F3ECE6] dark:bg-[#221A17] rounded-xl w-fit max-w-full">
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
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  homeFilter === tab.id
                    ? 'bg-white dark:bg-[#140F0D] text-[#231714] dark:text-[#F5EFEA] shadow-sm'
                    : 'text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {displayedServices.map((service) => (
            <article
              key={service.id}
              className="group card-lift flex flex-col border border-[#E8E0DC] dark:border-[#322723] rounded-2xl overflow-hidden bg-white dark:bg-[#1C1614]"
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
                  <h3 className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA] leading-snug">
                    {service.name}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] tabular-nums shrink-0 mt-0.5">
                    <Star className="w-3.5 h-3.5 fill-[#E04843] text-[#E04843]" aria-hidden="true" />
                    {service.rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-sm text-[#665550] dark:text-[#B8A9A1] line-clamp-2 flex-1">
                  {service.description}
                </p>
                <div className="pt-3 border-t border-[#F0EAE7] dark:border-[#2E2420] flex items-center justify-between gap-3">
                  <span className="text-xs text-[#665550] dark:text-[#B8A9A1] tabular-nums">
                    60% deposit: {formatNaira(Math.round(service.priceMin * 0.6))}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('book', { serviceId: service.id })}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-[#231714] dark:bg-[#E04843] hover:bg-[#E04843] dark:hover:bg-[#C53631] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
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
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-[#FAF7F5] dark:bg-[#1E1715] hover:border-[#231714] dark:hover:border-[#F5EFEA] text-sm font-semibold text-[#231714] dark:text-[#F5EFEA] transition-colors"
          >
            <Scissors className="w-4 h-4 text-[#E04843]" aria-hidden="true" />
            View all {services.filter((s) => s.active).length} services &amp; price list
          </button>
        </div>
      </section>

      {/* Recommended Unisex Team */}
      <section className="bg-[#FAF7F5] dark:bg-[#191311] border-y border-[#E8E0DC] dark:border-[#2C221E] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
            <div>
              <h2 className="font-display text-3xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
                Stylists &amp; Master Barbers
              </h2>
              <p className="mt-1.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
                Recommended specialists matched to your chosen look when booking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('book')}
              className="text-sm font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline inline-flex items-center gap-1 w-fit"
            >
              Book with a specialist
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {featuredStylists.map((stylist) => (
              <div
                key={stylist.id}
                className="card-lift bg-white dark:bg-[#1E1715] border border-[#E8E0DC] dark:border-[#322723] rounded-2xl overflow-hidden flex flex-col"
              >
                <StudioImage
                  src={stylist.imageUrl}
                  alt={stylist.name}
                  containerClassName="aspect-[4/5] w-full"
                  className="object-top"
                />
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#231714] dark:text-[#F5EFEA] truncate">
                      {stylist.name}
                    </h3>
                    <span className="text-xs font-semibold tabular-nums inline-flex items-center gap-1 shrink-0 text-[#231714] dark:text-[#F5EFEA]">
                      <Star className="w-3.5 h-3.5 fill-[#E04843] text-[#E04843]" aria-hidden="true" />
                      {stylist.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-[#665550] dark:text-[#B8A9A1]">
                    {stylist.title} · {stylist.experienceYears} yrs
                  </p>
                  <p className="text-xs text-[#806F69] dark:text-[#A3938B] flex-1">
                    {stylist.specialties.join(' · ')}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('book', { stylistId: stylist.id })}
                    className="mt-2 w-full py-2.5 min-h-[42px] px-3 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] hover:border-[#231714] dark:hover:border-[#E04843] hover:bg-[#231714] dark:hover:bg-[#E04843] hover:text-white text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] transition-colors"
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
        <div className="lg:col-span-7 rounded-2xl bg-[#1F1512] dark:bg-[#1B1311] border border-transparent dark:border-[#322723] text-white p-6 sm:p-10 space-y-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-3xl font-bold tracking-tight">Guest Voices</h2>
            <span className="text-xs text-white/65 tabular-nums">{reviews.length} reviews</span>
          </div>
          <div className="divide-y divide-white/10">
            {recentReviews.map((review) => (
              <div key={review.id} className="py-5 first:pt-2 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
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

        <div className="lg:col-span-5 rounded-2xl bg-[#FAF7F5] dark:bg-[#1C1614] border border-[#E8E0DC] dark:border-[#322723] p-6 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <h2 className="font-display text-3xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
              Studio Policies
            </h2>
            <div className="space-y-4">
              {STUDIO_POLICIES.slice(0, 3).map((policy) => (
                <div
                  key={policy.title}
                  className="pb-4 border-b border-[#E5DBD6] dark:border-[#2E2420] last:border-b-0 last:pb-0"
                >
                  <h3 className="text-sm font-semibold text-[#231714] dark:text-[#F5EFEA]">
                    {policy.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#665550] dark:text-[#B8A9A1] leading-relaxed">
                    {policy.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="text-sm font-semibold text-[#C53631] dark:text-[#F89C98] hover:underline inline-flex items-center gap-1 w-fit"
          >
            Read all policies &amp; contact us
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
