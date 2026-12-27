import { useState } from 'react';
import { Home } from 'lucide-react';
import { BRAND_LOGO_URL, BRAND_NAME } from '../lib/catalog.ts';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  tone?: 'dark' | 'light';
  subtitle?: string;
  className?: string;
}

const MARK_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'w-9 h-9 rounded-xl',
  sm: 'w-11 h-11 rounded-2xl',
  md: 'w-14 h-14 rounded-2xl',
  lg: 'w-20 h-20 rounded-[24px]',
};

const TEXT_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'text-base',
  sm: 'text-xl',
  md: 'text-xl',
  lg: 'text-2xl',
};

export function BrandLogo({
  size = 'sm',
  showWordmark = true,
  tone = 'dark',
  subtitle,
  className = '',
}: BrandLogoProps) {
  const [failed, setFailed] = useState(false);
  const titleColor = tone === 'light' ? 'text-white' : 'text-[#0F2130]';
  const subtitleColor = tone === 'light' ? 'text-white/60' : 'text-[#4B6175]';
  const ampColor = tone === 'light' ? 'text-[#7DD3E8]' : 'text-[#0D5C75]';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <span
        className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#0B4C61] border ${
          tone === 'light' ? 'border-white/20' : 'border-white/80'
        } shadow-[0_6px_14px_rgba(11,76,97,0.22),inset_0_1px_1px_rgba(255,255,255,0.3)] ${MARK_SIZE_CLASSES[size]}`}
      >
        {failed ? (
          <Home className="w-1/2 h-1/2 text-white" />
        ) : (
          <img
            src={BRAND_LOGO_URL}
            alt={BRAND_NAME}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover scale-[1.08] select-none pointer-events-none"
          />
        )}
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-none text-start">
          <span
            dir="ltr"
            className={`font-extrabold tracking-tight whitespace-nowrap ${TEXT_SIZE_CLASSES[size]} ${titleColor}`}
          >
            Dar <span className={ampColor}>&amp;</span> Car
          </span>
          {subtitle && (
            <span className={`text-[11px] font-medium mt-1 whitespace-nowrap ${subtitleColor}`}>
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
