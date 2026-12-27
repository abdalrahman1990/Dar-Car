import { useState } from 'react';
import { Bell, CalendarDays, CarFront, CreditCard, Droplets, Shield } from 'lucide-react';
import { CLAY_ICONS, type ClayIconName } from '../lib/catalog.ts';

interface ClayIconProps {
  name: ClayIconName;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  alt?: string;
  className?: string;
  elevated?: boolean;
  frameless?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<ClayIconProps['size']>, string> = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-8 h-8 rounded-xl',
  md: 'w-11 h-11 rounded-2xl',
  lg: 'w-14 h-14 rounded-2xl',
  xl: 'w-20 h-20 rounded-[24px]',
};

const FALLBACK_ICON_SIZES: Record<NonNullable<ClayIconProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-4.5 h-4.5',
  md: 'w-6 h-6',
  lg: 'w-7 h-7',
  xl: 'w-10 h-10',
};

function FallbackSvg({ name, className }: { name: ClayIconName; className: string }) {
  switch (name) {
    case 'wash':
      return <Droplets className={className} />;
    case 'car':
      return <CarFront className={className} />;
    case 'calendar':
      return <CalendarDays className={className} />;
    case 'card':
      return <CreditCard className={className} />;
    case 'bell':
      return <Bell className={className} />;
    case 'shield':
      return <Shield className={className} />;
  }
}

export function ClayIcon({
  name,
  size = 'md',
  alt = '',
  className = '',
  elevated = false,
  frameless = false,
}: ClayIconProps) {
  const [failed, setFailed] = useState(false);

  const surfaceClass = frameless
    ? 'bg-transparent shadow-none'
    : elevated
      ? 'bg-[#E8F4FC] shadow-[0_4px_10px_rgba(15,33,48,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)]'
      : 'bg-[#E8F4FC] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden ${surfaceClass} ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden={alt === '' ? true : undefined}
    >
      {failed ? (
        <FallbackSvg name={name} className={`text-[#0D5C75] ${FALLBACK_ICON_SIZES[size]}`} />
      ) : (
        <img
          src={CLAY_ICONS[name]}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover select-none pointer-events-none ${
            frameless ? 'scale-[1.32] mix-blend-multiply' : 'scale-[1.06]'
          }`}
        />
      )}
    </span>
  );
}
