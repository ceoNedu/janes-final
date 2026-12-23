import React, { useEffect, useState } from 'react';
import { Scissors } from 'lucide-react';
import { isValidImageUrl } from '../utils/format';

interface StudioImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  priceLabel?: string;
  subLabel?: string;
  fallbackLabel?: string;
  children?: React.ReactNode;
}

export function StudioImage({
  src,
  alt,
  className = '',
  containerClassName = '',
  priceLabel,
  subLabel,
  fallbackLabel,
  children,
}: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const safeSrc = isValidImageUrl(src) ? src : '';

  return (
    <div className={`relative overflow-hidden bg-[#F5EEEC] dark:bg-[#261D1A] ${containerClassName}`}>
      {!failed && safeSrc ? (
        <img
          src={safeSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover object-top transition-transform duration-300 ease-out ${className}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#FAF3F0] via-[#F2E7E3] to-[#EADAD4] dark:from-[#2A201C] dark:via-[#221916] dark:to-[#1B1412] text-[#665550] dark:text-[#B8A9A1] p-4 text-center">
          <Scissors className="w-6 h-6 text-[#E04843]" aria-hidden="true" />
          <span className="text-xs font-medium tracking-tight max-w-[180px] truncate">
            {fallbackLabel || alt}
          </span>
        </div>
      )}

      {(priceLabel || subLabel) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A110E]/85 via-[#1A110E]/45 to-transparent px-3 pt-7 pb-2.5 sm:px-4 sm:pt-10 sm:pb-3.5 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {subLabel && (
              <p className="text-[11px] sm:text-[12px] font-medium text-white/90 truncate">
                {subLabel}
              </p>
            )}
            {priceLabel && (
              <p className="font-display text-sm sm:text-lg font-bold text-white tabular-nums leading-tight">
                {priceLabel}
              </p>
            )}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
