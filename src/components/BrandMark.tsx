interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-9 h-9 sm:w-10 sm:h-10',
  md: 'w-11 h-11',
  lg: 'w-16 h-16',
};

/**
 * Embossed champagne-gold JW monogram seal on deep espresso card.
 * Keeps brand identity consistent across light and dark themes.
 */
export function BrandMark({ size = 'sm', className = '' }: BrandMarkProps) {
  return (
    <span
      className={`relative inline-flex rounded-full overflow-hidden shrink-0 bg-[#231714] ring-1 ring-[#C9A96E]/55 dark:ring-[#D9BC84]/60 shadow-[0_2px_8px_rgba(35,23,20,0.22)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/src/assets/images/janes_world_seal.jpg"
        alt="Jane's World monogram"
        width={512}
        height={512}
        decoding="async"
        className="w-full h-full object-cover scale-[1.03] select-none"
        draggable={false}
      />
    </span>
  );
}
