import { useEffect, useMemo, useState } from 'react';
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

export type PublicPageId = 'home' | 'services' | 'catalog' | 'stylists' | 'visit';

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

const NAV_LINKS: { id: PublicPageId; label: string }[] = [
  { id: 'services', label: 'Services' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'stylists', label: 'Stylists' },
  { id: 'visit', label: 'Visit' },
];

const VALID_PUBLIC_PAGES = new Set<PublicPageId>([
  'home',
  'services',
  'catalog',
  'stylists',
  'visit',
]);

function readPublicPageFromHash(): PublicPageId {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase() as PublicPageId;
  return VALID_PUBLIC_PAGES.has(raw) ? raw : 'home';
}

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function PublicShowcase({ onOpenAuth }: PublicShowcaseProps) {
  const [activePage, setActivePage] = useState<PublicPageId>(readPublicPageFromHash);
  const [serviceFilter, setServiceFilter] = useState<'All' | ServiceCategory>('All');
  const [catalogFilter, setCatalogFilter] = useState<'All' | CatalogCategory>('All');
  const [recommendCategory, setRecommendCategory] = useState<ServiceCategory>('Wigs & Frontals');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(readPublicPageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const goToPage = (page: PublicPageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    const nextHash = page === 'home' ? '' : `#${page}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash || window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStylistMatch = (category: ServiceCategory) => {
    setRecommendCategory(category);
    goToPage('stylists');
  };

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
          <button
            type="button"
            onClick={() => goToPage('home')}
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
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 lg:gap-9"
          >
            {NAV_LINKS.map((link) => {
              const active = activePage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => goToPage(link.id)}
                  className={`relative py-1 text-sm whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[#211815] dark:text-white font-semibold'
                      : 'text-[#62534D] dark:text-[#BDB0A8] hover:text-[#211815] dark:hover:text-white font-medium'
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[2px] h-[2px] bg-[#E04843]" />
                  )}
                </button>
              );
            })}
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
            {[
              { id: 'home' as PublicPageId, label: 'Home' },
              ...NAV_LINKS,
            ].map((link) => {
              const active = activePage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => goToPage(link.id)}
                  className={`w-full flex items-center justify-between min-h-[44px] px-3 rounded-lg text-[15px] border-b border-[#F2ECE7] dark:border-[#261E1A] last:border-b-0 ${
                    active
                      ? 'bg-[#FDF0EF] dark:bg-[#E04843]/15 text-[#C53631] dark:text-[#F89C98] font-semibold'
                      : 'text-[#211815] dark:text-[#F4EEE9] font-medium'
                  }`}
                >
                  <span>{link.label}</span>
                  <ArrowRight className="w-4 h-4 opacity-50" aria-hidden="true" />
                </button>
              );
            })}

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

      <main className="flex-1 view-enter" key={activePage}>
        {/* ====================== HOME PAGE ====================== */}
        {activePage === 'home' && (
          <>
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-14 sm:pt-12 sm:pb-20 lg:pt-14 lg:pb-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between gap-8 lg:py-3">
                  <div className="space-y-5">
                    <div className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#231714] to-[#3B211B] dark:from-[#E04843]/25 dark:to-[#2C1B17] text-white px-3.5 py-2 shadow-xs w-fit">
                      <span className="font-display text-xs sm:text-[13px] font-semibold tracking-tight">
                        Jane&apos;s World Unisex Hair Salon
                      </span>
                    </div>

                    <h1 className="font-display text-[2.2rem] sm:text-5xl lg:text-[3.3rem] font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9] leading-[1.06] text-balance">
                      Neat braids, laid frontals, and clean cuts for everyone.
                    </h1>

                    <p className="text-[15px] sm:text-base text-[#5C4E48] dark:text-[#C5B8B0] leading-relaxed max-w-md">
                      Wig installations, lightweight knotless braids, packing gel, hair revamping,
                      and sharp haircuts for women, men, and children—finished with real care.
                    </p>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenAuth('signup')}
                        className="inline-flex items-center gap-2 h-12 px-6 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                      >
                        <span>Book a chair</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => goToPage('services')}
                        className="inline-flex items-center min-h-[44px] text-sm font-semibold text-[#211815] dark:text-[#F4EEE9] underline underline-offset-4 decoration-[#C8B9B0] dark:decoration-[#52453E] hover:decoration-[#E04843] transition-colors whitespace-nowrap"
                      >
                        View services &amp; prices
                      </button>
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
                        src={PHOTOS.wigInstall}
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

            {/* Clean 3-step booking guide */}
            <section className="bg-[#F7F4F1] dark:bg-[#191411] border-y border-[#EAE3DD] dark:border-[#2A221E]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12 grid grid-cols-1 md:grid-cols-3 gap-7 md:gap-10">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                    01. Pick your style &amp; stylist
                  </h2>
                  <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                    Browse services with honest pricing upfront, and check which specialist fits the
                    exact look you want.
                  </p>
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                    02. Hold your chair with 60%
                  </h2>
                  <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                    Lock your date and time with a 60% deposit, then pay the remaining 40% balance
                    in the salon.
                  </p>
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#211815] dark:text-[#F4EEE9]">
                    03. Track bookings &amp; receipts
                  </h2>
                  <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                    View payment receipts, request reschedules, or cancel for a refund (minus a 5%
                    processing fee).
                  </p>
                </div>
              </div>
            </section>

            {/* Dedicated page directory — keeps Home calm and uncluttered */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
              <div className="max-w-xl space-y-2 mb-10">
                <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
                  Explore Jane&apos;s World
                </h2>
                <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
                  Jump straight to the page you need—every section has its own clean view.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  {
                    id: 'services' as PublicPageId,
                    title: 'Services & Prices',
                    meta: `${SEED_SERVICES.length} services · From ₦1,500`,
                    desc: 'Wig installs, knotless braids, packing gel, revamping, and family haircuts.',
                    image: PHOTOS.packingGel,
                  },
                  {
                    id: 'catalog' as PublicPageId,
                    title: 'Hair & Care Catalog',
                    meta: `${SEED_CATALOG.length} stocked items`,
                    desc: 'Frontal wigs, raw virgin hair bundles, braiding attachments, and scalp care.',
                    image: PHOTOS.rawBundles,
                  },
                  {
                    id: 'stylists' as PublicPageId,
                    title: 'Stylists & Matches',
                    meta: `${SEED_STYLISTS.length} specialists`,
                    desc: 'Use our stylist recommender and read reviews from recent clients.',
                    image: PHOTOS.stylistJane,
                  },
                  {
                    id: 'visit' as PublicPageId,
                    title: 'Visit & Policies',
                    meta: 'Hours, contact & address',
                    desc: 'Opening times, phone line, 60% deposit terms, and salon location.',
                    image: PHOTOS.salonFullInterior,
                  },
                ].map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => goToPage(card.id)}
                    className="group text-left flex flex-col"
                  >
                    <StudioImage
                      src={card.image}
                      alt={card.title}
                      containerClassName="w-full aspect-[4/3] rounded-xl"
                      className="object-top group-hover:scale-[1.03]"
                    />
                    <p className="mt-3.5 text-xs text-[#6B5C56] dark:text-[#A99B93] tabular-nums">
                      {card.meta}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-[#211815] dark:text-[#F4EEE9] group-hover:text-[#C53631] dark:group-hover:text-[#F49B97] transition-colors flex items-center gap-1.5">
                      <span>{card.title}</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </h3>
                    <p className="mt-1 text-sm text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed">
                      {card.desc}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {/* ====================== SERVICES PAGE ====================== */}
        {activePage === 'services' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#EAE3DD] dark:border-[#2A221E]">
              <div className="space-y-2 max-w-xl">
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
                  Services &amp; price list
                </h1>
                <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
                  Honest rates for women, men, and children. Select any service to book or see our
                  recommended stylist.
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
                    containerClassName="w-24 h-24 sm:w-28 sm:h-28 rounded-lg shrink-0"
                    className="object-top group-hover:scale-[1.03]"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
                      <h2 className="font-display text-[17px] sm:text-lg font-semibold text-[#211815] dark:text-[#F4EEE9] leading-snug">
                        {service.name}
                      </h2>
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
                      <button
                        type="button"
                        onClick={() => openStylistMatch(service.category)}
                        className="text-xs text-[#6B5C56] dark:text-[#A99B93] hover:text-[#211815] dark:hover:text-white underline-offset-4 hover:underline transition-colors"
                      >
                        See recommended stylist
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ====================== CATALOG PAGE ====================== */}
        {activePage === 'catalog' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#EAE3DD] dark:border-[#2A221E]">
              <div className="space-y-2 max-w-xl">
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
                  Hair &amp; care catalog
                </h1>
                <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
                  Wigs, raw virgin bundles, braiding attachments, and scalp care stocked inside the
                  salon for pick-up or fitting.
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
                    className="object-center group-hover:scale-[1.03]"
                  />

                  <div className="flex-1 flex flex-col pt-4">
                    <p className="text-xs text-[#6B5C56] dark:text-[#A99B93]">
                      {item.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {item.lengthOrSize}
                    </p>
                    <h2 className="mt-1.5 font-display text-lg font-semibold text-[#211815] dark:text-[#F4EEE9] leading-snug">
                      {item.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#5C4E48] dark:text-[#C5B8B0] leading-relaxed flex-1">
                      {item.description}
                    </p>

                    <div className="mt-4 pt-3.5 border-t border-[#EAE3DD] dark:border-[#2A221E] flex items-center justify-between gap-4">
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
          </section>
        )}

        {/* ====================== STYLISTS PAGE ====================== */}
        {activePage === 'stylists' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
            <div className="max-w-2xl space-y-2 mb-8">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9]">
                Stylist recommendations &amp; team
              </h1>
              <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA]">
                Choose what you want done and we&apos;ll highlight the best specialist on our team.
              </p>
            </div>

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
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#211815] dark:text-[#F4EEE9]">
                      {recommendedStylist.name}
                    </h2>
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

            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9] mb-8">
              Meet the full team
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
              {SEED_STYLISTS.map((stylist) => {
                const isMatch = stylist.id === recommendedStylist?.id;
                return (
                  <article key={stylist.id} className="group flex flex-col">
                    <StudioImage
                      src={stylist.imageUrl}
                      alt={stylist.name}
                      containerClassName={`w-full aspect-[4/5] rounded-xl ${
                        isMatch
                          ? 'ring-2 ring-[#E04843] ring-offset-2 ring-offset-white dark:ring-offset-[#120E0C]'
                          : ''
                      }`}
                      className="object-top group-hover:scale-[1.02]"
                    />
                    <div className="pt-4 space-y-1.5 flex-1 flex flex-col">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold text-[#211815] dark:text-[#F4EEE9]">
                          {stylist.name}
                        </h3>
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
        )}

        {/* ====================== VISIT PAGE ====================== */}
        {activePage === 'visit' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6">
                <StudioImage
                  src={PHOTOS.salonFullInterior}
                  alt="Inside Jane's World Unisex Hair Salon"
                  containerClassName="w-full aspect-[4/3] rounded-xl"
                  className="object-center"
                />
              </div>

              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-3">
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#211815] dark:text-[#F4EEE9] leading-tight text-balance">
                    Visit Jane&apos;s World Unisex Hair Salon
                  </h1>
                  <p className="text-sm sm:text-[15px] text-[#5C4E48] dark:text-[#C0B3AA] leading-relaxed max-w-lg">
                    Create your free account to pick your preferred stylist and slot, lock it in
                    with a 60% deposit, and keep every receipt in one place.
                  </p>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-5 border-t border-[#EAE3DD] dark:border-[#2A221E] text-sm">
                  <div>
                    <dt className="text-xs text-[#6B5C56] dark:text-[#A99B93]">Phone</dt>
                    <dd className="mt-1 font-medium text-[#211815] dark:text-[#F4EEE9] tabular-nums">
                      {STUDIO_CONTACT.phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B5C56] dark:text-[#A99B93]">Hours</dt>
                    <dd className="mt-1 font-medium text-[#211815] dark:text-[#F4EEE9]">
                      {STUDIO_CONTACT.hours}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6B5C56] dark:text-[#A99B93]">Booking policy</dt>
                    <dd className="mt-1 text-[#4C3F3A] dark:text-[#D5C9C1] leading-relaxed">
                      60% deposit confirms your chair; remaining 40% is paid at the salon. Approved
                      refunds carry a 5% processing fee.
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6B5C56] dark:text-[#A99B93]">Salon address</dt>
                    <dd className="mt-1 font-medium text-[#211815] dark:text-[#F4EEE9]">
                      {STUDIO_CONTACT.address}
                    </dd>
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
                    className="inline-flex items-center min-h-[44px] px-2 text-sm font-medium text-[#211815] dark:text-[#F4EEE9] underline underline-offset-4 decoration-[#C8B9B0] dark:decoration-[#52453E] hover:decoration-[#E04843] transition-colors whitespace-nowrap"
                  >
                    I already have an account
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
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
            <button type="button" onClick={() => goToPage('home')} className="hover:text-white transition-colors">
              Home
            </button>
            <button type="button" onClick={() => goToPage('services')} className="hover:text-white transition-colors">
              Services
            </button>
            <button type="button" onClick={() => goToPage('catalog')} className="hover:text-white transition-colors">
              Catalog
            </button>
            <button type="button" onClick={() => goToPage('stylists')} className="hover:text-white transition-colors">
              Stylists
            </button>
            <button type="button" onClick={() => goToPage('visit')} className="hover:text-white transition-colors">
              Visit
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
