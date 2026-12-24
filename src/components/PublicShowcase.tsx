import { useMemo, useState } from 'react';
import { ArrowRight, Menu, Star, X } from 'lucide-react';
import {
  PHOTOS,
  SEED_CATALOG,
  SEED_REVIEWS,
  SEED_SERVICES,
  SEED_STYLISTS,
  STUDIO_CONTACT,
} from '../data/seedData';
import type { CatalogCategory, ServiceCategory } from '../types';
import { StudioImage } from './StudioImage';
import { ThemeToggle } from './ThemeToggle';

interface PublicShowcaseProps {
  onOpenAuth: (initialMode?: 'login' | 'signup') => void;
}

const SERVICE_CATEGORIES: readonly ServiceCategory[] = [
  'Wigs & Frontals',
  'Braids',
  'Styling',
  'Hair Care',
  'Haircuts',
];

const SERVICE_FILTERS: readonly ('All' | ServiceCategory)[] = [
  'All',
  ...SERVICE_CATEGORIES,
];

const CATALOG_FILTERS: readonly ('All' | CatalogCategory)[] = [
  'All',
  'Wigs',
  'Hair Bundles',
  'Attachments',
  'Hair Care Products',
];

const NAV_LINKS = [
  { href: '#services', label: 'Services' },
  { href: '#catalog', label: 'Catalog' },
  { href: '#stylists', label: 'Stylists' },
  { href: '#visit', label: 'Visit' },
];

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function PublicShowcase({ onOpenAuth }: PublicShowcaseProps) {
  const [serviceFilter, setServiceFilter] = useState<'All' | ServiceCategory>('All');
  const [catalogFilter, setCatalogFilter] = useState<'All' | CatalogCategory>('All');
  const [recommendCategory, setRecommendCategory] = useState<ServiceCategory>('Wigs & Frontals');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleServices = useMemo(() => {
    if (serviceFilter === 'All') return SEED_SERVICES;
    return SEED_SERVICES.filter((s) => s.category === serviceFilter);
  }, [serviceFilter]);

  const visibleCatalog = useMemo(() => {
    if (catalogFilter === 'All') return SEED_CATALOG;
    return SEED_CATALOG.filter((p) => p.category === catalogFilter);
  }, [catalogFilter]);

  const recommendedStylist = useMemo(() => {
    const candidates = SEED_STYLISTS.filter((st) => st.specialties.includes(recommendCategory));
    const pool = candidates.length > 0 ? candidates : SEED_STYLISTS;
    return [...pool].sort((a, b) => {
      if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return b.completedJobs - a.completedJobs;
    })[0];
  }, [recommendCategory]);

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#120E0C] text-[#211815] dark:text-[#F4EEE9] transition-colors duration-200 overflow-x-clip">
      {/* Slim sticky header with standout JW emblem and top-right standalone theme control */}
      <header className="sticky top-0 z-40 border-b border-[#EAE3DD] dark:border-[#2A221E] bg-white/95 dark:bg-[#120E0C]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-3 sm:gap-5 lg:gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 shrink-0 group"
          >
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E04843] via-[#C53631] to-[#231714] text-white flex items-center justify-center shadow-sm ring-1 ring-[#231714]/10 dark:ring-white/15 shrink-0 transition-transform duration-200 group-hover:scale-105"
            >
              <svg viewBox="0 0 36 36" className="w-5 h-5" fill="none">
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
            </span>
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#211815] dark:text-[#F4EEE9] whitespace-nowrap">
              Jane&apos;s World
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 lg:gap-9"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[#62534D] dark:text-[#BDB0A8] hover:text-[#211815] dark:hover:text-white underline-offset-8 hover:underline decoration-[#E04843]/70 transition-colors whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Top-right actions: standalone theme toggle always visible on mobile, tablet & desktop */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-2 text-sm font-medium text-[#62534D] dark:text-[#BDB0A8] hover:text-[#211815] dark:hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="hidden sm:inline-flex items-center justify-center h-10 px-4 sm:px-5 rounded-lg bg-[#211815] hover:bg-[#E04843] dark:bg-[#E04843] dark:hover:bg-[#C53631] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Book a chair
            </button>

            <ThemeToggle variant="compact" className="sm:hidden" />
            <ThemeToggle variant="labeled" className="hidden sm:block" />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-xl border border-[#E5DDD6] dark:border-[#322924] bg-white dark:bg-[#221A17] flex items-center justify-center text-[#211815] dark:text-[#F4EEE9] shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#EAE3DD] dark:border-[#2A221E] bg-white dark:bg-[#171210] px-4 py-5 space-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center min-h-[44px] text-[15px] font-medium text-[#211815] dark:text-[#F4EEE9] border-b border-[#F2ECE7] dark:border-[#261E1A]"
              >
                {link.label}
              </a>
            ))}

            <div className="pt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login');
                }}
                className="w-full h-11 rounded-lg border border-[#D8CEC6] dark:border-[#3A2F2A] text-sm font-semibold text-[#211815] dark:text-[#F4EEE9]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('signup');
                }}
                className="w-full h-11 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors"
              >
                Create account &amp; book
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Editorial Hero with standout brand badge & diverse real photography */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-14 sm:pt-12 sm:pb-20 lg:pt-14 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-8 lg:py-3">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#231714] to-[#3B211B] dark:from-[#E04843]/20 dark:to-[#2C1B17] text-white px-3.5 py-2 shadow-xs w-fit">
                  <span className="font-display text-xs sm:text-[13px] font-semibold tracking-tight">
                    Jane&apos;s World Unisex Hair Salon
                  </span>
                </div>

                <h1 className="font-display text-[2.2rem] sm:text-5xl lg:text-[3.3rem] font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9] leading-[1.06] text-balance">
                  Neat braids, laid frontals, and clean cuts for everyone.
                </h1>

                <p className="text-[15px] sm:text-base text-[#5C4E48] dark:text-[#C5B8B0] leading-relaxed max-w-md">
                  Wig installations, lightweight knotless braids, packing gel, hair revamping, and
                  sharp haircuts for women, men, and children—finished with real care.
                </p>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-2 h-12 px-6 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Book an appointment</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <a
                    href="#stylists"
                    className="inline-flex items-center min-h-[44px] text-sm font-semibold text-[#211815] dark:text-[#F4EEE9] underline underline-offset-4 decoration-[#C8B9B0] dark:decoration-[#52453E] hover:decoration-[#E04843] transition-colors whitespace-nowrap"
                  >
                    Find your stylist
                  </a>
                </div>
              </div>

              <div className="pt-6 border-t border-[#EAE3DD] dark:border-[#2A221E] flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs sm:text-[13px] text-[#6B5C56] dark:text-[#B2A49C] tabular-nums">
                <span>Women, men &amp; children</span>
                <span aria-hidden="true">·</span>
                <span>Open daily from 8:30 AM</span>
                <span aria-hidden="true">·</span>
                <span>60% deposit to book</span>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
              <div className="sm:col-span-7">
                <StudioImage
                  src={PHOTOS.knotlessWithAttach}
                  alt="Neat waist-length brown knotless braids"
                  containerClassName="w-full h-full rounded-xl aspect-[4/5] sm:aspect-auto sm:min-h-[460px]"
                  className="object-top"
                />
              </div>
              <div className="sm:col-span-5 grid grid-cols-2 sm:flex sm:flex-col gap-3 sm:gap-4">
                <div className="sm:flex-1 min-h-0">
                  <StudioImage
                    src={PHOTOS.longWavyHair}
                    alt="Sleek bone-straight frontal wig installation"
                    containerClassName="w-full h-full rounded-xl aspect-[4/5] sm:aspect-auto sm:min-h-[222px]"
                    className="object-top"
                  />
                </div>
                <div className="sm:flex-1 min-h-0">
                  <StudioImage
                    src={PHOTOS.maleHaircut}
                    alt="Sharp men's skin fade haircut"
                    containerClassName="w-full h-full rounded-xl aspect-[4/5] sm:aspect-auto sm:min-h-[222px]"
                    className="object-top"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Simple 3-step guide band */}
        <section className="bg-[#F7F4F1] dark:bg-[#191411] border-y border-[#EAE3DD] dark:border-[#2A221E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12 grid grid-cols-1 md:grid-cols-3 gap-7 md:gap-10">
            <div>
              <h2 className="font-display text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                01. Pick your style &amp; stylist
              </h2>
              <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                See real prices and timings upfront, and get matched with the right stylist for the
                exact service you want.
              </p>
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                02. Reserve your chair with 60%
              </h2>
              <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                Secure your date and time with a 60% deposit transfer, then pay the remaining 40%
                balance when you visit.
              </p>
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                03. Track bookings &amp; receipts
              </h2>
              <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                View confirmed receipts, request reschedules, or cancel for a refund (minus a 5%
                processing fee) from your account.
              </p>
            </div>
          </div>
        </section>

        {/* Services & Price List — editorial ledger */}
        <section
          id="services"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#EAE3DD] dark:border-[#2A221E]">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
                Services &amp; price list
              </h2>
              <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
                Honest rates for women, men, and children. Select any service to book or jump to
                our stylist recommendations below.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter salon services"
              className="flex items-center gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mb-[1px]"
            >
              {SERVICE_FILTERS.map((cat) => {
                const active = serviceFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setServiceFilter(cat)}
                    className={`pb-2.5 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                      active
                        ? 'border-[#E04843] text-[#211815] dark:text-white font-semibold'
                        : 'border-transparent text-[#6B5C56] dark:text-[#A99B93] hover:text-[#211815] dark:hover:text-white font-medium'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-14">
            {visibleServices.map((service) => (
              <article
                key={service.id}
                className="group py-6 border-b border-[#EFEAE5] dark:border-[#261F1B] flex items-start gap-4 sm:gap-5"
              >
                <StudioImage
                  src={service.imageUrl}
                  alt={service.name}
                  containerClassName="w-20 h-20 sm:w-24 sm:h-24 rounded-lg shrink-0"
                  className="object-top group-hover:scale-[1.03]"
                />

                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
                    <h3 className="font-display text-[17px] sm:text-lg font-semibold text-[#211815] dark:text-[#F4EEE9] leading-snug">
                      {service.name}
                    </h3>
                    <p className="text-[15px] sm:text-base font-semibold text-[#211815] dark:text-[#F4EEE9] tabular-nums whitespace-nowrap shrink-0">
                      {service.priceMin === service.priceMax
                        ? formatNaira(service.priceMin)
                        : `${formatNaira(service.priceMin)} – ${formatNaira(service.priceMax)}`}
                    </p>
                  </div>

                  <p className="mt-1 text-xs sm:text-[13px] text-[#6B5C56] dark:text-[#B2A49C] tabular-nums">
                    {service.category}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {service.durationMins} mins
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {service.rating.toFixed(1)} rating ({service.reviewCount})
                  </p>

                  <p className="mt-2 text-sm text-[#5C4E48] dark:text-[#C5B8B0] leading-relaxed">
                    {service.description}
                  </p>

                  {service.tiers && service.tiers.length > 0 && (
                    <p className="mt-1.5 text-xs text-[#6B5C56] dark:text-[#A99B93] tabular-nums">
                      {service.tiers
                        .map((t) => `${t.label.replace(' Installation', '')}: ${formatNaira(t.price)}`)
                        .join(' · ')}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="inline-flex items-center gap-1.5 min-h-[36px] text-xs sm:text-[13px] font-semibold text-[#C53631] dark:text-[#F49B97] hover:text-[#211815] dark:hover:text-white underline underline-offset-4 decoration-[#E04843]/40 hover:decoration-current transition-colors"
                    >
                      <span>Book this service</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <a
                      href="#stylists"
                      onClick={() => setRecommendCategory(service.category)}
                      className="text-xs text-[#6B5C56] dark:text-[#A99B93] hover:text-[#211815] dark:hover:text-white underline-offset-4 hover:underline transition-colors"
                    >
                      See recommended stylist
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Hair Catalog — clean unboxed lookbook grid */}
        <section
          id="catalog"
          className="bg-[#F7F4F1] dark:bg-[#191411] border-y border-[#EAE3DD] dark:border-[#2A221E] py-16 sm:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E3DBD4] dark:border-[#2E2520]">
              <div className="space-y-2 max-w-xl">
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
                  Hair &amp; care catalog
                </h2>
                <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
                  Wigs, raw bundles, braiding attachments, and scalp care stocked inside the salon
                  for pick-up or fitting.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Filter hair catalog"
                className="flex items-center gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mb-[1px]"
              >
                {CATALOG_FILTERS.map((cat) => {
                  const active = catalogFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCatalogFilter(cat)}
                      className={`pb-2.5 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                        active
                          ? 'border-[#E04843] text-[#211815] dark:text-white font-semibold'
                          : 'border-transparent text-[#6B5C56] dark:text-[#A99B93] hover:text-[#211815] dark:hover:text-white font-medium'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
              {visibleCatalog.map((item) => (
                <article key={item.id} className="group flex flex-col">
                  <StudioImage
                    src={item.imageUrl}
                    alt={item.name}
                    containerClassName="w-full aspect-[4/3] rounded-xl"
                    className="object-top group-hover:scale-[1.03]"
                  />

                  <div className="flex-1 flex flex-col pt-4">
                    <p className="text-xs text-[#6B5C56] dark:text-[#A99B93]">
                      {item.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {item.lengthOrSize}
                    </p>
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-[#211815] dark:text-[#F4EEE9] leading-snug">
                      {item.name}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C5B8B0] leading-relaxed flex-1">
                      {item.description}
                    </p>

                    <div className="mt-4 pt-3.5 border-t border-[#E3DBD4] dark:border-[#2E2520] flex items-center justify-between gap-4">
                      <div className="tabular-nums">
                        <p className="text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                          {formatNaira(item.price)}
                        </p>
                        <p className="text-xs text-[#0F766E] dark:text-[#6EE7B7]">
                          {item.stock} available in salon
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAuth('signup')}
                        className="h-10 px-4 rounded-lg border border-[#211815] dark:border-[#F4EEE9] text-[#211815] dark:text-[#F4EEE9] hover:bg-[#211815] hover:text-white dark:hover:bg-[#F4EEE9] dark:hover:text-[#120E0C] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        Order item
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Stylist Recommendation + Team Portraits */}
        <section
          id="stylists"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24"
        >
          <div className="max-w-2xl space-y-2 mb-8">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
              Stylist recommendations
            </h2>
            <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
              Pick what you want done and we&apos;ll point you to the best specialist on our team.
            </p>
          </div>

          {/* Interactive category matcher */}
          <div className="mb-14 rounded-2xl border border-[#EAE3DD] dark:border-[#2E2520] bg-[#FAF7F5] dark:bg-[#191411] overflow-hidden">
            <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-[#EAE3DD] dark:border-[#2E2520] flex flex-wrap items-center gap-2">
              {SERVICE_CATEGORIES.map((cat) => {
                const active = recommendCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRecommendCategory(cat)}
                    className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#211815] dark:bg-[#E04843] text-white'
                        : 'bg-white dark:bg-[#231B18] border border-[#E5DDD6] dark:border-[#362B26] text-[#5C4E48] dark:text-[#C5B8B0] hover:text-[#211815] dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {recommendedStylist && (
              <div className="p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-4 lg:col-span-3">
                  <StudioImage
                    src={recommendedStylist.imageUrl}
                    alt={recommendedStylist.name}
                    containerClassName="w-full aspect-[4/4] md:aspect-[4/5] rounded-xl"
                    className="object-top"
                  />
                </div>
                <div className="md:col-span-8 lg:col-span-9 space-y-3">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#C53631] dark:text-[#F49B97]">
                    Recommended for {recommendCategory}
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#211815] dark:text-[#F4EEE9]">
                    {recommendedStylist.name}
                  </h3>
                  <p className="text-sm font-medium text-[#5C4E48] dark:text-[#C5B8B0]">
                    {recommendedStylist.title}
                  </p>
                  <p className="text-sm sm:text-[15px] text-[#4C3F3A] dark:text-[#D5C9C1] leading-relaxed max-w-2xl">
                    {recommendedStylist.bio}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[13px] text-[#6B5C56] dark:text-[#B2A49C] tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#211815] dark:text-[#F4EEE9]">
                      <Star className="w-3.5 h-3.5 fill-[#E59D2C] text-[#E59D2C]" aria-hidden="true" />
                      {recommendedStylist.rating.toFixed(2)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{recommendedStylist.experienceYears} years experience</span>
                    <span aria-hidden="true">·</span>
                    <span>{recommendedStylist.completedJobs.toLocaleString('en-NG')} sessions</span>
                    <span aria-hidden="true">·</span>
                    <span>{recommendedStylist.specialties.join(' / ')}</span>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Book with {recommendedStylist.name.split(' ')[0]}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9] mb-8">
            Meet the full team
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
            {SEED_STYLISTS.map((stylist) => {
              const isMatch = stylist.id === recommendedStylist?.id;
              return (
                <article key={stylist.id} className="group flex flex-col">
                  <StudioImage
                    src={stylist.imageUrl}
                    alt={stylist.name}
                    containerClassName={`w-full aspect-[4/5] rounded-xl ${
                      isMatch ? 'ring-2 ring-[#E04843] ring-offset-2 ring-offset-white dark:ring-offset-[#120E0C]' : ''
                    }`}
                    className="object-top group-hover:scale-[1.02]"
                  />
                  <div className="pt-4 space-y-1.5 flex-1 flex flex-col">
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="font-display text-lg font-semibold text-[#211815] dark:text-[#F4EEE9]">
                        {stylist.name}
                      </h4>
                      <span className="text-xs text-[#6B5C56] dark:text-[#A99B93] tabular-nums shrink-0">
                        {stylist.experienceYears} yrs
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13px] font-medium text-[#C53631] dark:text-[#F49B97]">
                      {stylist.title}
                      {stylist.recommended ? ' · Recommended' : ''}
                    </p>
                    <p className="text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed flex-1 pt-0.5">
                      {stylist.bio}
                    </p>
                    <p className="text-xs text-[#6B5C56] dark:text-[#A99B93] pt-2 tabular-nums">
                      {stylist.specialties.join(' · ')}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Client notes positioned directly beneath stylists */}
          <div className="mt-20 pt-14 border-t border-[#EAE3DD] dark:border-[#2A221E]">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9] mb-9">
              From recent clients
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
              {SEED_REVIEWS.map((review) => (
                <blockquote key={review.id} className="space-y-4">
                  <p className="text-[15px] sm:text-base text-[#2F2420] dark:text-[#E7DDD6] leading-relaxed">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                  <footer className="text-xs sm:text-[13px] text-[#6B5C56] dark:text-[#A99B93]">
                    <span className="font-semibold text-[#211815] dark:text-[#F4EEE9]">
                      {review.userName}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{review.serviceName}</span>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        {/* Closing Visit & Booking Band — address lives cleanly down here */}
        <section
          id="visit"
          className="bg-[#18110F] dark:bg-[#0C0908] text-[#F5EFEA] border-t border-white/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <StudioImage
                src={PHOTOS.salonFullInterior}
                alt="Inside Jane's World Unisex Hair Salon"
                containerClassName="w-full aspect-[4/3] rounded-xl bg-[#271E1B]"
                className="object-center"
              />
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-balance">
                  Ready for your next style?
                </h2>
                <p className="text-sm sm:text-[15px] text-white/75 leading-relaxed max-w-lg">
                  Create your free account to pick your preferred stylist and slot, lock it in with
                  a 60% deposit, and keep every receipt in one place.
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-4 border-t border-white/12 text-sm">
                <div>
                  <dt className="text-xs text-white/55">Phone</dt>
                  <dd className="mt-1 text-white/90 tabular-nums">{STUDIO_CONTACT.phone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/55">Hours</dt>
                  <dd className="mt-1 text-white/90">{STUDIO_CONTACT.hours}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-white/55">Booking policy</dt>
                  <dd className="mt-1 text-white/80">
                    60% deposit confirms your chair; remaining 40% is paid at the salon. Approved
                    refunds carry a 5% processing fee.
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-white/55">Salon address</dt>
                  <dd className="mt-1 text-white/90">{STUDIO_CONTACT.address}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-2 h-12 px-6 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>Create account &amp; book</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center min-h-[44px] px-2 text-sm font-medium text-white/85 hover:text-white underline underline-offset-4 decoration-white/35 hover:decoration-white transition-colors whitespace-nowrap"
                >
                  I already have an account
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#120C0B] dark:bg-[#080605] text-white/65 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-white">
              Jane&apos;s World Unisex Hair Salon
            </p>
            <p className="text-xs text-white/55">
              © {new Date().getFullYear()} Jane&apos;s World · 60% deposit · 5% refund fee
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
            <a href="#services" className="hover:text-white transition-colors">
              Services
            </a>
            <a href="#catalog" className="hover:text-white transition-colors">
              Catalog
            </a>
            <a href="#stylists" className="hover:text-white transition-colors">
              Stylists
            </a>
            <a href="#visit" className="hover:text-white transition-colors">
              Visit
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
