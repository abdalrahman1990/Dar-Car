import { useEffect, useMemo, useRef, useState } from 'react';
import { Bike, Check, ChevronLeft, Crosshair, ExternalLink, Lock, MapPin, Plus, Truck } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  buildUpcomingDates,
  FIXED_STUDIO_ENABLED,
  formatDateReadable,
  formatUsd,
  getPackageOption,
  getSizeOption,
  getTypeOption,
  PAINT_COLORS,
  resolveRequiredUnitType,
  sanitizePlate,
  STUDIO_LOCATIONS,
  VEHICLE_SIZES,
  VEHICLE_TYPES,
  WASH_ADDONS,
  WASH_PACKAGES,
  type WashAddon,
  type WashPackage,
} from '../lib/catalog.ts';
import { getBookingTheme } from '../lib/bookingThemes.ts';
import {
  UNIT_TYPE_META,
  buildGoogleMapsUrl,
  findMatchingSector,
} from '../lib/sectors.ts';
import { getAvailableSlotsForDate } from '../services/washService.ts';
import type {
  AppUser,
  AvailabilitySettings,
  LocationType,
  PackageId,
  PaymentMethod,
  SavedAddress,
  UserProfile,
  Vehicle,
  VehicleFormInput,
  VehicleSize,
  VehicleType,
  WorkerUnitType,
  WorkSector,
} from '../types/models.ts';
import { BeforeAfterShowcase } from './BeforeAfterShowcase.tsx';
import { CarSilhouette } from './CarSilhouette.tsx';
import { ClayIcon } from './ClayIcon.tsx';
import { DamascusSectorMap } from './DamascusSectorMap.tsx';
import { DateTimePicker } from './DateTimePicker.tsx';
import { HeroBannerSlider } from './HeroBannerSlider.tsx';
import { WashWeatherWidget } from './WashWeatherWidget.tsx';

