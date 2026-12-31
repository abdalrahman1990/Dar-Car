import type {
  PackageId,
  ServiceComplexity,
  VehicleSize,
  VehicleType,
  WorkerUnitType,
} from '../types/models.ts';

export const FIXED_STUDIO_ENABLED = false;

export const BRAND_NAME = 'Dar & Car';
export const BRAND_LOGO_URL = '/src/assets/images/dar_car_logo_1798344047757.jpg';

export const HERO_IMAGE_URL = '/src/assets/images/clay3d_hero_wash_1798318803165.jpg';
export const WASH_CARD_IMAGE_URL = '/src/assets/images/clay3d_washcard_1798318804348.jpg';

export type ClayIconName = 'wash' | 'car' | 'calendar' | 'card' | 'bell' | 'shield';

export const CLAY_ICONS: Record<ClayIconName, string> = {
  wash: '/src/assets/images/icon3d_wash_book_1798320064737.jpg',
  car: '/src/assets/images/icon3d_garage_car_1798320065155.jpg',
  calendar: '/src/assets/images/icon3d_calendar_1798320065042.jpg',
  card: '/src/assets/images/icon3d_wash_card_1798320064731.jpg',
  bell: '/src/assets/images/icon3d_bell_1798320065163.jpg',
  shield: '/src/assets/images/icon3d_shield_admin_1798320066490.jpg',
};

export interface VehicleTypeOption {
  id: VehicleType;
  label: string;
  defaultSize: VehicleSize;
}

export interface VehicleSizeOption {
  id: VehicleSize;
  label: string;
  description: string;
  surcharge: number;
  scale: number;
}

export interface PaintColorOption {
  name: string;
  hex: string;
  border?: boolean;
}

export interface WashPackage {
  id: PackageId;
  name: string;
  subtitle: string;
  price: number;
  durationMinutes: number;
  imageUrl: string;
  includes: string[];
  canUseCredit: boolean;
  requiredUnitType: WorkerUnitType;
  complexity: ServiceComplexity;
  unitLabel: string;
}

export interface WashAddon {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  requiredUnitType: WorkerUnitType;
}

export interface StudioLocation {
  id: string;
  name: string;
  address: string;
  hours: string;
}

export interface CreditPack {
  id: string;
  label: string;
  credits: number;
  priceUsd: number;
  savingsLabel: string;
}

export const VEHICLE_TYPES: VehicleTypeOption[] = [
  { id: 'sedan', label: 'سيدان', defaultSize: 'midsize' },
  { id: 'hatchback', label: 'هاتشباك', defaultSize: 'compact' },
  { id: 'coupe', label: 'كوبيه', defaultSize: 'compact' },
  { id: 'convertible', label: 'مكشوفة', defaultSize: 'compact' },
  { id: 'crossover', label: 'كروس أوفر', defaultSize: 'midsize' },
  { id: 'suv', label: 'دفع رباعي', defaultSize: 'full' },
  { id: 'truck', label: 'بيك أب', defaultSize: 'xl' },
  { id: 'van', label: 'فان', defaultSize: 'xl' },
];

export const VEHICLE_SIZES: VehicleSizeOption[] = [
  { id: 'compact', label: 'صغيرة', description: 'أقل من 4.4 م', surcharge: 0, scale: 0.88 },
  { id: 'midsize', label: 'متوسطة', description: '4.4 – 4.9 م', surcharge: 5, scale: 0.96 },
  { id: 'full', label: 'كبيرة', description: '4.9 – 5.3 م', surcharge: 12, scale: 1.04 },
  { id: 'xl', label: 'كبيرة جداً', description: 'بيك أب، فان، 3 صفوف', surcharge: 20, scale: 1.12 },
];

export const PAINT_COLORS: PaintColorOption[] = [
  { name: 'أبيض لؤلؤي', hex: '#F3F4F6', border: true },
  { name: 'فضي ثلجي', hex: '#C7CDD6' },
  { name: 'رمادي صخري', hex: '#5E6875' },
  { name: 'أسود لامع', hex: '#1B2028' },
  { name: 'أزرق ليلي', hex: '#1F3A5F' },
  { name: 'تيل بحري', hex: '#0D5C75' },
  { name: 'أخضر غابات', hex: '#284B3E' },
  { name: 'أحمر قرمزي', hex: '#8E2932' },
  { name: 'رملي دافئ', hex: '#B9A68B' },
  { name: 'نحاسي داكن', hex: '#9A5B3C' },
];

