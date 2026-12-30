import type { PackageId } from '../types/models.ts';

export interface BookingThemeMeta {
  id: PackageId;
  label: string;
  accentHex: string;
  accentDeepHex: string;
  tintHex: string;
  surfaceHighlight: string;
  periodTag: string;
}

export const BOOKING_THEMES: Record<PackageId, BookingThemeMeta> = {
  express: {
    id: 'express',
    label: 'منعش مائي',
    accentHex: '#0B6E8E',
    accentDeepHex: '#084D65',
    tintHex: '#E6F4F9',
    surfaceHighlight: 'rgba(11, 110, 142, 0.12)',
    periodTag: 'سريع وعملي',
  },
  signature: {
    id: 'signature',
    label: 'بحري كلاسيكي',
    accentHex: '#0D5C75',
    accentDeepHex: '#094152',
    tintHex: '#E3F1F5',
    surfaceHighlight: 'rgba(13, 92, 117, 0.12)',
    periodTag: 'الأكثر اختياراً',
  },
  detail: {
    id: 'detail',
    label: 'برونزي دافئ',
    accentHex: '#8A5A2B',
    accentDeepHex: '#633E1B',
    tintHex: '#F7F0E6',
    surfaceHighlight: 'rgba(138, 90, 43, 0.12)',
    periodTag: 'عناية عميقة',
  },
  ceramic: {
    id: 'ceramic',
    label: 'ياقوتي ليلي',
    accentHex: '#243B5A',
    accentDeepHex: '#142338',
    tintHex: '#E9EEF5',
    surfaceHighlight: 'rgba(36, 59, 90, 0.14)',
    periodTag: 'حماية فائقة',
  },
};

export function getBookingTheme(packageId: PackageId): BookingThemeMeta {
  return BOOKING_THEMES[packageId] ?? BOOKING_THEMES.signature;
}

export type TimePeriodKey = 'morning' | 'afternoon' | 'evening';

export interface TimeSlotGroup {
  key: TimePeriodKey;
  label: string;
  hint: string;
  slots: string[];
}

function parseSlotHour24(slot: string): number {
  const match = slot.match(/(\d{1,2})(?::(\d{2}))?\s*(ص|م|AM|PM)?/i);
  if (!match) return 12;
  let hour = Number(match[1]);
  const period = (match[3] || '').toLowerCase();
  const isPM = period === 'م' || period === 'pm';
  const isAM = period === 'ص' || period === 'am';
  if (isPM && hour < 12) hour += 12;
  if (isAM && hour === 12) hour = 0;
  return hour;
}

export function groupSlotsByPeriod(slots: string[]): TimeSlotGroup[] {
  const morning: string[] = [];
  const afternoon: string[] = [];
  const evening: string[] = [];

  for (const slot of slots) {
    const h = parseSlotHour24(slot);
    if (h < 12) {
      morning.push(slot);
    } else if (h < 16) {
      afternoon.push(slot);
    } else {
      evening.push(slot);
    }
  }

  const groups: TimeSlotGroup[] = [];
  if (morning.length > 0) {
    groups.push({ key: 'morning', label: 'الفترة الصباحية', hint: 'أجواء هادئة ودرجة حرارة معتدلة', slots: morning });
  }
  if (afternoon.length > 0) {
    groups.push({ key: 'afternoon', label: 'فترة الظهيرة', hint: 'مثالية للغسيل السريع واليدوي', slots: afternoon });
  }
  if (evening.length > 0) {
    groups.push({ key: 'evening', label: 'الفترة المسائية', hint: 'مناسبة للتلميع وتجفيف خالٍ من البقع', slots: evening });
  }
  return groups;
}
