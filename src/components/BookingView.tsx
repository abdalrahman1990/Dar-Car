import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, ChevronLeft, MapPin, Plus } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  buildUpcomingDates,
  formatDateReadable,
  formatUsd,
  getPackageOption,
  getSizeOption,
  getTypeOption,
  PAINT_COLORS,
  sanitizePlate,
  STUDIO_LOCATIONS,
  TIME_SLOTS,
  VEHICLE_SIZES,
  VEHICLE_TYPES,
  WASH_ADDONS,
  WASH_PACKAGES,
} from '../lib/catalog.ts';
import type {
  LocationType,
  PackageId,
  PaymentMethod,
  UserProfile,
  Vehicle,
  VehicleFormInput,
  VehicleSize,
  VehicleType,
} from '../types/models.ts';
import { BeforeAfterShowcase } from './BeforeAfterShowcase.tsx';
import { CarSilhouette } from './CarSilhouette.tsx';
import { ClayIcon } from './ClayIcon.tsx';
import { HeroBannerSlider } from './HeroBannerSlider.tsx';
import { WashWeatherWidget } from './WashWeatherWidget.tsx';

interface BookingViewProps {
  user: User | null;
  profile: UserProfile | null;
  vehicles: Vehicle[];
  preselectedVehicleId?: string | null;
  onClearPreselect?: () => void;
  onSignIn: () => void;
  onCreateBooking: (payload: {
    existingVehicleId?: string;
    newVehicleInput?: VehicleFormInput;
    packageId: PackageId;
    addonIds: string[];
    locationType: LocationType;
    locationAddress: string;
    date: string;
    timeSlot: string;
    paymentMethod: PaymentMethod;
    notes: string;
  }) => Promise<{ confirmationCode: string }>;
  onGoToBookings: () => void;
  onGoToCard: () => void;
}

const DEFAULT_INLINE_CAR: VehicleFormInput = {
  nickname: '',
  makeModel: '',
  vehicleType: 'sedan',
  size: 'midsize',
  color: 'تيل بحري',
  colorHex: '#0D5C75',
  plateNumber: '',
  year: new Date().getFullYear(),
  notes: '',
  isDefault: true,
};

