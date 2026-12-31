import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Crosshair,
  ExternalLink,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import {
  getNextWorkerAction,
  getStatusMeta,
  isActiveBookingStatus,
  WORKER_AVAILABILITY_META,
  WORKER_ROLE_META,
} from '../lib/bookingStatus.ts';
import { formatDateReadable, formatUsd, getSizeOption, getTypeOption, resolveRequiredUnitType } from '../lib/catalog.ts';
import { buildGoogleMapsUrl, UNIT_TYPE_META } from '../lib/sectors.ts';
import { formatSyrianPhone } from '../lib/syriaPhone.ts';
import type {
  AppUser,
  Booking,
  BookingStatus,
  FieldWorker,
  WorkerAvailability,
  WorkSector,
} from '../types/models.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface StaffAppViewProps {
  user: AppUser | null;
  worker: FieldWorker | null;
  workerLoading: boolean;
  assignedBookings: Booking[];
  sectors: WorkSector[];
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitStaff: () => void;
  onOpenAdmin: () => void;
  onUpdateBookingStage: (
    booking: Booking,
    nextStatus: Exclude<BookingStatus, 'confirmed' | 'assigned' | 'cancelled'>,
    executionNotes?: string,
    coords?: { lat: number; lng: number },
  ) => Promise<void>;
  onUpdateAvailability: (workerId: string, status: WorkerAvailability) => Promise<void>;
  onUpdateLocation: (workerId: string, lat: number, lng: number) => Promise<void>;
}

type StaffTab = 'active' | 'history' | 'profile';

