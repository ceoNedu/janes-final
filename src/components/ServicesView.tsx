import { useEffect, useMemo, useState } from 'react';
import { Clock, Search, Star } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { ServiceCategory } from '../types';
import { formatDuration, formatNaira, formatPriceRange } from '../utils/format';
import { StudioImage } from './StudioImage';

const CATEGORIES: ('All' | ServiceCategory)[] = [
  'All',
  'Wigs & Frontals',
  'Braids',
  'Styling',
  'Hair Care',
  'Haircuts',
];

export function ServicesView() {
  const { services, reviews, navigate, getRecommendedStylist, bookingPrefill, clearBookingPrefill } =
    useApp();
  const [category, setCategory] = useState<'All' | ServiceCategory>(
    bookingPrefill.serviceCategory || 'All',
  );
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (bookingPrefill.serviceCategory) {
      setCategory(bookingPrefill.serviceCategory);
      clearBookingPrefill();
    }
  }, [bookingPrefill.serviceCategory, clearBookingPrefill]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (!s.active) return false;
      if (category !== 'All' && s.category !== category) return false;
      if (q && !`${s.name} ${s.description} ${s.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [services, category, query]);

  return (
    <div className="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E8E0DC] dark:border-[#322723]">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
            Services &amp; Pricing
          </h1>
          <p className="text-[15px] text-[#665550] dark:text-[#B8A9A1]">
            Editorial studio looks with upfront pricing on every photo. All bookings lock in with a
            60% upfront deposit.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-[#806F69] dark:text-[#A3938B] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search braids, wigs, haircut..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1E1715] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
          />
        </div>
      </div>

      {/* Category filter segmented tabs */}
      <div className="flex flex-wrap items-center gap-2 pb-1">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#231714] text-white dark:bg-[#E04843]'
                  : 'bg-[#FAF7F5] dark:bg-[#221A17] text-[#665550] dark:text-[#C5B8B1] hover:text-[#231714] dark:hover:text-white hover:bg-[#F0E8E5] dark:hover:bg-[#2E2420]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1C1614] space-y-3">
          <p className="font-display text-lg font-semibold text-[#231714] dark:text-[#F5EFEA]">
            No matching services
          </p>
          <p className="text-sm text-[#665550] dark:text-[#B8A9A1]">
            Try clearing your search or choosing All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
            className="px-4 py-2.5 rounded-xl bg-[#E04843] text-white text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {filtered.map((service) => {
            const recStylist = getRecommendedStylist(service.category);
            const serviceReviewCount = reviews.filter((r) => r.serviceId === service.id).length;
            const deposit = Math.round(service.priceMin * 0.6);

            return (
              <article
                key={service.id}
                className="group card-lift flex flex-col border border-[#E8E0DC] dark:border-[#322723] rounded-2xl overflow-hidden bg-white dark:bg-[#1C1614]"
              >
                <StudioImage
                  src={service.imageUrl}
                  alt={`${service.name} — ${formatPriceRange(service.priceMin, service.priceMax)}`}
                  containerClassName="aspect-[4/3] w-full"
                  className="object-top group-hover:scale-[1.03]"
                  priceLabel={formatPriceRange(service.priceMin, service.priceMax)}
                  subLabel={service.name}
                />

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#665550] dark:text-[#B8A9A1]">
                    <span>{service.category}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {formatDuration(service.durationMins)}
                    </span>
                  </div>

                  <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA] leading-snug">
                    {service.name}
                  </h2>

                  <p className="text-sm text-[#665550] dark:text-[#B8A9A1] leading-relaxed flex-1">
                    {service.description}
                  </p>

                  {service.tiers && service.tiers.length > 0 && (
                    <div className="text-xs text-[#4A3B36] dark:text-[#D5C9C2] border-t border-[#F0EAE7] dark:border-[#2E2420] pt-2.5 space-y-1">
                      {service.tiers.map((tier) => (
                        <div key={tier.label} className="flex justify-between gap-2">
                          <span>{tier.label}</span>
                          <span className="font-semibold tabular-nums">
                            {formatNaira(tier.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#F0EAE7] dark:border-[#2E2420] flex items-center justify-between text-xs text-[#665550] dark:text-[#B8A9A1]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#E04843] text-[#E04843]" aria-hidden="true" />
                      {service.rating.toFixed(1)} · {service.reviewCount + serviceReviewCount} reviews
                    </span>
                    <span className="tabular-nums">60% upfront: {formatNaira(deposit)}</span>
                  </div>

                  {recStylist && (
                    <p className="text-xs text-[#665550] dark:text-[#B8A9A1]">
                      Recommended stylist:{' '}
                      <span className="font-semibold text-[#231714] dark:text-[#F5EFEA]">
                        {recStylist.name}
                      </span>
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      navigate('book', {
                        serviceId: service.id,
                        stylistId: recStylist?.id,
                      })
                    }
                    className="mt-1 w-full py-2.5 min-h-[42px] px-4 rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors"
                  >
                    Book {service.name}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