export function BookingView({
  user,
  profile,
  vehicles,
  preselectedVehicleId,
  onClearPreselect,
  onSignIn,
  onCreateBooking,
  onGoToBookings,
  onGoToCard,
}: BookingViewProps) {
  const formRef = useRef<HTMLDivElement | null>(null);
  const upcomingDates = useMemo(() => buildUpcomingDates(10), []);

  const [carMode, setCarMode] = useState<'saved' | 'new'>('new');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [inlineCar, setInlineCar] = useState<VehicleFormInput>(DEFAULT_INLINE_CAR);
  const [packageId, setPackageId] = useState<PackageId>('signature');
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [locationType, setLocationType] = useState<LocationType>('studio');
  const [studioId, setStudioId] = useState<string>(STUDIO_LOCATIONS[0].id);
  const [mobileAddress, setMobileAddress] = useState<string>('');
  const [date, setDate] = useState<string>(upcomingDates[0].iso);
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[2]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card_at_bay');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedVehicleId && vehicles.some((v) => v.id === preselectedVehicleId)) {
      setCarMode('saved');
      setSelectedVehicleId(preselectedVehicleId);
      onClearPreselect?.();
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (vehicles.length > 0 && !selectedVehicleId) {
      const def = vehicles.find((v) => v.isDefault) || vehicles[0];
      setSelectedVehicleId(def.id);
      setCarMode('saved');
    } else if (vehicles.length === 0) {
      setCarMode('new');
    }
  }, [vehicles, preselectedVehicleId, selectedVehicleId, onClearPreselect]);

  const activeVehicle = useMemo(() => {
    if (carMode === 'saved') {
      const found = vehicles.find((v) => v.id === selectedVehicleId);
      if (found) {
        return {
          makeModel: found.makeModel,
          vehicleType: found.vehicleType,
          size: found.size,
          color: found.color,
          colorHex: found.colorHex,
          plateNumber: found.plateNumber,
        };
      }
    }
    return {
      makeModel: inlineCar.makeModel.trim() || 'سيارتك',
      vehicleType: inlineCar.vehicleType,
      size: inlineCar.size,
      color: inlineCar.color,
      colorHex: inlineCar.colorHex,
      plateNumber: sanitizePlate(inlineCar.plateNumber) || 'PLATE',
    };
  }, [carMode, vehicles, selectedVehicleId, inlineCar]);

  const selectedPkg = getPackageOption(packageId);
  const sizeInfo = getSizeOption(activeVehicle.size);
  const typeInfo = getTypeOption(activeVehicle.vehicleType);

  const selectedAddons = useMemo(
    () => WASH_ADDONS.filter((a) => addonIds.includes(a.id)),
    [addonIds],
  );
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const addonsDuration = selectedAddons.reduce((sum, a) => sum + a.durationMinutes, 0);
  const totalDuration = selectedPkg.durationMinutes + addonsDuration;

  const canUseWashCard = Boolean(profile && profile.washCredits >= 1 && selectedPkg.canUseCredit);
  const effectivePayment: PaymentMethod = canUseWashCard && paymentMethod === 'wash_card' ? 'wash_card' : 'card_at_bay';
  const totalDue = effectivePayment === 'wash_card' ? addonsTotal : selectedPkg.price + sizeInfo.surcharge + addonsTotal;

  const selectedStudio = STUDIO_LOCATIONS.find((s) => s.id === studioId) ?? STUDIO_LOCATIONS[0];
  const resolvedAddress = locationType === 'studio' ? `${selectedStudio.name} · ${selectedStudio.address}` : mobileAddress.trim();

  const toggleAddon = (id: string) => {
    setAddonIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= BLUEPRINT_LIMITS.maxAddons) return prev;
      return [...prev, id];
    });
  };

  const handleInlineTypeChange = (type: VehicleType) => {
    const info = getTypeOption(type);
    setInlineCar((prev) => ({ ...prev, vehicleType: type, size: info.defaultSize }));
  };

  const handleSubmit = async () => {
    setError('');
    if (!user) {
      onSignIn();
      return;
    }

    if (carMode === 'new') {
      if (!inlineCar.makeModel.trim()) {
        setError('يرجى إدخال ماركة وموديل السيارة قبل التأكيد.');
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (!sanitizePlate(inlineCar.plateNumber)) {
        setError('يرجى إدخال رقم لوحة السيارة قبل التأكيد.');
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    } else if (!selectedVehicleId) {
      setError('اختر سيارة محفوظة أو أدخل بيانات سيارة جديدة.');
      return;
    }

    if (locationType === 'mobile' && mobileAddress.trim().length < 5) {
      setError('أدخل عنوان المنزل أو موقف السيارة لخدمة الغسيل المتنقل.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onCreateBooking({
        existingVehicleId: carMode === 'saved' ? selectedVehicleId : undefined,
        newVehicleInput:
          carMode === 'new'
            ? {
                ...inlineCar,
                plateNumber: sanitizePlate(inlineCar.plateNumber),
                nickname: inlineCar.nickname.trim() || inlineCar.makeModel.trim(),
              }
            : undefined,
        packageId,
        addonIds,
        locationType,
        locationAddress: resolvedAddress,
        date,
        timeSlot,
        paymentMethod: effectivePayment,
        notes,
      });
      setConfirmedCode(result.confirmationCode);
      setAddonIds([]);
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام الحجز. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedCode) {
    return (
      <section className="max-w-xl mx-auto px-4 lg:px-6 py-12">
        <div className="clay-card rounded-[32px] p-6 sm:p-8 text-center">
          <div className="mx-auto flex justify-center">
            <ClayIcon name="calendar" size="xl" elevated />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130] mt-5">تم تأكيد الموعد بنجاح</h1>
          <p className="text-sm text-[#4B6175] mt-2">
            تم حجز موعد الغسيل الخاص بك. اعرض رمز التأكيد عند الوصول إلى المسار.
          </p>

          <div className="mt-6 clay-inset rounded-2xl p-5 text-start space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#4B6175]">رمز التأكيد</span>
              <span dir="ltr" className="font-mono font-semibold text-[#0F2130]">{confirmedCode}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#4B6175]">السيارة</span>
              <span className="font-medium text-[#0F2130] truncate max-w-[60%] text-end">
                {activeVehicle.makeModel} · {activeVehicle.color}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#4B6175]">الموعد</span>
              <span className="font-medium text-[#0F2130] tabular-nums">
                {formatDateReadable(date)} · {timeSlot}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#4B6175]">الباقة</span>
              <span className="font-medium text-[#0F2130]">{selectedPkg.name}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => setConfirmedCode(null)}
              className="flex-1 min-h-[48px] px-5 rounded-2xl clay-btn-soft text-sm font-semibold text-[#0F2130] cursor-pointer"
            >
              احجز غسلة أخرى
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmedCode(null);
                onGoToBookings();
              }}
              className="flex-1 min-h-[48px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
            >
              عرض مواعيدي
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 pt-4 lg:pt-8 pb-8 space-y-8 lg:space-y-12">
      {/* Interactive Hero Banner Slider */}
      <HeroBannerSlider
        onBookNow={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        onSelectPackage={(pkgId) => {
          setPackageId(pkgId);
          const pkg = getPackageOption(pkgId);
          if (!pkg.canUseCredit) {
            setPaymentMethod('card_at_bay');
          }
          formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        onGoToCard={onGoToCard}
      />

      {/* Live Weather & Wash Recommendation */}
      <WashWeatherWidget
        selectedDate={date}
        onSelectDate={(isoDate) => {
          if (upcomingDates.some((d) => d.iso === isoDate)) {
            setDate(isoDate);
          }
        }}
        onSelectRecommendedPackage={(pkgId) => {
          setPackageId(pkgId);
          const pkg = getPackageOption(pkgId);
          if (!pkg.canUseCredit) {
            setPaymentMethod('card_at_bay');
          }
          formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* Before & After Detailing Results */}
      <BeforeAfterShowcase
        onSelectPackage={(pkgId) => {
          setPackageId(pkgId);
          setPaymentMethod('card_at_bay');
          formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* Main Booking Composer */}
      <div ref={formRef} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-20">
        <div className="lg:col-span-8 space-y-10">
          {/* Step 1: Vehicle Details */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClayIcon name="car" size="lg" elevated />
                <div>
                  <h2 className="text-xl font-semibold text-[#0F2130]">01. بيانات سيارتك</h2>
                  <p className="text-sm text-[#4B6175] mt-0.5">
                    يحدد الحجم ونوع الهيكل السعر ومدة الغسيل بدقة.
                  </p>
                </div>
              </div>
              {vehicles.length > 0 && (
                <div className="inline-flex items-center p-1 clay-inset rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCarMode('saved')}
                    className={`min-h-[36px] px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      carMode === 'saved' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                    }`}
                  >
                    المحفوظة ({vehicles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCarMode('new')}
                    className={`min-h-[36px] px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      carMode === 'new' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                    }`}
                  >
                    سيارة جديدة
                  </button>
                </div>
              )}
            </div>

            {carMode === 'saved' && vehicles.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {vehicles.map((veh) => {
                  const active = selectedVehicleId === veh.id;
                  return (
                    <button
                      key={veh.id}
                      type="button"
                      onClick={() => setSelectedVehicleId(veh.id)}
                      className={`text-start p-4 rounded-2xl transition-all cursor-pointer ${
                        active ? 'clay-card-active' : 'clay-card-sm'
                      }`}
                    >
                      <CarSilhouette
                        type={veh.vehicleType}
                        size={veh.size}
                        colorHex={veh.colorHex}
                        className="h-20"
                      />
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0F2130] truncate">{veh.makeModel}</p>
                        <span dir="ltr" className="text-xs font-mono text-[#4B6175] shrink-0">{veh.plateNumber}</span>
                      </div>
                      <p className="text-xs text-[#4B6175] mt-1">
                        {getTypeOption(veh.vehicleType).label} · {getSizeOption(veh.size).label} · {veh.color}
                      </p>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCarMode('new')}
                  className="min-h-[140px] p-4 rounded-2xl border border-dashed border-[#B9CCDD] bg-white/60 hover:bg-white hover:border-[#0D5C75] text-[#4B6175] hover:text-[#0D5C75] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  <span className="text-sm font-medium">إدخال سيارة أخرى</span>
                </button>
              </div>
            ) : (
              <div className="clay-card rounded-[28px] p-5 sm:p-6 space-y-6">
                {/* Live Car Preview */}
                <div className="clay-inset rounded-[22px] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                  <CarSilhouette
                    type={inlineCar.vehicleType}
                    size={inlineCar.size}
                    colorHex={inlineCar.colorHex}
                    className="w-56 h-24 shrink-0"
                  />
                  <div className="flex-1 text-center sm:text-start min-w-0">
                    <p className="text-lg font-semibold text-[#0F2130] truncate">
                      {inlineCar.makeModel.trim() || 'اختر مواصفات سيارتك'}
                    </p>
                    <p className="text-sm text-[#4B6175] mt-1">
                      {typeInfo.label} · {sizeInfo.label} ({sizeInfo.description}) · {inlineCar.color}
                    </p>
                    <p className="text-xs font-mono text-[#0D5C75] mt-2 tabular-nums">
                      {sizeInfo.surcharge === 0
                        ? 'السعر الأساسي'
                        : `+$${sizeInfo.surcharge} فرق حجم السيارة`}
                      {inlineCar.plateNumber ? ` · ${sanitizePlate(inlineCar.plateNumber)}` : ''}
                    </p>
                  </div>
                </div>

                {/* Make/Model & Plate */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-sm font-medium text-[#0F2130] mb-1.5">الماركة والموديل</span>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.makeModelMax}
                      placeholder="مثال: تويوتا كامري، فورد F-150"
                      value={inlineCar.makeModel}
                      onChange={(e) => setInlineCar((p) => ({ ...p, makeModel: e.target.value }))}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-medium text-[#0F2130] mb-1.5">رقم اللوحة (إنجليزي/أرقام)</span>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={BLUEPRINT_LIMITS.plateMax}
                      placeholder="ABC 1234"
                      value={inlineCar.plateNumber}
                      onChange={(e) =>
                        setInlineCar((p) => ({ ...p, plateNumber: e.target.value.toUpperCase() }))
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono uppercase text-start text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                    />
                  </label>
                </div>

                {/* Body Type Selector */}
                <div>
                  <p className="text-sm font-medium text-[#0F2130] mb-2">نوع السيارة</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {VEHICLE_TYPES.map((t) => {
                      const active = inlineCar.vehicleType === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleInlineTypeChange(t.id)}
                          className={`min-h-[44px] px-3 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                            active
                              ? 'clay-card-active text-[#0D5C75]'
                              : 'clay-btn-soft text-[#4B6175] hover:text-[#0F2130]'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Size Selector */}
                <div>
                  <p className="text-sm font-medium text-[#0F2130] mb-2">حجم السيارة</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {VEHICLE_SIZES.map((s) => {
                      const active = inlineCar.size === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setInlineCar((p) => ({ ...p, size: s.id as VehicleSize }))}
                          className={`min-h-[60px] p-3 rounded-xl text-start transition-all cursor-pointer ${
                            active ? 'clay-card-active text-[#0D5C75]' : 'clay-btn-soft text-[#0F2130]'
                          }`}
                        >
                          <span className="block text-sm font-medium">{s.label}</span>
                          <span className="block text-xs text-[#4B6175] mt-0.5 tabular-nums">
                            {s.surcharge === 0 ? 'السعر الأساسي' : `+$${s.surcharge}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Exterior Color Swatches */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-[#0F2130]">لون الطلاء</p>
                    <span className="text-xs text-[#4B6175]">{inlineCar.color}</span>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5">
                    {PAINT_COLORS.map((swatch) => {
                      const active = inlineCar.colorHex.toUpperCase() === swatch.hex.toUpperCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.name}
                          aria-label={`اختر اللون ${swatch.name}`}
                          onClick={() =>
                            setInlineCar((p) => ({ ...p, color: swatch.name, colorHex: swatch.hex }))
                          }
                          className={`h-11 w-full rounded-xl transition-transform cursor-pointer ${
                            active ? 'ring-2 ring-[#0D5C75] ring-offset-2 scale-105' : 'hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: swatch.hex,
                            border: swatch.border ? '1px solid #CBD5E1' : undefined,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Step 2: Wash Package */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <ClayIcon name="wash" size="lg" elevated />
              <div>
                <h2 className="text-xl font-semibold text-[#0F2130]">02. باقة الغسيل</h2>
                <p className="text-sm text-[#4B6175] mt-0.5">
                  اختر مستوى العناية الخارجية والداخلية المناسب لسيارتك.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {WASH_PACKAGES.map((pkg) => {
                const active = packageId === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setPackageId(pkg.id);
                      if (!pkg.canUseCredit && paymentMethod === 'wash_card') {
                        setPaymentMethod('card_at_bay');
                      }
                    }}
                    className={`text-start rounded-[26px] p-2.5 transition-all cursor-pointer flex flex-col ${
                      active ? 'clay-card-active' : 'clay-card-sm hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full rounded-[18px] bg-gradient-to-br from-[#DCEAF3] to-[#C8DFEC] overflow-hidden">
                      <img
                        src={pkg.imageUrl}
                        alt={pkg.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#0F2130]">{pkg.name}</h3>
                        <span className="text-base font-bold text-[#0D5C75] tabular-nums shrink-0">
                          {formatUsd(pkg.price)}
                        </span>
                      </div>
                      <p className="text-xs text-[#4B6175] mt-1 tabular-nums">
                        {pkg.durationMinutes} دقيقة
                        {pkg.canUseCredit ? ' · متاحة برصيد البطاقة' : ' · الدفع عند الوصول'}
                      </p>
                      <p className="text-sm text-[#4B6175] mt-2 leading-snug">{pkg.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Add-Ons */}
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold text-[#0F2130]">03. إضافات اختيارية</h2>
              <p className="text-sm text-[#4B6175] mt-0.5">أضف لمسات عناية متخصصة لسيارتك.</p>
            </div>
            <div className="clay-card rounded-[24px] p-2 space-y-1.5">
              {WASH_ADDONS.map((addon) => {
                const checked = addonIds.includes(addon.id);
                return (
                  <button
                    key={addon.id}
                    type="button"
                    onClick={() => toggleAddon(addon.id)}
                    className={`w-full min-h-[58px] px-4 py-3 rounded-[18px] flex items-center justify-between gap-4 transition-all text-start cursor-pointer ${
                      checked ? 'clay-card-active' : 'hover:bg-[#EEF4F9]/80'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                          checked ? 'clay-btn-primary' : 'clay-inset'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F2130] truncate">{addon.name}</p>
                        <p className="text-xs text-[#4B6175] tabular-nums">+{addon.durationMinutes} دقيقة</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#0F2130] tabular-nums shrink-0">
                      +{formatUsd(addon.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 4: Location, Date & Time */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClayIcon name="calendar" size="lg" elevated />
                <div>
                  <h2 className="text-xl font-semibold text-[#0F2130]">04. الوقت والمكان</h2>
                  <p className="text-sm text-[#4B6175] mt-0.5">
                    اختر زيارة أحد فروع <bdi dir="ltr">Dar &amp; Car</bdi> أو اطلب الغسيل المتنقل أمام منزلك.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center p-1 clay-inset rounded-xl">
                <button
                  type="button"
                  onClick={() => setLocationType('studio')}
                  className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    locationType === 'studio' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                  }`}
                >
                  داخل الفرع
                </button>
                <button
                  type="button"
                  onClick={() => setLocationType('mobile')}
                  className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    locationType === 'mobile' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                  }`}
                >
                  غسيل متنقل
                </button>
              </div>
            </div>

            {locationType === 'studio' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {STUDIO_LOCATIONS.map((loc) => {
                  const active = studioId === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setStudioId(loc.id)}
                      className={`text-start p-4 rounded-2xl transition-all cursor-pointer ${
                        active ? 'clay-card-active' : 'clay-card-sm'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F2130]">
                        <MapPin className="w-4 h-4 text-[#0D5C75] shrink-0" />
                        <span className="truncate">{loc.name}</span>
                      </div>
                      <p className="text-xs text-[#4B6175] mt-1.5 leading-snug">{loc.address}</p>
                      <p className="text-xs text-[#4B6175] mt-1 tabular-nums">{loc.hours}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <label className="block">
                <span className="block text-sm font-medium text-[#0F2130] mb-1.5">
                  عنوان المنزل أو موقف السيارة
                </span>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.addressMax}
                  placeholder="اسم الحي، الشارع، رقم المبنى أو الفيلا"
                  value={mobileAddress}
                  onChange={(e) => setMobileAddress(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                />
              </label>
            )}

            {/* Horizontal Date Scroller */}
            <div>
              <p className="text-sm font-medium text-[#0F2130] mb-2">اختر التاريخ</p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                {upcomingDates.map((d) => {
                  const active = date === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setDate(d.iso)}
                      className={`min-w-[74px] min-h-[68px] px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center shrink-0 transition-all cursor-pointer ${
                        active ? 'clay-btn-primary text-white' : 'clay-card-sm text-[#0F2130]'
                      }`}
                    >
                      <span className={`text-[11px] font-medium ${active ? 'text-white/85' : 'text-[#4B6175]'}`}>
                        {d.dayShort}
                      </span>
                      <span className="text-lg font-bold tabular-nums leading-tight mt-0.5">{d.dayNum}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Slots */}
            <div>
              <p className="text-sm font-medium text-[#0F2130] mb-2">اختر الوقت</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {TIME_SLOTS.map((slot) => {
                  const active = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setTimeSlot(slot)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-medium tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                        active ? 'clay-card-active text-[#0D5C75]' : 'clay-btn-soft text-[#0F2130]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">
                ملاحظات خاصة (اختياري)
              </span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.notesMax}
                placeholder="بدون معطر، التركيز على الصدام الأمامي..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
              />
            </label>
          </section>
        </div>

        {/* Sticky Booking Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="clay-card rounded-[28px] p-5 sm:p-6 space-y-5">
            <h3 className="text-lg font-semibold text-[#0F2130]">ملخص الحجز</h3>

            <div className="flex items-center gap-3 pb-4 border-b border-[#DCE6F0]">
              <span
                className="w-10 h-10 rounded-xl shrink-0 border border-[#CBD5E1]/70"
                style={{ backgroundColor: activeVehicle.colorHex }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F2130] truncate">
                  {activeVehicle.makeModel}
                </p>
                <p className="text-xs text-[#4B6175] truncate">
                  {typeInfo.label} · {sizeInfo.label} · {activeVehicle.color}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#4B6175]">{selectedPkg.name}</span>
                <span className="font-medium text-[#0F2130] tabular-nums">
                  {effectivePayment === 'wash_card' ? 'رصيد واحد' : formatUsd(selectedPkg.price)}
                </span>
              </div>
              {effectivePayment !== 'wash_card' && sizeInfo.surcharge > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-[#4B6175]">حجم السيارة ({sizeInfo.label})</span>
                  <span className="font-medium text-[#0F2130] tabular-nums">
                    +{formatUsd(sizeInfo.surcharge)}
                  </span>
                </div>
              )}
              {addonsTotal > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-[#4B6175]">
                    الإضافات ({selectedAddons.length})
                  </span>
                  <span className="font-medium text-[#0F2130] tabular-nums">
                    +{formatUsd(addonsTotal)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 text-xs text-[#4B6175]">
                <span>{formatDateReadable(date)} · {timeSlot}</span>
                <span className="tabular-nums">{totalDuration} دقيقة</span>
              </div>
            </div>

            {/* Payment Option */}
            <div className="space-y-2 pt-3 border-t border-[#DCE6F0]">
              <p className="text-xs font-medium text-[#4B6175]">طريقة الدفع</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card_at_bay')}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    effectivePayment === 'card_at_bay'
                      ? 'clay-card-active text-[#0D5C75]'
                      : 'clay-btn-soft text-[#4B6175]'
                  }`}
                >
                  الدفع عند الوصول
                </button>
                <button
                  type="button"
                  disabled={!canUseWashCard}
                  onClick={() => setPaymentMethod('wash_card')}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-medium transition-all inline-flex items-center justify-center gap-1.5 ${
                    effectivePayment === 'wash_card'
                      ? 'clay-card-active text-[#0D5C75] cursor-pointer'
                      : canUseWashCard
                        ? 'clay-btn-soft text-[#4B6175] cursor-pointer'
                        : 'clay-inset text-[#94A3B8] cursor-not-allowed'
                  }`}
                >
                  <ClayIcon name="card" size="xs" />
                  <span>بطاقة الغسيل{profile ? ` (${profile.washCredits})` : ''}</span>
                </button>
              </div>
            </div>

            <div className="flex items-baseline justify-between pt-3 border-t border-[#DCE6F0]">
              <span className="text-sm font-medium text-[#0F2130]">الإجمالي المستحق</span>
              <span className="text-2xl font-bold text-[#0F2130] tabular-nums">
                {effectivePayment === 'wash_card' && totalDue === 0 ? '1 رصيد' : formatUsd(totalDue)}
              </span>
            </div>

            {error && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] rounded-xl px-3.5 py-2.5">{error}</p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="w-full min-h-[52px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {submitting
                  ? 'جاري التأكيد...'
                  : user
                    ? 'تأكيد الحجز'
                    : 'سجّل الدخول للحجز'}
              </span>
              {!submitting && <ChevronLeft className="w-4 h-4" />}
            </button>

            <p className="text-xs text-center text-[#4B6175]">
              إعادة جدولة أو إلغاء مجاني حتى ساعتين قبل الموعد.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