export const WASH_PACKAGES: WashPackage[] = [
  {
    id: 'express',
    name: 'غسيل خارجي سريع',
    subtitle: 'رغوة وتنظيف خارجي سريع للهيكل والجنوط وتجفيف بدون بقع — خدمة سهلة عبر الدراجة النارية',
    price: 24,
    durationMinutes: 25,
    imageUrl: '/src/assets/images/clay3d_express_1798318803758.jpg',
    includes: ['رغوة متعادلة الحموضة', 'تنظيف الجنوط والإطارات', 'تجفيف نقي بدون بقع'],
    canUseCredit: true,
    requiredUnitType: 'moto',
    complexity: 'simple',
    unitLabel: 'دراجة نارية · خارجي سريع',
  },
  {
    id: 'signature',
    name: 'غسيل سريع داخلي وخارجي',
    subtitle: 'غسيل خارجي سريع مع تنظيف ومسح سريع للمقصورة والزجاج — خدمة سهلة عبر الدراجة النارية',
    price: 45,
    durationMinutes: 45,
    imageUrl: '/src/assets/images/clay3d_signature_1798318802004.jpg',
    includes: ['غسيل يدوي وحواف الأبواب', 'تنظيف ومسح سريع للمقصورة', 'تلميع الإطارات والزجاج'],
    canUseCredit: true,
    requiredUnitType: 'moto',
    complexity: 'simple',
    unitLabel: 'دراجة نارية · داخلي وخارجي سريع',
  },
  {
    id: 'detail',
    name: 'تلميع داخلي وخارجي شامل',
    subtitle: 'غسيل وتنظيف عميق بالبخار والأجهزة الاحترافية للمقاعد والهيكل — عبر سيارة الخدمة المجهزة',
    price: 98,
    durationMinutes: 110,
    imageUrl: '/src/assets/images/clay3d_detail_1798318802181.jpg',
    includes: ['إزالة الشوائب بالطين', 'تنظيف المقاعد والسجاد بالبخار', 'حماية التابلوه من الشمس'],
    canUseCredit: false,
    requiredUnitType: 'van',
    complexity: 'complex',
    unitLabel: 'سيارة مجهزة · أجهزة وبخار',
  },
  {
    id: 'ceramic',
    name: 'درع اللمعان السيراميكي',
    subtitle: 'حماية SiO2 طاردة للماء مع تلميع مرآوي وأجهزة احترافية — عبر سيارة الخدمة المجهزة',
    price: 165,
    durationMinutes: 160,
    imageUrl: '/src/assets/images/clay3d_ceramic_1798318803061.jpg',
    includes: ['تلميع لمعان أحادي المرحلة', 'طبقة حماية سيراميك SiO2', 'طلاء زجاج طارد للماء'],
    canUseCredit: false,
    requiredUnitType: 'van',
    complexity: 'complex',
    unitLabel: 'سيارة مجهزة · أجهزة وحماية',
  },
];

export const WASH_ADDONS: WashAddon[] = [
  { id: 'wheel_wax', name: 'تشميع سريع للجنوط', price: 16, durationMinutes: 15, requiredUnitType: 'moto' },
  { id: 'pet_hair', name: 'إزالة شعر الحيوانات الأليفة', price: 18, durationMinutes: 20, requiredUnitType: 'van' },
  { id: 'headlight', name: 'ترميم وتلميع المصابيح', price: 28, durationMinutes: 25, requiredUnitType: 'van' },
  { id: 'engine_bay', name: 'تنظيف وتلميع حجرة المحرك بالبخار', price: 22, durationMinutes: 20, requiredUnitType: 'van' },
  { id: 'odor_reset', name: 'إزالة الروائح بالأوزون', price: 24, durationMinutes: 30, requiredUnitType: 'van' },
];

