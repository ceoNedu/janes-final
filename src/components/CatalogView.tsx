import { useMemo, useState } from 'react';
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
  const { catalog, navigate } = useApp();
  const [category, setCategory] = useState<'All' | CatalogCategory>('All');
  const [query, setQuery] = useState('');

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E8E0DC]">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-4xl font-bold text-[#231714] tracking-tight">
            Hair &amp; Product Catalog
          </h1>
          <p className="text-[15px] text-[#665550]">
            Curated human hair wigs, virgin bundles, silky pre-stretched attachments, and scalp care
            essentials. Pair any item directly with your salon appointment.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-[#806F69] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search wigs, bundles, oils..."
            className="w-full h-11 pl-10 pr-4 rounded-lg border border-[#E8E0DC] text-sm text-[#231714] placeholder:text-[#9A8A85]"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATALOG_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#231714] text-white'
                  : 'bg-[#FAF7F5] text-[#665550] hover:text-[#231714] hover:bg-[#F0E8E5]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 border border-[#E8E0DC] rounded-xl bg-[#FAF7F5] space-y-3">
          <p className="font-display text-lg font-semibold text-[#231714]">No catalog items found</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
            className="px-4 py-2 rounded-lg bg-[#E04843] text-white text-xs font-semibold"
          >
            Show All Items
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="group flex flex-col border border-[#E8E0DC] rounded-xl overflow-hidden bg-white hover:shadow-md transition-shadow"
            >
              <StudioImage
                src={item.imageUrl}
                alt={item.name}
                containerClassName="aspect-[4/3] w-full"
                className="group-hover:scale-[1.03]"
                priceLabel={formatNaira(item.price)}
                subLabel={item.lengthOrSize}
              />

              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs text-[#665550]">
                  <span>{item.category}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      item.stock > 0 ? 'text-[#231714]' : 'text-[#C53631]'
                    }`}
                  >
                    {item.stock > 0 ? `${item.stock} in stock` : 'Out of stock'}
                  </span>
                </div>

                <h2 className="font-display text-lg font-bold text-[#231714] leading-snug">
                  {item.name}
                </h2>
                <p className="text-sm text-[#665550] flex-1 leading-relaxed">{item.description}</p>

                <div className="pt-3 border-t border-[#F0EAE7] flex items-center justify-between gap-3">
                  <span className="font-display text-base font-bold text-[#231714] tabular-nums">
                    {formatNaira(item.price)}
                  </span>
                  <button
                    type="button"
                    disabled={item.stock <= 0}
                    onClick={() => navigate('book', { catalogProductId: item.id })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#231714] hover:bg-[#E04843] disabled:opacity-40 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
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
