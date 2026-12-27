import { useState } from 'react';
import { Bell, CalendarDays, CarFront, CreditCard, Droplets, Shield } from 'lucide-react';
import { CLAY_ICONS, type ClayIconName } from '../lib/catalog.ts';

interface ClayIconProps {
  name: ClayIconName;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  alt?: string;
  className?: string;
  elevated?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<ClayIconProps['size']>, string> = {
  xs: 'w-5 h-5 rounded-md',
  sm: 'w-6 h-6 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-2xl',
  xl: 'w-16 h-16 rounded-[20px]',
};

const FALLBACK_ICON_SIZES: Record<NonNullable<ClayIconProps['size']>, string> = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
  xl: 'w-8 h-8',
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
}: ClayIconProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#E8F4FC] ${
        elevated
          ? 'shadow-[0_4px_10px_rgba(15,33,48,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)]'
          : 'shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]'
      } ${SIZE_CLASSES[size]} ${className}`}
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
          className="w-full h-full object-cover scale-[1.06] select-none pointer-events-none"
        />
      )}
    </span>
  );
}