export function resolveRequiredUnitType(packageId: PackageId, addonIds: string[]): WorkerUnitType {
  const pkg = getPackageOption(packageId);
  if (pkg.requiredUnitType === 'van') return 'van';
  const needsVanAddon = WASH_ADDONS.some(
    (addon) => addonIds.includes(addon.id) && addon.requiredUnitType === 'van',
  );
  return needsVanAddon ? 'van' : 'moto';
}

export const STUDIO_LOCATIONS: StudioLocation[] = [
  { id: 'damascus_mezzeh', name: 'فرع دمشق – المزة', address: 'أوتوستراد المزة، قرب دوار الجمارك', hours: '8:00 ص – 9:00 م' },
  { id: 'damascus_malki', name: 'فرع دمشق – المالكي', address: 'شارع عدنان المالكي، المسارات 1–4', hours: '8:30 ص – 8:30 م' },
  { id: 'aleppo_shahbaa', name: 'فرع حلب – الشهباء', address: 'حي الشهباء الجديدة، الشارع الرئيسي', hours: '8:00 ص – 9:00 م' },
];

export const TIME_SLOTS = [
  '08:00 ص',
  '09:00 ص',
  '10:00 ص',
  '11:00 ص',
  '12:30 م',
  '01:30 م',
  '02:30 م',
  '03:30 م',
  '04:30 م',
  '05:30 م',
];

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'pack_3', label: 'باقة 3 غسلات', credits: 3, priceUsd: 64, savingsLabel: 'وفر 8$ مقارنة بالفردي' },
  { id: 'pack_6', label: 'باقة 6 غسلات', credits: 6, priceUsd: 118, savingsLabel: 'وفر 26$ مقارنة بالفردي' },
  { id: 'pack_12', label: 'الباقة السنوية (12)', credits: 12, priceUsd: 215, savingsLabel: 'وفر 73$ مقارنة بالفردي' },
];

export const ADMIN_EMAIL = 'aiacount161@gmail.com';

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  platePattern: /^[A-Z0-9 \-]+$/,
  hexPattern: /^#[0-9A-Fa-f]{6}$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  nicknameMax: 60,
  makeModelMax: 80,
  colorMax: 40,
  plateMax: 16,
  notesMax: 240,
  addressMax: 160,
  notifTitleMax: 80,
  notifBodyMax: 240,
  maxAddons: 6,
  reviewCommentMax: 500,
  reviewMaxPhotos: 3,
  reviewPhotoMaxLen: 120000,
  reviewMaxHighlights: 5,
  reviewHighlightMaxLen: 40,
  reviewCarLabelMax: 100,
};

export const REVIEW_HIGHLIGHTS: string[] = [
  'لمعان ممتاز',
  'تنظيف داخلي متقن',
  'دقة في الموعد',
  'تعامل راقٍ',
  'اهتمام بالتفاصيل',
];

export function getSizeOption(size: VehicleSize): VehicleSizeOption {
  return VEHICLE_SIZES.find((item) => item.id === size) ?? VEHICLE_SIZES[1];
}

export function getTypeOption(type: VehicleType): VehicleTypeOption {
  return VEHICLE_TYPES.find((item) => item.id === type) ?? VEHICLE_TYPES[0];
}

export function getPackageOption(id: PackageId): WashPackage {
  return WASH_PACKAGES.find((item) => item.id === id) ?? WASH_PACKAGES[1];
}

export function sanitizePlate(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9 \-]/g, '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.plateMax);
}

export function buildUpcomingDates(count = 10): { iso: string; dayShort: string; dayNum: string; monthShort: string; label: string }[] {
  const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const today = new Date();
  return Array.from({ length: count }, (_, idx) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + idx);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const label = idx === 0 ? 'اليوم' : idx === 1 ? 'غداً' : `${days[d.getDay()]}، ${d.getDate()} ${months[d.getMonth()]}`;
    return {
      iso: `${yyyy}-${mm}-${dd}`,
      dayShort: idx === 0 ? 'اليوم' : idx === 1 ? 'غداً' : days[d.getDay()],
      dayNum: String(d.getDate()),
      monthShort: months[d.getMonth()],
      label,
    };
  });
}

