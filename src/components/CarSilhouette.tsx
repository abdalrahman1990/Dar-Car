import type { VehicleSize, VehicleType } from '../types/models.ts';
import { getSizeOption } from '../lib/catalog.ts';

interface CarSilhouetteProps {
  type: VehicleType;
  size: VehicleSize;
  colorHex: string;
  className?: string;
}

function getBodyPath(type: VehicleType): { body: string; window: string; wheels: [number, number] } {
  switch (type) {
    case 'hatchback':
      return {
        body: 'M 42 74 L 46 58 C 48 53 56 50 74 49 L 98 31 C 103 28 112 27 148 27 C 166 27 177 32 184 44 L 194 58 L 196 74 L 42 74 Z',
        window: 'M 86 48 L 104 33 C 108 31 114 31 144 31 C 158 31 168 34 173 46 L 173 48 L 86 48 Z',
        wheels: [74, 166],
      };
    case 'coupe':
      return {
        body: 'M 32 74 L 38 60 C 42 54 58 50 86 48 L 114 32 C 122 28 140 28 158 34 L 180 49 L 198 56 L 200 74 L 32 74 Z',
        window: 'M 94 48 L 117 34 C 124 31 138 31 153 36 L 170 48 L 94 48 Z',
        wheels: [68, 166],
      };
    case 'convertible':
      return {
        body: 'M 32 74 L 38 59 C 42 53 60 50 88 49 L 100 38 L 106 39 L 98 49 L 154 49 L 160 44 L 196 55 L 200 74 L 32 74 Z',
        window: 'M 88 49 L 101 38 L 105 39 L 97 49 L 88 49 Z',
        wheels: [68, 166],
      };
    case 'crossover':
      return {
        body: 'M 34 74 L 38 55 C 40 49 54 46 78 45 L 103 26 C 109 23 122 22 156 22 C 172 22 184 28 192 42 L 200 58 L 200 74 L 34 74 Z',
        window: 'M 88 44 L 107 29 C 112 26 122 26 152 26 C 166 26 175 30 181 42 L 181 44 L 88 44 Z',
        wheels: [70, 168],
      };
    case 'suv':
      return {
        body: 'M 30 74 L 33 52 C 35 45 48 43 74 42 L 96 20 C 102 17 114 16 172 16 C 185 16 194 22 198 34 L 204 54 L 204 74 L 30 74 Z',
        window: 'M 84 41 L 102 23 C 107 21 114 20 168 20 C 179 20 186 24 189 35 L 191 41 L 84 41 Z',
        wheels: [68, 170],
      };
    case 'truck':
      return {
        body: 'M 24 74 L 27 52 C 29 46 44 43 70 43 L 86 20 C 90 17 98 16 126 16 C 130 16 132 19 132 23 L 132 45 L 206 46 L 208 74 L 24 74 Z',
        window: 'M 78 42 L 91 22 C 94 20 100 20 124 20 C 126 20 127 22 127 24 L 127 42 L 78 42 Z',
        wheels: [64, 172],
      };
    case 'van':
      return {
        body: 'M 28 74 L 32 50 C 36 38 48 24 64 18 C 72 15 86 14 178 14 C 192 14 200 20 202 32 L 205 56 L 205 74 L 28 74 Z',
        window: 'M 52 40 C 57 29 66 20 76 18 L 174 18 C 185 18 191 22 193 33 L 194 40 L 52 40 Z',
        wheels: [68, 170],
      };
    case 'sedan':
    default:
      return {
        body: 'M 28 74 L 34 58 C 38 52 54 49 78 48 L 106 30 C 113 26 128 25 148 26 C 160 27 170 33 178 44 L 198 52 L 202 74 L 28 74 Z',
        window: 'M 88 47 L 111 32 C 117 29 128 29 145 30 C 155 31 163 35 169 45 L 169 47 L 88 47 Z',
        wheels: [68, 168],
      };
  }
}

export function CarSilhouette({ type, size, colorHex, className = '' }: CarSilhouetteProps) {
  const { body, window: windowPath, wheels } = getBodyPath(type);
  const scale = getSizeOption(size).scale;
  const isLight = isLightHex(colorHex);
  const strokeColor = isLight ? '#94A3B8' : 'rgba(15, 23, 42, 0.35)';

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 236 96"
        role="img"
        aria-label={`${colorHex} ${size} ${type}`}
        className="w-full h-full max-w-[260px] transition-transform duration-200 ease-out"
        style={{ transform: `scale(${scale})` }}
      >
        <defs>
          <linearGradient id={`sheen-${type}-${colorHex.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isLight ? '0.6' : '0.26'} />
            <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx="118" cy="86" rx="88" ry="5" fill="#0F172A" opacity="0.1" />

        {/* Painted body shell */}
        <path d={body} fill={colorHex} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" />
        <path d={body} fill={`url(#sheen-${type}-${colorHex.slice(1)})`} />

        {/* Cabin glazing */}
        <path d={windowPath} fill="#1E293B" opacity="0.82" />
        <path d={windowPath} fill="#7DD3FC" opacity="0.16" />

        {/* Headlight & taillight accents */}
        <rect x="33" y="56" width="8" height="4" rx="2" fill="#E2E8F0" opacity="0.92" />
        <rect x="195" y="56" width="6" height="4" rx="2" fill="#DC2626" opacity="0.72" />

        {/* Wheels */}
        {wheels.map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="74" r="14" fill="#0F172A" />
            <circle cx={cx} cy="74" r="8.2" fill="#CBD5E1" />
            <circle cx={cx} cy="74" r="3.4" fill="#475569" />
          </g>
        ))}
      </svg>
    </div>
  );
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 195;
}
