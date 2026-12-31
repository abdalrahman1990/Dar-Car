import { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Truck,
  X,
} from 'lucide-react';
import { getPackageOption, resolveRequiredUnitType } from '../lib/catalog.ts';
import {
  UNIT_TYPE_META,
  buildGoogleMapsUrl,
  buildWhatsAppDispatchMessage,
  buildWhatsAppUrl,
} from '../lib/sectors.ts';
import { formatSyrianPhone, normalizeSyrianPhone } from '../lib/syriaPhone.ts';
import type {
  Booking,
  FieldWorker,
  UserProfile,
  WorkSector,
  WorkerUnitType,
} from '../types/models.ts';

interface DispatchWhatsAppModalProps {
  booking: Booking | null;
  customer?: UserProfile;
  sectors: WorkSector[];
  workers: FieldWorker[];
  onClose: () => void;
  onDispatch: (
    booking: Booking,
    args: {
      sectorId: string;
      sectorName: string;
      workerId: string;
      workerUid?: string;
      workerName: string;
      workerPhone: string;
      unitType: WorkerUnitType;
    },
  ) => Promise<void>;
}

export function DispatchWhatsAppModal({
  booking,
  customer,
  sectors,
  workers,
  onClose,
  onDispatch,
}: DispatchWhatsAppModalProps) {
  const requiredUnitType: WorkerUnitType = useMemo(() => {
    if (!booking) return 'moto';
    return booking.requiredUnitType ?? resolveRequiredUnitType(booking.packageId, booking.addons);
  }, [booking]);

  const [selectedSectorId, setSelectedSectorId] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [messageText, setMessageText] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedSector = useMemo(
    () => sectors.find((s) => s.id === selectedSectorId) ?? null,
    [sectors, selectedSectorId],
  );

  // Rank workers: matching sector + matching unit + active first
  const sortedWorkers = useMemo(() => {
    return [...workers].sort((a, b) => {
      const score = (w: FieldWorker) => {
        let s = 0;
        if (w.active) s += 100;
        if (w.unitType === requiredUnitType) s += 50;
        if (selectedSectorId && w.sectorId === selectedSectorId) s += 25;
        return s;
      };
      return score(b) - score(a);
    });
  }, [workers, requiredUnitType, selectedSectorId]);

  useEffect(() => {
    if (!booking) return;
    setError('');
    setSavedNotice(false);
    setCopied(false);

    const initialSectorId = booking.sectorId && sectors.some((s) => s.id === booking.sectorId)
      ? booking.sectorId
      : sectors[0]?.id ?? '';
    setSelectedSectorId(initialSectorId);

    const existingWorker = booking.assignedWorkerId
      ? workers.find((w) => w.id === booking.assignedWorkerId)
      : undefined;

    if (existingWorker) {
      setSelectedWorkerId(existingWorker.id);
      setManualName(existingWorker.name);
      setManualPhone(existingWorker.phone);
    } else {
      const bestMatch = workers.find(
        (w) => w.active && w.unitType === requiredUnitType && w.sectorId === initialSectorId,
      ) ?? workers.find((w) => w.active && w.unitType === requiredUnitType);
      setSelectedWorkerId(bestMatch?.id ?? '');
      setManualName(bestMatch?.name ?? booking.assignedWorkerName ?? '');
      setManualPhone(bestMatch?.phone ?? booking.assignedWorkerPhone ?? '');
    }
  }, [booking, sectors, workers, requiredUnitType]);

  useEffect(() => {
    if (!booking) return;
    const enrichedBooking: Booking = {
      ...booking,
      sectorId: selectedSector?.id ?? booking.sectorId,
      sectorName: selectedSector?.name ?? booking.sectorName,
    };
    setMessageText(buildWhatsAppDispatchMessage(enrichedBooking, customer, manualName, requiredUnitType));
  }, [booking, customer, manualName, requiredUnitType, selectedSector]);

  if (!booking) return null;

  const pkg = getPackageOption(booking.packageId);
  const unitMeta = UNIT_TYPE_META[requiredUnitType];
  const mapsUrl = buildGoogleMapsUrl(booking.carLat, booking.carLng);
  const normalizedPhone = normalizeSyrianPhone(manualPhone);
  const waUrl = normalizedPhone ? buildWhatsAppUrl(normalizedPhone, messageText) : '';

  const handleSelectWorker = (workerId: string) => {
    setSelectedWorkerId(workerId);
    const found = workers.find((w) => w.id === workerId);
    if (found) {
      setManualName(found.name);
      setManualPhone(found.phone);
    }
  };

  const handleSaveAssignment = async () => {
    setError('');
    setSavedNotice(false);
    if (!manualName.trim()) {
      setError('اختر عاملاً من القائمة أو أدخل اسم العامل يدوياً.');
      return;
    }
    if (manualPhone.trim() && !normalizedPhone) {
      setError('يرجى إدخال رقم واتساب سوري صحيح (مثال: 0933123456).');
      return;
    }
    setSaving(true);
    try {
      const selectedWorker = workers.find((w) => w.id === selectedWorkerId);
      await onDispatch(booking, {
        sectorId: selectedSector?.id ?? '',
        sectorName: selectedSector?.name ?? '',
        workerId: selectedWorkerId,
        workerUid: selectedWorker?.authUid ?? '',
        workerName: manualName.trim(),
        workerPhone: normalizedPhone ?? '',
        unitType: requiredUnitType,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التوجيه.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('تعذر النسخ التلقائي. يمكنك تحديد النص ونسخه يدوياً.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-[#0F172A]/45 backdrop-blur-xs p-0 lg:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full lg:max-w-2xl clay-card bg-[#F7FAFD] rounded-t-[28px] lg:rounded-[28px] p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2130]">
              توجيه الحجز عبر واتساب · <span dir="ltr" className="font-mono">{booking.confirmationCode}</span>
            </h2>
            <p className="text-xs text-[#4B6175] mt-0.5">
              {pkg.name} · {booking.carSnapshot.makeModel} ({booking.carSnapshot.plateNumber})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl clay-btn-soft inline-flex items-center justify-center text-[#4B6175] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unit & Location Summary */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold ${unitMeta.badgeClass}`}>
            {requiredUnitType === 'van' ? <Truck className="w-3.5 h-3.5" /> : <Bike className="w-3.5 h-3.5" />}
            <span>مطلوب: {unitMeta.label}</span>
          </span>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF4F9] text-[#0D5C75] font-semibold hover:bg-[#DFF0F5]"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>فتح موقع السيارة</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {/* Sector & Worker Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block">
            <span className="block text-xs font-semibold text-[#0F2130] mb-1">القطاع</span>
            <select
              value={selectedSectorId}
              onChange={(e) => setSelectedSectorId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
            >
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (🚐{s.vanCount} / 🏍{s.motoCount})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#0F2130] mb-1">
              اختيار عامل مسجل (الأولوية للمطابقين)
            </span>
            <select
              value={selectedWorkerId}
              onChange={(e) => handleSelectWorker(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
            >
              <option value="">— إدخال رقم واتساب يدوياً —</option>
              {sortedWorkers.map((w) => {
                const matchSector = w.sectorId === selectedSectorId;
                const matchUnit = w.unitType === requiredUnitType;
                return (
                  <option key={w.id} value={w.id}>
                    {w.name} — {UNIT_TYPE_META[w.unitType].shortLabel}
                    {matchSector ? ' · نفس القطاع' : ''}
                    {!matchUnit ? ' · (وحدة مختلفة)' : ''}
                    {!w.active ? ' · غير متاح' : ''}
                  </option>
                );
              })}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم العامل / المشرف</span>
            <input
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="رامي الحسن"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#0F2130] mb-1">رقم واتساب العامل (سوريا)</span>
            <input
              type="tel"
              dir="ltr"
              inputMode="tel"
              value={manualPhone}
              onChange={(e) => setManualPhone(e.target.value)}
              placeholder="09XX XXX XXX"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono text-start text-[#0F2130]"
            />
          </label>
        </div>

        {/* Message Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0F2130]">نص رسالة الواتساب</span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D5C75] hover:underline cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ الرسالة'}</span>
            </button>
          </div>
          <textarea
            rows={8}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full p-3.5 rounded-xl border border-[#DCE6F0] bg-white text-xs leading-relaxed text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3.5 py-2.5">{error}</p>
        )}
        {savedNotice && (
          <p className="text-xs font-medium text-[#15803D] bg-[#DCFCE7] rounded-xl px-3.5 py-2.5">
            تم حفظ التعيين في قاعدة البيانات وإشعار العميل{manualPhone ? ` (${formatSyrianPhone(manualPhone)})` : ''}.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl clay-btn-soft text-xs font-semibold text-[#4B6175] cursor-pointer"
          >
            إغلاق
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAssignment()}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#DFF0F5] hover:bg-[#CDE5ED] text-[#0D5C75] text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التعيين فقط'}</span>
          </button>
          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void handleSaveAssignment();
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>حفظ وإرسال عبر واتساب</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#E2E8F0] text-[#64748B] text-xs font-semibold cursor-not-allowed">
              <MessageCircle className="w-4 h-4" />
              <span>أدخل رقم واتساب صحيح للإرسال</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