export function formatDateReadable(isoDate: string): string {
  if (!BLUEPRINT_LIMITS.datePattern.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('ar-u-nu-latn', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(0)}`;
}

export function computeTier(totalCreditsOrWashes: number): 'standard' | 'silver' | 'gold' {
  if (totalCreditsOrWashes >= 10) return 'gold';
  if (totalCreditsOrWashes >= 4) return 'silver';
  return 'standard';
}

export const DEFAULT_MONTHLY_PLANS: import('../types/models.ts').MonthlyPlan[] = [
  {
    id: 'plan_exterior_4',
    name: 'الباقة الشهرية السريعة (4 غسلات)',
    description: '4 غسلات خارجية سريعة في موقع سيارتك عبر الدراجة النارية طوال الشهر.',
    washesPerMonth: 4,
    priceUsd: 78,
    unitType: 'moto',
    active: true,
  },
  {
    id: 'plan_hybrid_6',
    name: 'باقة العناية المتكاملة (6 زيارات)',
    description: '5 غسلات سريعة داخلية وخارجية + زيارة واحدة شاملة بالبخار والأجهزة.',
    washesPerMonth: 6,
    priceUsd: 165,
    unitType: 'van',
    active: true,
  },
  {
    id: 'plan_vip_8',
    name: 'الباقة المميزة VIP (8 زيارات)',
    description: 'أولوية قصوى بالتوزيع، 6 غسلات سريعة + زيارتا تنظيف عميق بالبخار شهرياً.',
    washesPerMonth: 8,
    priceUsd: 245,
    unitType: 'van',
    active: true,
  },
];

export function getDefaultCatalogSettings(): import('../types/models.ts').CatalogSettings {
  return {
    packages: WASH_PACKAGES.map((p) => ({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      price: p.price,
      durationMinutes: p.durationMinutes,
      active: true,
    })),
    addons: WASH_ADDONS.map((a) => ({
      id: a.id,
      name: a.name,
      price: a.price,
      durationMinutes: a.durationMinutes,
      active: true,
    })),
    monthlyPlans: DEFAULT_MONTHLY_PLANS.map((m) => ({ ...m })),
  };
}

export function mergeCatalogPackages(
  settings?: import('../types/models.ts').CatalogSettings | null,
): WashPackage[] {
  if (!settings?.packages?.length) return WASH_PACKAGES;
  return WASH_PACKAGES.map((base) => {
    const ov = settings.packages.find((item) => item.id === base.id);
    if (!ov) return base;
    return {
      ...base,
      name: ov.name || base.name,
      subtitle: ov.subtitle || base.subtitle,
      price: Number.isFinite(ov.price) && ov.price > 0 ? ov.price : base.price,
      durationMinutes:
        Number.isFinite(ov.durationMinutes) && ov.durationMinutes >= 15
          ? ov.durationMinutes
          : base.durationMinutes,
    };
  });
}

export function mergeCatalogAddons(
  settings?: import('../types/models.ts').CatalogSettings | null,
): WashAddon[] {
  if (!settings?.addons?.length) return WASH_ADDONS;
  return WASH_ADDONS.filter((base) => {
    const ov = settings.addons.find((item) => item.id === base.id);
    return ov ? ov.active !== false : true;
  }).map((base) => {
    const ov = settings.addons.find((item) => item.id === base.id);
    if (!ov) return base;
    return {
      ...base,
      name: ov.name || base.name,
      price: Number.isFinite(ov.price) && ov.price >= 0 ? ov.price : base.price,
      durationMinutes:
        Number.isFinite(ov.durationMinutes) && ov.durationMinutes >= 5
          ? ov.durationMinutes
          : base.durationMinutes,
    };
  });
}

export function mergeMonthlyPlans(
  settings?: import('../types/models.ts').CatalogSettings | null,
): import('../types/models.ts').MonthlyPlan[] {
  if (!settings?.monthlyPlans?.length) return DEFAULT_MONTHLY_PLANS;
  return settings.monthlyPlans.filter((p) => p.active !== false);
}

