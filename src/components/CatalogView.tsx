import { useEffect, useMemo, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { CatalogCategory } from '../types';
import { formatNaira } from '../utils/format';
import { StudioImage } from './StudioImage';

const CATALOG_CATEGORIES: ('All' | CatalogCategory)[] = [
  'All',
  'Wigs',
  'Hair Bundles',
  'Attachments',
  'Hair Care Products',
];

export function CatalogView() {
  const { catalog, navigate, bookingPrefill, clearBookingPrefill } = useApp();
  const [category, setCategory] = useState<'All' | CatalogCategory>(
    bookingPrefill.catalogCategory || 'All',
  );
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (bookingPrefill.catalogCategory) {
      setCategory(bookingPrefill.catalogCategory);
      clearBookingPrefill();
    }
  }, [bookingPrefill.catalogCategory, clearBookingPrefill]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (q && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalog, category, query]);

  return (
    <div className="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E8E0DC] dark:border-[#322723]">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
            Hair &amp; Product Catalog
          </h1>
          <p className="text-[15px] text-[#665550] dark:text-[#B8A9A1]">
            Curated human hair wigs, virgin bundles, silky pre-stretched attachments, and scalp care
            essentials. Pair any item directly with your salon appointment.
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
            placeholder="Search wigs, bundles, oils..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1E1715] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pb-1">
        {CATALOG_CATEGORIES.map((cat) => {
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
            No catalog items found
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
            className="px-4 py-2.5 rounded-xl bg-[#E04843] text-white text-xs font-semibold"
          >
            Show All Items
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="group card-lift flex flex-col border border-[#E8E0DC] dark:border-[#322723] rounded-2xl overflow-hidden bg-white dark:bg-[#1C1614]"
            >
              <StudioImage
                src={item.imageUrl}
                alt={item.name}
                containerClassName="aspect-[4/3] w-full"
                className="object-top group-hover:scale-[1.03]"
                priceLabel={formatNaira(item.price)}
                subLabel={item.lengthOrSize}
              />

              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs text-[#665550] dark:text-[#B8A9A1]">
                  <span>{item.category}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      item.stock > 0
                        ? 'text-[#231714] dark:text-[#EDE4DF]'
                        : 'text-[#C53631] dark:text-[#F89C98]'
                    }`}
                  >
                    {item.stock > 0 ? `${item.stock} in stock` : 'Out of stock'}
                  </span>
                </div>

                <h2 className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA] leading-snug">
                  {item.name}
                </h2>
                <p className="text-sm text-[#665550] dark:text-[#B8A9A1] flex-1 leading-relaxed">
                  {item.description}
                </p>

                <div className="pt-3 border-t border-[#F0EAE7] dark:border-[#2E2420] flex items-center justify-between gap-3">
                  <span className="font-display text-base font-bold text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                    {formatNaira(item.price)}
                  </span>
                  <button
                    type="button"
                    disabled={item.stock <= 0}
                    onClick={() => navigate('book', { catalogProductId: item.id })}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#231714] dark:bg-[#E04843] hover:bg-[#E04843] dark:hover:bg-[#C53631] disabled:opacity-40 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    Pair with Booking
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