interface BookingViewProps {
  user: AppUser | null;
  profile: UserProfile | null;
  vehicles: Vehicle[];
  availability: AvailabilitySettings;
  sectors: WorkSector[];
  catalogPackages?: WashPackage[];
  catalogAddons?: WashAddon[];
  savedAddresses?: SavedAddress[];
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
    requiredUnitType: WorkerUnitType;
    sectorId?: string;
    sectorName?: string;
    carLat?: number;
    carLng?: number;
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
  availability,
  sectors,
  catalogPackages,
  catalogAddons,
  savedAddresses = [],
  preselectedVehicleId,
  onClearPreselect,
  onSignIn,
  onCreateBooking,
  onGoToBookings,
  onGoToCard,
}: BookingViewProps) {
  const packagesList = catalogPackages && catalogPackages.length > 0 ? catalogPackages : WASH_PACKAGES;
  const addonsList = catalogAddons && catalogAddons.length > 0 ? catalogAddons : WASH_ADDONS;
  const formRef = useRef<HTMLDivElement | null>(null);
  const upcomingDates = useMemo(() => buildUpcomingDates(10), []);

  const [carMode, setCarMode] = useState<'saved' | 'new'>('new');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [inlineCar, setInlineCar] = useState<VehicleFormInput>(DEFAULT_INLINE_CAR);
  const [packageId, setPackageId] = useState<PackageId>('signature');
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [locationType, setLocationType] = useState<LocationType>(FIXED_STUDIO_ENABLED ? 'studio' : 'mobile');
  const [studioId, setStudioId] = useState<string>(STUDIO_LOCATIONS[0].id);
  const [mobileAddress, setMobileAddress] = useState<string>('');
  const [carLocation, setCarLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [manualSectorId, setManualSectorId] = useState<string>('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [mapFocusTarget, setMapFocusTarget] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [date, setDate] = useState<string>(upcomingDates[0].iso);
  const availableSlots = useMemo(
    () => getAvailableSlotsForDate(availability, date),
    [availability, date],
  );
  const [timeSlot, setTimeSlot] = useState<string>(() => {
    const initial = getAvailableSlotsForDate(availability, upcomingDates[0].iso);
    return initial[0] ?? '';
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card_at_bay');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  useEffect(() => {
    if (availableSlots.length === 0) {
      if (timeSlot !== '') setTimeSlot('');
    } else if (!availableSlots.includes(timeSlot)) {
      setTimeSlot(availableSlots[0]);
    }
  }, [availableSlots, timeSlot]);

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

  const selectedPkg = packagesList.find((p) => p.id === packageId) ?? getPackageOption(packageId);
  const requiredUnitType = useMemo(
    () => resolveRequiredUnitType(packageId, addonIds),
    [packageId, addonIds],
  );
  const upgradedByAddon = selectedPkg.requiredUnitType === 'moto' && requiredUnitType === 'van';
  const unitMeta = UNIT_TYPE_META[requiredUnitType];

  const activeSectors = useMemo(() => sectors.filter((s) => s.active), [sectors]);
  const sectorMatch = useMemo(() => {
    if (carLocation) {
      return findMatchingSector(carLocation.lat, carLocation.lng, sectors);
    }
    return null;
  }, [carLocation, sectors]);

  const resolvedSector = useMemo(() => {
    if (sectorMatch) return sectorMatch.sector;
    if (manualSectorId) return activeSectors.find((s) => s.id === manualSectorId) ?? null;
    return activeSectors[0] ?? null;
  }, [sectorMatch, manualSectorId, activeSectors]);

  const activeTheme = getBookingTheme(packageId);
  const sizeInfo = getSizeOption(activeVehicle.size);
  const typeInfo = getTypeOption(activeVehicle.vehicleType);

  const selectedAddons = useMemo(
    () => addonsList.filter((a) => addonIds.includes(a.id)),
    [addonIds, addonsList],
  );
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const addonsDuration = selectedAddons.reduce((sum, a) => sum + a.durationMinutes, 0);
  const totalDuration = selectedPkg.durationMinutes + addonsDuration;

  const canUseWashCard = Boolean(profile && profile.washCredits >= 1 && selectedPkg.canUseCredit);
  const effectivePayment: PaymentMethod = canUseWashCard && paymentMethod === 'wash_card' ? 'wash_card' : 'card_at_bay';
  const totalDue = effectivePayment === 'wash_card' ? addonsTotal : selectedPkg.price + sizeInfo.surcharge + addonsTotal;

  const selectedStudio = STUDIO_LOCATIONS.find((s) => s.id === studioId) ?? STUDIO_LOCATIONS[0];
  const resolvedAddress =
    locationType === 'studio' && FIXED_STUDIO_ENABLED
      ? `${selectedStudio.name} · ${selectedStudio.address}`
      : mobileAddress.trim() || (resolvedSector ? `${resolvedSector.name}` : '');

  const handleUseGpsLocation = () => {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('المتصفح لا يدعم تحديد الموقع التلقائي. يمكنك الضغط على الخريطة مباشرة.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCarLocation(next);
        setMapFocusTarget({ lat: next.lat, lng: next.lng, zoom: 15, key: Date.now() });
        setGpsLoading(false);
      },
      () => {
        setGpsError('تعذر الحصول على موقعك الحالي. تأكد من السماح بصلاحية الموقع أو حدد سيارتك على الخريطة.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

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

    if (!carLocation) {
      setError('يرجى تحديد موقع سيارتك على الخريطة أو عبر زر GPS قبل التأكيد.');
      return;
    }
    if (mobileAddress.trim().length < 4) {
      setError('أدخل عنواناً أو علامة مميزة لموقع السيارة (الحي، الشارع، رقم البناء).');
      return;
    }
    if (availableSlots.length === 0 || !timeSlot || !availableSlots.includes(timeSlot)) {
      setError('لا توجد أوقات متاحة في اليوم المحدد. يرجى اختيار يوم آخر.');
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
        locationType: 'mobile',
        locationAddress: resolvedAddress,
        date,
        timeSlot,
        paymentMethod: effectivePayment,
        notes,
        requiredUnitType,
        sectorId: resolvedSector?.id,
        sectorName: resolvedSector?.name,
        carLat: carLocation?.lat,
        carLng: carLocation?.lng,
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
      <section className="max-w-xl mx-auto px-4 lg:px-6 py-12" data-booking-theme={packageId}>
        <div className="theme-summary-surface rounded-[32px] p-6 sm:p-8 text-center animate-booking-in">
          <div className="mx-auto flex justify-center">
            <ClayIcon name="calendar" size="xl" elevated />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130] mt-5">تم تأكيد الموعد بنجاح</h1>
          <p className="text-sm text-[#4B6175] mt-2">
            تم استلام حجزك وسيتم توجيه {unitMeta.label} إلى موقع سيارتك عبر واتساب من قبل الإدارة.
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
              <span className="text-[#4B6175]">الباقة والفريق</span>
              <span className="font-medium text-[#0F2130] text-end">
                {selectedPkg.name} · {unitMeta.shortLabel}
              </span>
            </div>
            {resolvedSector && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4B6175]">القطاع</span>
                <span className="font-medium text-[#0F2130] truncate max-w-[65%] text-end">
                  {resolvedSector.name}
                </span>
              </div>
            )}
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
              className="flex-1 min-h-[48px] px-5 rounded-2xl theme-btn-primary text-sm font-semibold cursor-pointer"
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
      <div
        ref={formRef}
        data-booking-theme={packageId}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-20"
      >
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClayIcon name="wash" size="lg" elevated />
                <div>
                  <h2 className="text-xl font-semibold text-[#0F2130]">02. باقة الغسيل ونوع الفريق</h2>
                  <p className="text-sm text-[#4B6175] mt-0.5">
                    الغسيل السريع عبر دراجة نارية، والغسلات العميقة بالبخار والأجهزة عبر سيارة مجهزة.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 text-xs text-[#4B6175]">
                <span
                  className="w-3 h-3 rounded-full border border-white/80 shadow-xs shrink-0"
                  style={{ backgroundColor: activeTheme.accentHex }}
                  aria-hidden="true"
                />
                <span>الثيم النشط:</span>
                <span className="font-semibold theme-accent-text">{activeTheme.label}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="clay-card-sm rounded-2xl p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-bold text-[#0F2130]">فريق الدراجة النارية (غسيل سهل)</p>
                  <p className="text-[#4B6175] mt-0.5">
                    غسيل خارجي سريع فقط أو داخلي وخارجي سريع بأقل وقت انتظار.
                  </p>
                </div>
              </div>
              <div className="clay-card-sm rounded-2xl p-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-bold text-[#0F2130]">سيارة الخدمة المجهزة (بخار وأجهزة)</p>
                  <p className="text-[#4B6175] mt-0.5">
                    للغسلات المعقدة، التنظيف العميق بالبخار، التلميع والسيراميك.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {packagesList.map((pkg) => {
                const active = packageId === pkg.id;
                const pkgTheme = getBookingTheme(pkg.id);
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    aria-pressed={active}
                    data-booking-theme={pkg.id}
                    onClick={() => {
                      setPackageId(pkg.id);
                      if (!pkg.canUseCredit && paymentMethod === 'wash_card') {
                        setPaymentMethod('card_at_bay');
                      }
                    }}
                    className={`group text-start rounded-[26px] p-2.5 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pkg-accent)] focus-visible:ring-offset-2 ${
                      active
                        ? 'theme-card-active package-card-selected -translate-y-0.5'
                        : 'clay-card-sm hover:-translate-y-1 transition-all duration-200'
                    }`}
                  >
                    <div className="relative package-sheen aspect-[4/3] w-full rounded-[18px] bg-gradient-to-br from-[#DCEAF3] to-[#C8DFEC] overflow-hidden">
                      <img
                        src={pkg.imageUrl}
                        alt={pkg.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
                      />
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 via-black/15 to-transparent"
                        aria-hidden="true"
                      />
                      <span className="pointer-events-none absolute bottom-2.5 start-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/95 drop-shadow-xs">
                        {pkg.requiredUnitType === 'van' ? (
                          <Truck className="w-3.5 h-3.5" />
                        ) : (
                          <Bike className="w-3.5 h-3.5" />
                        )}
                        <span>{pkg.unitLabel}</span>
                      </span>
                      {active && (
                        <span
                          key={`check-${pkg.id}`}
                          className="absolute top-2.5 end-2.5 w-7 h-7 rounded-full theme-btn-primary flex items-center justify-center animate-check-pop"
                          aria-hidden="true"
                        >
                          <Check className="w-4 h-4" strokeWidth={2.75} />
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#0F2130]">{pkg.name}</h3>
                        <span className="text-lg font-bold theme-accent-text tabular-nums shrink-0">
                          {formatUsd(pkg.price)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#4B6175] mt-1 tabular-nums">
                        <span>{pkg.durationMinutes} دقيقة</span>
                        <span aria-hidden="true">·</span>
                        <span>{pkg.canUseCredit ? 'متاحة برصيد البطاقة' : 'الدفع عند الوصول'}</span>
                      </div>

                      <p className="text-sm text-[#4B6175] mt-2 leading-snug">{pkg.subtitle}</p>

                      <ul className="mt-3 pt-2.5 border-t border-[#DCE6F0]/80 space-y-1.5">
                        {pkg.includes.map((item) => (
                          <li key={item} className="flex items-center gap-2 text-xs text-[#33495C]">
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 ${
                                active ? 'theme-accent-text' : 'text-[#7C93A6]'
                              }`}
                              strokeWidth={2.5}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item}</span>
                          </li>
                        ))}
                      </ul>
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
              {addonsList.map((addon) => {
                const checked = addonIds.includes(addon.id);
                return (
                  <button
                    key={addon.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleAddon(addon.id)}
                    className={`w-full min-h-[58px] px-4 py-3 rounded-[18px] flex items-center justify-between gap-4 transition-all text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pkg-accent)] ${
                      checked ? 'theme-card-active animate-slot-select' : 'hover:bg-[#EEF4F9]/80'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                          checked ? 'theme-btn-primary' : 'clay-inset'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 animate-check-pop" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F2130] truncate">{addon.name}</p>
                        <p className="text-xs text-[#4B6175] tabular-nums flex items-center gap-2 mt-0.5">
                          <span>+{addon.durationMinutes} دقيقة</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              addon.requiredUnitType === 'van' ? 'text-[#92400E] font-medium' : 'text-[#0369A1]'
                            }
                          >
                            {addon.requiredUnitType === 'van' ? 'تتطلب سيارة مجهزة بالبخار' : 'متاحة مع الدراجة النارية'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-semibold tabular-nums shrink-0 ${
                        checked ? 'theme-accent-text' : 'text-[#0F2130]'
                      }`}
                    >
                      +{formatUsd(addon.price)}
                    </span>
                  </button>
                );
              })}
            </div>
            {upgradedByAddon && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-[#FEF3C7] text-[#92400E] px-4 py-3 text-xs font-medium">
                <Truck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  لأنك اخترت إضافة تحتاج أجهزة متخصصة، سيتم ترقية طلبك تلقائياً إلى{' '}
                  <strong>سيارة الخدمة المجهزة بالبخار والأدوات</strong>.
                </span>
              </div>
            )}
          </section>

          {/* Step 4: Location, Date & Time */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClayIcon name="calendar" size="lg" elevated />
                <div>
                  <h2 className="text-xl font-semibold text-[#0F2130]">04. موقع السيارة والوقت</h2>
                  <p className="text-sm text-[#4B6175] mt-0.5">
                    حدد لوكيشن سيارتك داخل أحد قطاعات دمشق ليصلك الفريق المختص.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center p-1 clay-inset rounded-xl gap-1">
                <button
                  type="button"
                  disabled={!FIXED_STUDIO_ENABLED}
                  onClick={() => {
                    if (FIXED_STUDIO_ENABLED) setLocationType('studio');
                  }}
                  title={FIXED_STUDIO_ENABLED ? 'احجز داخل الفرع' : 'لا يوجد مركز ثابت حالياً'}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                    FIXED_STUDIO_ENABLED
                      ? locationType === 'studio'
                        ? 'bg-white theme-accent-text shadow-xs cursor-pointer'
                        : 'text-[#4B6175] cursor-pointer'
                      : 'text-[#94A3B8] opacity-75 cursor-not-allowed'
                  }`}
                >
                  {!FIXED_STUDIO_ENABLED && <Lock className="w-3 h-3" />}
                  <span>داخل الفرع</span>
                  {!FIXED_STUDIO_ENABLED && (
                    <span className="text-[10px] font-medium bg-[#E2E8F0] text-[#475569] px-1.5 py-0.5 rounded">
                      معطل حالياً
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setLocationType('mobile')}
                  className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    locationType === 'mobile' || !FIXED_STUDIO_ENABLED
                      ? 'bg-white theme-accent-text shadow-xs'
                      : 'text-[#4B6175]'
                  }`}
                >
                  غسيل متنقل (لموقع سيارتك)
                </button>
              </div>
            </div>

            {!FIXED_STUDIO_ENABLED && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-[#EEF4F9] border border-[#DCE6F0] px-4 py-3 text-xs text-[#33495C]">
                <MapPin className="w-4 h-4 text-[#0D5C75] shrink-0 mt-0.5" />
                <span>
                  لا يوجد مركز غسيل ثابت حالياً — خيار الحجز داخل الفرع معطل مؤقتاً، وجميع الحجوزات تتم عبر{' '}
                  <strong>الخدمة المتنقلة إلى موقع سيارتك</strong> في قطاعات دمشق.
                </span>
              </div>
            )}

            {/* Car Location Interactive Map & Damascus Sectors */}
            <div className="clay-card rounded-[26px] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[#0F2130]">حدد موقع سيارتك (اللوكيشن)</h3>
                  <p className="text-xs text-[#4B6175] mt-0.5">
                    اضغط على زر تحديد الموقع التلقائي أو انقر على الخريطة لوضع دبوس السيارة.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={handleUseGpsLocation}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Crosshair className={`w-4 h-4 ${gpsLoading ? 'animate-spin' : ''}`} />
                  <span>{gpsLoading ? 'جاري تحديد الموقع...' : 'تحديد موقعي (GPS)'}</span>
                </button>
              </div>

              {gpsError && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3.5 py-2">{gpsError}</p>
              )}

              {savedAddresses.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#4B6175]">
                    عناوينك المحفوظة — اضغط للاختيار السريع:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setCarLocation({ lat: addr.lat, lng: addr.lng });
                          setMobileAddress(addr.address);
                          if (addr.sectorId) setManualSectorId(addr.sectorId);
                          setMapFocusTarget({ lat: addr.lat, lng: addr.lng, zoom: 15, key: Date.now() });
                          setGpsError('');
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl text-xs font-semibold border border-[#0D5C75]/30 bg-[#EEF6F9] text-[#0D5C75] hover:bg-[#DFF0F5] cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{addr.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Sector Jump Chips */}
              {activeSectors.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#4B6175]">
                    قطاعات العمل في دمشق ({activeSectors.length}) — اضغط للانتقال السريع:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeSectors.map((sector) => {
                      const isMatched = resolvedSector?.id === sector.id;
                      const unitCount = requiredUnitType === 'van' ? sector.vanCount : sector.motoCount;
                      return (
                        <button
                          key={sector.id}
                          type="button"
                          onClick={() => {
                            setManualSectorId(sector.id);
                            setMapFocusTarget({
                              lat: sector.centerLat,
                              lng: sector.centerLng,
                              zoom: 13.5,
                              key: Date.now(),
                            });
                          }}
                          className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            isMatched
                              ? 'bg-[#0D1B24] text-white border-[#0D1B24]'
                              : 'bg-white text-[#0F2130] border-[#DCE6F0] hover:border-[#0D5C75]/50'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: sector.colorHex }}
                          />
                          <span>{sector.name.replace(/^القطاع\s+\d+:\s*/, '')}</span>
                          <span className={`text-[10px] tabular-nums ${isMatched ? 'text-white/75' : 'text-[#4B6175]'}`}>
                            ({unitCount} {requiredUnitType === 'van' ? 'سيارة' : 'دراجة'})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <DamascusSectorMap
                mode="customer"
                sectors={sectors}
                selectedSectorId={resolvedSector?.id ?? null}
                carLocation={carLocation}
                focusTarget={mapFocusTarget}
                onMapClick={(lat, lng) => {
                  setCarLocation({
                    lat: Number(lat.toFixed(6)),
                    lng: Number(lng.toFixed(6)),
                  });
                  setGpsError('');
                }}
                heightClass="h-[300px] sm:h-[340px]"
              />

              {/* Live Sector Coverage Status */}
              {carLocation ? (
                <div
                  className={`rounded-2xl p-3.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
                    sectorMatch?.insideCoverage
                      ? 'bg-[#DCFCE7] text-[#14532D]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold">
                      {sectorMatch?.insideCoverage
                        ? `داخل نطاق تغطية: ${sectorMatch.sector.name}`
                        : sectorMatch
                          ? `خارج حدود الدائرة مباشرة — أقرب قطاع: ${sectorMatch.sector.name} (${sectorMatch.distanceKm.toFixed(1)} كم)`
                          : 'تم حفظ إحداثيات موقع السيارة'}
                    </p>
                    {sectorMatch && (
                      <p className="text-[11px] opacity-90 tabular-nums">
                        المتاح في القطاع: {sectorMatch.sector.vanCount} سيارة مجهزة · {sectorMatch.sector.motoCount} دراجة نارية
                        {' · '}إحداثيات: <span dir="ltr" className="font-mono">{carLocation.lat.toFixed(5)}, {carLocation.lng.toFixed(5)}</span>
                      </p>
                    )}
                  </div>
                  <a
                    href={buildGoogleMapsUrl(carLocation.lat, carLocation.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/80 text-[#0F2130] font-semibold hover:bg-white shrink-0"
                  >
                    <span>معاينة الموقع</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ) : (
                <p className="text-xs text-[#4B6175] bg-[#F4F8FB] rounded-xl px-3.5 py-2.5">
                  لم يتم تحديد موقع السيارة بعد. انقر في أي مكان على خريطة دمشق أو اضغط «تحديد موقعي (GPS)».
                </p>
              )}

              <label className="block">
                <span className="block text-sm font-medium text-[#0F2130] mb-1.5">
                  العنوان التفصيلي / أقرب علامة مميزة
                </span>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.addressMax}
                  placeholder="مثال: المزة، شارع الفيلات الغربية، مقابل حديقة الجلاء، بناء رقم 12"
                  value={mobileAddress}
                  onChange={(e) => setMobileAddress(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[var(--pkg-accent)]"
                />
              </label>
            </div>

            {/* Harmonized Date Scroller & Time-Period Grouped Slots */}
            <div className="clay-card rounded-[26px] p-4 sm:p-5">
              <DateTimePicker
                dates={upcomingDates}
                availability={availability}
                selectedDate={date}
                selectedTime={timeSlot}
                onSelectDate={setDate}
                onSelectTime={setTimeSlot}
                durationMinutes={totalDuration}
              />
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
          <div className="theme-summary-surface rounded-[28px] p-5 sm:p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-[#0F2130]">ملخص الحجز</h3>
              <span className="text-xs font-medium theme-accent-text">{activeTheme.label}</span>
            </div>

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
                <span>{formatDateReadable(date)} · {timeSlot || 'غير متاح'}</span>
                <span className="tabular-nums">{totalDuration} دقيقة</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE6F0]/70 text-xs">
                <span className="text-[#4B6175]">نوع الفريق</span>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${unitMeta.badgeClass}`}>
                  {requiredUnitType === 'van' ? <Truck className="w-3 h-3" /> : <Bike className="w-3 h-3" />}
                  <span>{unitMeta.shortLabel}</span>
                </span>
              </div>
              {resolvedSector && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#4B6175]">القطاع</span>
                  <span className="font-medium text-[#0F2130] truncate max-w-[65%] text-end">
                    {resolvedSector.name.replace(/^القطاع\s+\d+:\s*/, '')}
                  </span>
                </div>
              )}
              {carLocation && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#4B6175]">موقع السيارة</span>
                  <span className="font-semibold text-[#15803D]">تم التحديد ✓</span>
                </div>
              )}
            </div>

            {/* Payment Option */}
            <div className="space-y-2 pt-3 border-t border-[#DCE6F0]">
              <p className="text-xs font-medium text-[#4B6175]">طريقة الدفع</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card_at_bay')}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    effectivePayment === 'card_at_bay'
                      ? 'theme-card-active theme-accent-text'
                      : 'clay-btn-soft text-[#4B6175]'
                  }`}
                >
                  الدفع عند الوصول
                </button>
                <button
                  type="button"
                  disabled={!canUseWashCard}
                  onClick={() => setPaymentMethod('wash_card')}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
                    effectivePayment === 'wash_card'
                      ? 'theme-card-active theme-accent-text cursor-pointer'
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
              <span
                key={`${packageId}-${effectivePayment}-${totalDue}`}
                className="text-2xl font-bold theme-accent-text tabular-nums animate-price-pop"
              >
                {effectivePayment === 'wash_card' && totalDue === 0 ? '1 رصيد' : formatUsd(totalDue)}
              </span>
            </div>

            {error && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] rounded-xl px-3.5 py-2.5">{error}</p>
            )}

            <button
              type="button"
              disabled={submitting || (Boolean(user) && availableSlots.length === 0)}
              onClick={handleSubmit}
              className="w-full min-h-[52px] px-5 rounded-2xl theme-btn-primary text-sm font-semibold disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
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
