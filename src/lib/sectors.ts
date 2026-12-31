import { WASH_ADDONS, formatDateReadable, formatUsd, getSizeOption, getTypeOption } from './catalog.ts';
import { formatSyrianPhone, normalizeSyrianPhone } from './syriaPhone.ts';
import type { Booking, UserProfile, WorkSector, WorkerUnitType } from '../types/models.ts';

export const DAMASCUS_CENTER = { lat: 33.5138, lng: 36.2765 };

export const SECTOR_COLORS: string[] = [
  '#0D5C75',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#059669',
  '#DC2626',
  '#0891B2',
  '#4F46E5',
];

export const UNIT_TYPE_META: Record<
  WorkerUnitType,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  moto: {
    label: 'دراجة نارية سريعة',
    shortLabel: 'دراجة نارية',
    description: 'للغسيل السريع (خارجي فقط أو داخلي وخارجي سريع).',
    badgeClass: 'bg-[#E0F2FE] text-[#0369A1]',
  },
  van: {
    label: 'سيارة مجهزة بالبخار والأدوات',
    shortLabel: 'سيارة مجهزة',
    description: 'للغسلات المعقدة، البخار، التلميع العميق، السيراميك وحجرة المحرك.',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
};

export function getUnitTypeLabel(type?: WorkerUnitType): string {
  return UNIT_TYPE_META[type ?? 'moto'].label;
}

export function getUnitTypeShortLabel(type?: WorkerUnitType): string {
  return UNIT_TYPE_META[type ?? 'moto'].shortLabel;
}

export const DEFAULT_DAMASCUS_SECTORS: WorkSector[] = [
  {
    id: 'sector_1',
    code: 'SEC-1',
    name: 'القطاع 1: المزة وكفرسوسة والربوة',
    neighborhoods: 'أوتوستراد المزة، فيلات شرقية وغربية، المزة 86، كفرسوسة، الربوة',
    centerLat: 33.502,
    centerLng: 36.245,
    radiusKm: 2.6,
    colorHex: '#0D5C75',
    vanCount: 1,
    motoCount: 2,
    active: true,
  },
  {
    id: 'sector_2',
    code: 'SEC-2',
    name: 'القطاع 2: المالكي وأبو رمانة والشعلان',
    neighborhoods: 'المالكي، أبو رمانة، الشعلان، الروضة، المهاجرين، جسر الرئيس',
    centerLat: 33.516,
    centerLng: 36.275,
    radiusKm: 2.0,
    colorHex: '#2563EB',
    vanCount: 1,
    motoCount: 2,
    active: true,
  },
  {
    id: 'sector_3',
    code: 'SEC-3',
    name: 'القطاع 3: القصاع وباب توما والعباسيين',
    neighborhoods: 'القصاع، باب توما، العباسيين، التجارة، القيمرية، الشاغور',
    centerLat: 33.513,
    centerLng: 36.312,
    radiusKm: 2.2,
    colorHex: '#7C3AED',
    vanCount: 1,
    motoCount: 2,
    active: true,
  },
  {
    id: 'sector_4',
    code: 'SEC-4',
    name: 'القطاع 4: الميدان والزاهرة ونهر عيشة',
    neighborhoods: 'الميدان، الزاهرة، باب مصلى، البرامكة، التضامن، نهر عيشة',
    centerLat: 33.485,
    centerLng: 36.292,
    radiusKm: 2.4,
    colorHex: '#D97706',
    vanCount: 1,
    motoCount: 2,
    active: true,
  },
  {
    id: 'sector_5',
    code: 'SEC-5',
    name: 'القطاع 5: دمر وبرزة وركن الدين',
    neighborhoods: 'دمر البلد، مشروع دمر، ركن الدين، مساكن برزة، القابون',
    centerLat: 33.541,
    centerLng: 36.266,
    radiusKm: 3.0,
    colorHex: '#059669',
    vanCount: 1,
    motoCount: 2,
    active: true,
  },
];

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function sectorAreaKm2(radiusKm: number): number {
  return Math.PI * radiusKm * radiusKm;
}

export interface SectorMatchResult {
  sector: WorkSector;
  distanceKm: number;
  insideCoverage: boolean;
}

export function findMatchingSector(
  lat: number,
  lng: number,
  sectors: WorkSector[],
): SectorMatchResult | null {
  const activeSectors = sectors.filter((s) => s.active);
  const pool = activeSectors.length > 0 ? activeSectors : sectors;
  if (pool.length === 0) return null;

  let insideBest: SectorMatchResult | null = null;
  let nearestOverall: SectorMatchResult | null = null;

  for (const sector of pool) {
    const dist = distanceKm(lat, lng, sector.centerLat, sector.centerLng);
    const candidate: SectorMatchResult = {
      sector,
      distanceKm: dist,
      insideCoverage: dist <= sector.radiusKm,
    };
    if (!nearestOverall || dist < nearestOverall.distanceKm) {
      nearestOverall = candidate;
    }
    if (candidate.insideCoverage && (!insideBest || dist < insideBest.distanceKm)) {
      insideBest = candidate;
    }
  }

  return insideBest ?? nearestOverall;
}

export function buildGoogleMapsUrl(lat?: number, lng?: number): string {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return '';
  }
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildWhatsAppDispatchMessage(
  booking: Booking,
  customer: UserProfile | undefined,
  workerName: string,
  unitType: WorkerUnitType,
): string {
  const addonNames = booking.addons
    .map((id) => WASH_ADDONS.find((a) => a.id === id)?.name ?? id)
    .filter(Boolean);
  const mapsUrl = buildGoogleMapsUrl(booking.carLat, booking.carLng);
  const amountText =
    booking.paymentMethod === 'wash_card' && booking.totalPrice === 0
      ? 'مدفوع ببطاقة الغسيل (1 رصيد)'
      : `${formatUsd(booking.totalPrice)} (${booking.paymentMethod === 'wash_card' ? 'باقي الإضافات' : 'الدفع عند الوصول'})`;

  const lines = [
    `طلب غسيل جديد — Dar & Car`,
    `مرحباً ${workerName || 'زميلنا'}، تم توجيه الطلب التالي إليك:`,
    `• رقم الحجز: ${booking.confirmationCode}`,
    `• نوع الفريق: ${getUnitTypeLabel(unitType)}`,
    booking.sectorName ? `• القطاع: ${booking.sectorName}` : '',
    `• العميل: ${customer?.displayName ?? 'عميل'}${customer?.phone ? ` (${formatSyrianPhone(customer.phone)})` : ''}`,
    `• السيارة: ${booking.carSnapshot.makeModel} · ${getTypeOption(booking.carSnapshot.vehicleType).label} · ${getSizeOption(booking.carSnapshot.size).label} · ${booking.carSnapshot.color}`,
    `• اللوحة: ${booking.carSnapshot.plateNumber}`,
    `• الباقة: ${booking.packageName}`,
    addonNames.length > 0 ? `• الإضافات: ${addonNames.join('، ')}` : '',
    `• الموعد: ${formatDateReadable(booking.date)} · ${booking.timeSlot} (${booking.durationMinutes} دقيقة)`,
    `• العنوان: ${booking.locationAddress}`,
    mapsUrl ? `• موقع السيارة على الخريطة: ${mapsUrl}` : '',
    `• المبلغ: ${amountText}`,
    booking.notes ? `• ملاحظات العميل: ${booking.notes}` : '',
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const normalized = normalizeSyrianPhone(rawPhone);
  const digits = (normalized ?? rawPhone).replace(/[^0-9]/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