export function StaffAppView({
  user,
  worker,
  workerLoading,
  assignedBookings,
  sectors,
  isAdmin,
  onSignIn,
  onSignOut,
  onExitStaff,
  onOpenAdmin,
  onUpdateBookingStage,
  onUpdateAvailability,
  onUpdateLocation,
}: StaffAppViewProps) {
  const [tab, setTab] = useState<StaffTab>('active');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [notesByBooking, setNotesByBooking] = useState<Record<string, string>>({});
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [updatingGps, setUpdatingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');
  const [uidCopied, setUidCopied] = useState(false);

  const sectorNameById = useMemo(
    () => new Map(sectors.map((s) => [s.id, s.name])),
    [sectors],
  );

  const activeTasks = useMemo(
    () => assignedBookings.filter((b) => isActiveBookingStatus(b.status)),
    [assignedBookings],
  );

  const completedTasks = useMemo(
    () => assignedBookings.filter((b) => b.status === 'completed'),
    [assignedBookings],
  );

  const totalEstimatedEarnings = useMemo(() => {
    const rate = worker?.payoutPerWashUsd ?? 0;
    if (rate > 0) return completedTasks.length * rate;
    return 0;
  }, [completedTasks.length, worker?.payoutPerWashUsd]);

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setUidCopied(true);
      window.setTimeout(() => setUidCopied(false), 2000);
    } catch {
      setUidCopied(false);
    }
  };

  const handleAvailabilityChange = async (next: WorkerAvailability) => {
    if (!worker) return;
    setUpdatingAvailability(true);
    try {
      await onUpdateAvailability(worker.id, next);
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const handleSendGps = () => {
    if (!worker || !navigator.geolocation) {
      setGpsNotice('المتصفح لا يدعم تحديد الموقع حالياً.');
      return;
    }
    setUpdatingGps(true);
    setGpsNotice('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await onUpdateLocation(worker.id, pos.coords.latitude, pos.coords.longitude);
          setGpsNotice('تم تحديث موقعك الميداني بنجاح.');
        } catch {
          setGpsNotice('تعذر حفظ الموقع حالياً.');
        } finally {
          setUpdatingGps(false);
        }
      },
      () => {
        setGpsNotice('يرجى السماح بصلاحية الموقع (GPS) لتحديث موقعك.');
        setUpdatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleStageAdvance = async (booking: Booking) => {
    const nextAction = getNextWorkerAction(booking.status);
    if (!nextAction) return;
    if (
      nextAction.nextStatus === 'confirmed' ||
      nextAction.nextStatus === 'assigned' ||
      nextAction.nextStatus === 'cancelled'
    ) {
      return;
    }
    setBusyBookingId(booking.id);
    const noteText = notesByBooking[booking.id] ?? booking.executionNotes ?? '';
    try {
      let coords: { lat: number; lng: number } | undefined;
      if (worker?.currentLat && worker?.currentLng) {
        coords = { lat: worker.currentLat, lng: worker.currentLng };
      }
      await onUpdateBookingStage(booking, nextAction.nextStatus, noteText, coords);
    } finally {
      setBusyBookingId(null);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
        <div className="max-w-md w-full clay-card rounded-[32px] p-8 text-center">
          <div className="flex justify-center mb-4">
            <BrandLogo size="lg" showWordmark={false} />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130]">تطبيق العامل الميداني</h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed">
            بوابة مخصصة لعمال الدراجات النارية وقادة فرق سيارات البخار لاستلام الطلبات، تحديث حالة التنفيذ، والوصول السريع لموقع السيارة.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 w-full min-h-[50px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            تسجيل دخول العامل
          </button>
          <button
            type="button"
            onClick={onExitStaff}
            className="mt-3 inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium text-[#4B6175] hover:text-[#0F2130] cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة لتطبيق العملاء</span>
          </button>
        </div>
      </div>
    );
  }

  if (workerLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full h-64 clay-card rounded-[28px] animate-pulse" />
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
        <div className="max-w-md w-full clay-card rounded-[32px] p-7 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#0F2130]">حسابك غير مرتبط بملف عامل بعد</h1>
          <p className="text-xs text-[#4B6175] leading-relaxed">
            أرسل معرّف حسابك (UID) أدناه للإدارة لربطه بملفك في قسم <strong>القطاعات والعمال</strong> وتفعيل استلام المهام الميدانية.
          </p>
          <div className="clay-inset rounded-2xl p-3 text-start space-y-2">
            <div>
              <p className="text-[11px] text-[#4B6175]">البريد الإلكتروني</p>
              <p dir="ltr" className="text-xs font-semibold text-[#0F2130] text-start break-all">
                {user.email}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#4B6175]">معرّف الحساب (UID)</p>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <p dir="ltr" className="font-mono text-[11px] font-semibold text-[#0D5C75] break-all text-start">
                  {user.uid}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-white border border-[#DCE6F0] text-[11px] font-semibold text-[#0F2130] shrink-0 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{uidCopied ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[42px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer"
              >
                فتح لوحة الإدارة للربط
              </button>
            )}
            <button
              type="button"
              onClick={onExitStaff}
              className="min-h-[42px] px-4 rounded-xl clay-btn-soft text-xs font-semibold text-[#0F2130] cursor-pointer"
            >
              تطبيق العملاء
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[42px] px-4 rounded-xl text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  const roleMeta = WORKER_ROLE_META[worker.workerRole ?? (worker.unitType === 'van' ? 'team_leader' : 'solo_worker')];
  const availabilityKey: WorkerAvailability = worker.availabilityStatus ?? (worker.active ? 'available' : 'offline');
  const availabilityMeta = WORKER_AVAILABILITY_META[availabilityKey];
  const unitMeta = UNIT_TYPE_META[worker.unitType];
  const workerSectorName = sectorNameById.get(worker.sectorId) ?? worker.sectorId;

  return (
    <div className="min-h-screen flex flex-col pb-24">
      {/* Compact Field Header */}
      <header className="sticky top-0 z-30 bg-[#0D1B24] text-white px-3.5 sm:px-5 py-2.5 shadow-md border-b border-white/10">
        <div className="max-w-3xl mx-auto min-h-[40px] flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <BrandLogo size="xs" tone="light" showWordmark={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="text-sm font-bold truncate">{worker.name}</h1>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 whitespace-nowrap ${roleMeta.badgeClass}`}>
                  {roleMeta.shortLabel}
                </span>
              </div>
              <p className="text-[11px] text-white/70 truncate">
                {worker.teamName ? `${worker.teamName} · ` : ''}
                {workerSectorName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onExitStaff}
              className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              العملاء
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl w-full mx-auto px-4 pt-4 space-y-4">
        {/* Approval Notice */}
        {worker.approved === false && (
          <div className="rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] px-4 py-3 text-xs text-[#92400E] font-medium">
            ملفك قيد مراجعة واعتماد الإدارة. سيتم إسناد المهام لك فور التفعيل.
          </div>
        )}

        {/* Quick Live Status + GPS Card */}
        <section className="clay-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-xl text-xs font-bold ${availabilityMeta.badgeClass}`}>
              <span className={`w-2 h-2 rounded-full ${availabilityMeta.dotClass}`} />
              <span>{availabilityMeta.label}</span>
            </span>
            <button
              type="button"
              disabled={updatingGps}
              onClick={handleSendGps}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl clay-btn-soft text-xs font-semibold text-[#0D5C75] cursor-pointer disabled:opacity-60"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{updatingGps ? 'جاري التحديد...' : 'تحديث موقعي (GPS)'}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['available', 'busy', 'offline'] as const).map((statusKey) => {
              const active = availabilityKey === statusKey;
              return (
                <button
                  key={statusKey}
                  type="button"
                  disabled={updatingAvailability}
                  onClick={() => void handleAvailabilityChange(statusKey)}
                  className={`min-h-[42px] rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                    active
                      ? 'bg-[#0D1B24] text-white shadow-sm'
                      : 'bg-[#EEF4F9] text-[#4B6175] hover:bg-[#DCE6F0]'
                  }`}
                >
                  {statusKey === 'available' ? 'متاح' : statusKey === 'busy' ? 'مشغول' : 'غير متصل'}
                </button>
              );
            })}
          </div>
          {gpsNotice && (
            <p className="text-xs font-medium text-[#0D5C75] bg-[#DFF0F5] rounded-xl px-3 py-2">
              {gpsNotice}
            </p>
          )}
        </section>

        {/* Active Tasks / History / Profile */}
        {tab === 'active' ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F2130]">
                المهام النشطة ({activeTasks.length})
              </h2>
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${unitMeta.badgeClass}`}>
                {worker.unitType === 'van' ? <Truck className="w-3.5 h-3.5" /> : <Bike className="w-3.5 h-3.5" />}
                <span>{unitMeta.shortLabel}</span>
              </span>
            </div>

            {activeTasks.length === 0 ? (
              <div className="clay-card rounded-2xl p-8 text-center space-y-2">
                <ClipboardCheck className="w-10 h-10 mx-auto text-[#0D5C75] opacity-70" />
                <p className="text-sm font-bold text-[#0F2130]">لا توجد مهام مسندة إليك حالياً</p>
                <p className="text-xs text-[#4B6175]">
                  تأكد من ضبط حالتك إلى «متاح» لتصل لك الطلبات فور إسنادها من الإدارة.
                </p>
              </div>
            ) : (
              activeTasks.map((b) => {
                const st = getStatusMeta(b.status);
                const nextAction = getNextWorkerAction(b.status);
                const requiredUnit = b.requiredUnitType ?? resolveRequiredUnitType(b.packageId, b.addons);
                const mapsUrl =
                  typeof b.carLat === 'number' && typeof b.carLng === 'number'
                    ? buildGoogleMapsUrl(b.carLat, b.carLng)
                    : null;
                const busy = busyBookingId === b.id;

                return (
                  <article key={b.id} className="clay-card rounded-2xl p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p dir="ltr" className="font-mono text-xs font-bold text-[#0D5C75] text-start">
                          {b.confirmationCode}
                        </p>
                        <h3 className="text-base font-bold text-[#0F2130] mt-0.5">{b.packageName}</h3>
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${st.bgClass} ${st.textClass}`}>
                        {st.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-[#F4F8FB] rounded-xl p-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#CBD5E1] shrink-0"
                          style={{ backgroundColor: b.carSnapshot.colorHex }}
                        />
                        <span className="font-semibold text-[#0F2130]">
                          {b.carSnapshot.makeModel} ({getTypeOption(b.carSnapshot.vehicleType).label} · {getSizeOption(b.carSnapshot.size).label})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#4B6175]">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#0D5C75]" />
                        <span>
                          {formatDateReadable(b.date)} · {b.timeSlot}
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5 text-[#0F2130] sm:col-span-2">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0D5C75] mt-0.5" />
                        <span>
                          {b.sectorName ? <strong>{b.sectorName}: </strong> : null}
                          {b.locationAddress}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {mapsUrl && (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#DFF0F5] text-[#0D5C75] text-xs font-bold hover:bg-[#CDE5ED]"
                        >
                          <Navigation className="w-4 h-4" />
                          <span>فتح موقع السيارة بالخريطة</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <span className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold ${UNIT_TYPE_META[requiredUnit].badgeClass}`}>
                        {UNIT_TYPE_META[requiredUnit].shortLabel}
                      </span>
                      <span className="text-xs font-bold text-[#0F2130] ms-auto tabular-nums">
                        {formatUsd(b.totalPrice)}
                      </span>
                    </div>

                    {(b.notes || b.executionNotes) && (
                      <div className="text-xs text-[#334A5E] bg-[#FEFCE8] border border-[#FEF08A] rounded-xl px-3 py-2">
                        {b.notes && <p><strong>ملاحظة العميل:</strong> {b.notes}</p>}
                      </div>
                    )}

                    <label className="block">
                      <span className="block text-[11px] font-semibold text-[#4B6175] mb-1">
                        ملاحظات التنفيذ الميداني (اختياري)
                      </span>
                      <input
                        type="text"
                        maxLength={240}
                        placeholder="مثال: تم الوصول، السيارة جاهزة، تحتاج تلميع إضافي..."
                        value={notesByBooking[b.id] ?? b.executionNotes ?? ''}
                        onChange={(e) =>
                          setNotesByBooking((prev) => ({ ...prev, [b.id]: e.target.value }))
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                      />
                    </label>

                    {nextAction && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleStageAdvance(b)}
                        className={`w-full min-h-[50px] px-5 rounded-2xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 ${nextAction.buttonClass}`}
                      >
                        {busy ? 'جاري التحديث...' : nextAction.label}
                      </button>
                    )}
                  </article>
                );
              })
            )}
          </section>
        ) : tab === 'history' ? (
          <section className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="clay-card rounded-2xl p-4">
                <p className="text-xs text-[#4B6175]">المهام المكتملة</p>
                <p className="text-2xl font-bold text-[#0F2130] tabular-nums mt-1">
                  {completedTasks.length}
                </p>
              </div>
              <div className="clay-card rounded-2xl p-4">
                <p className="text-xs text-[#4B6175]">المستحقات التقديرية</p>
                <p className="text-2xl font-bold text-[#15803D] tabular-nums mt-1">
                  {formatUsd(totalEstimatedEarnings)}
                </p>
                <p className="text-[11px] text-[#4B6175] mt-0.5">
                  {worker.payoutPerWashUsd
                    ? `${formatUsd(worker.payoutPerWashUsd)} لكل مهمة مكتملة`
                    : 'تُحدد من الإدارة'}
                </p>
              </div>
            </div>

            {completedTasks.length === 0 ? (
              <div className="clay-card rounded-2xl p-8 text-center text-sm text-[#4B6175]">
                لا توجد مهام مكتملة في سجلك بعد.
              </div>
            ) : (
              <div className="space-y-2.5">
                {completedTasks.map((b) => (
                  <div key={b.id} className="clay-card rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F2130] truncate">{b.packageName}</p>
                      <p className="text-xs text-[#4B6175] mt-0.5 truncate">
                        {b.carSnapshot.makeModel} · {formatDateReadable(b.date)}
                      </p>
                      {b.executionNotes && (
                        <p className="text-[11px] text-[#0D5C75] mt-1">{b.executionNotes}</p>
                      )}
                    </div>
                    <div className="text-end shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        مكتمل
                      </span>
                      {worker.payoutPerWashUsd ? (
                        <p className="text-xs font-bold text-[#0F2130] tabular-nums mt-1">
                          +{formatUsd(worker.payoutPerWashUsd)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="clay-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#DFF0F5] text-[#0D5C75] flex items-center justify-center">
                {worker.unitType === 'van' ? <Truck className="w-6 h-6" /> : <Bike className="w-6 h-6" />}
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F2130]">{worker.name}</h2>
                <p className="text-xs text-[#4B6175]">{roleMeta.label}</p>
              </div>
            </div>

            <div className="divide-y divide-[#DCE6F0] text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4B6175]">القطاع</span>
                <span className="font-semibold text-[#0F2130]">{workerSectorName}</span>
              </div>
              {worker.teamName && (
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#4B6175]">اسم الفريق</span>
                  <span className="font-semibold text-[#0F2130]">{worker.teamName}</span>
                </div>
              )}
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4B6175]">رقم واتساب</span>
                <span dir="ltr" className="font-mono text-xs font-semibold text-[#0F2130] inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#0D5C75]" />
                  {formatSyrianPhone(worker.phone)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4B6175]">حالة الاعتماد</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${worker.approved !== false ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEF3C7] text-[#92400E]'}`}>
                  {worker.approved !== false ? 'معتمد' : 'بانتظار الاعتماد'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4B6175]">أجر المهمة التقديري</span>
                <span className="font-bold text-[#0F2130] tabular-nums">
                  {worker.payoutPerWashUsd ? formatUsd(worker.payoutPerWashUsd) : 'حسب الاتفاق'}
                </span>
              </div>
            </div>

            {worker.notes && (
              <div className="text-xs text-[#4B6175] bg-[#F4F8FB] rounded-xl p-3">
                <strong>ملاحظات الإدارة:</strong> {worker.notes}
              </div>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full min-h-[44px] rounded-xl clay-btn-soft text-xs font-bold text-[#0D5C75] cursor-pointer"
              >
                الانتقال إلى لوحة الإدارة
              </button>
            )}
          </section>
        )}
      </main>

      {/* Bottom Field Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 clay-bottom-nav rounded-t-[24px] pb-safe border-t border-white/80">
        <div className="max-w-lg mx-auto grid grid-cols-3 h-[66px] px-2 items-center gap-1">
          <button
            type="button"
            aria-current={tab === 'active' ? 'page' : undefined}
            onClick={() => setTab('active')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-2xl transition-all cursor-pointer ${
              tab === 'active' ? 'text-[#0D5C75] bg-[#E3F1F6]/70 font-bold' : 'text-[#5A7084]'
            }`}
          >
            <ClipboardCheck className="w-5 h-5" />
            <span className="text-[11px] whitespace-nowrap">المهام ({activeTasks.length})</span>
          </button>
          <button
            type="button"
            aria-current={tab === 'history' ? 'page' : undefined}
            onClick={() => setTab('history')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-2xl transition-all cursor-pointer ${
              tab === 'history' ? 'text-[#0D5C75] bg-[#E3F1F6]/70 font-bold' : 'text-[#5A7084]'
            }`}
          >
            <Wallet className="w-5 h-5" />
            <span className="text-[11px] whitespace-nowrap">السجل والأرباح</span>
          </button>
          <button
            type="button"
            aria-current={tab === 'profile' ? 'page' : undefined}
            onClick={() => setTab('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-2xl transition-all cursor-pointer ${
              tab === 'profile' ? 'text-[#0D5C75] bg-[#E3F1F6]/70 font-bold' : 'text-[#5A7084]'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[11px] whitespace-nowrap">حسابي</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
