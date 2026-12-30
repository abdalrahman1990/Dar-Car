import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarOff, Check, Clock, Plus, RotateCcw, Save, X } from 'lucide-react';
import { buildUpcomingDates, formatDateReadable } from '../lib/catalog.ts';
import type { AvailabilitySettings } from '../types/models.ts';

interface AdminSchedulePanelProps {
  availability: AvailabilitySettings;
  onSave: (next: AvailabilitySettings) => Promise<void>;
}

export function AdminSchedulePanel({ availability, onSave }: AdminSchedulePanelProps) {
  const upcomingDates = useMemo(() => buildUpcomingDates(14), []);
  const [draft, setDraft] = useState<AvailabilitySettings>(availability);
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDates[0].iso);
  const [customSlot, setCustomSlot] = useState('');
  const [slotError, setSlotError] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(availability);
    setDirty(false);
  }, [availability]);

  const updateDraft = (updater: (prev: AvailabilitySettings) => AvailabilitySettings) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setFeedback('');
  };

  const toggleDefaultSlot = (slot: string) => {
    updateDraft((prev) => {
      const exists = prev.defaultSlots.includes(slot);
      const nextDefault = exists
        ? prev.defaultSlots.filter((s) => s !== slot)
        : prev.allSlots.filter((s) => s === slot || prev.defaultSlots.includes(s));
      return { ...prev, defaultSlots: nextDefault };
    });
  };

  const handleAddCustomSlot = (e: FormEvent) => {
    e.preventDefault();
    setSlotError('');
    const clean = customSlot.trim().slice(0, 20);
    if (clean.length < 2) {
      setSlotError('أدخل وقتاً صحيحاً مثل 06:30 م');
      return;
    }
    if (draft.allSlots.includes(clean)) {
      setSlotError('هذا الوقت موجود بالفعل في القائمة.');
      return;
    }
    updateDraft((prev) => ({
      ...prev,
      allSlots: [...prev.allSlots, clean],
      defaultSlots: [...prev.defaultSlots, clean],
    }));
    setCustomSlot('');
  };

  const handleRemoveSlot = (slot: string) => {
    if (draft.allSlots.length <= 1) return;
    updateDraft((prev) => {
      const nextAll = prev.allSlots.filter((s) => s !== slot);
      const nextDefault = prev.defaultSlots.filter((s) => s !== slot);
      const nextOverrides: Record<string, string[]> = {};
      for (const [iso, slots] of Object.entries(prev.dateOverrides)) {
        nextOverrides[iso] = slots.filter((s) => s !== slot);
      }
      return {
        allSlots: nextAll,
        defaultSlots: nextDefault,
        dateOverrides: nextOverrides,
      };
    });
  };

  const hasDateOverride = Object.prototype.hasOwnProperty.call(draft.dateOverrides, selectedDate);
  const selectedDateSlots = hasDateOverride
    ? draft.dateOverrides[selectedDate]
    : draft.defaultSlots;

  const toggleDateSlot = (slot: string) => {
    updateDraft((prev) => {
      const current = Object.prototype.hasOwnProperty.call(prev.dateOverrides, selectedDate)
        ? prev.dateOverrides[selectedDate]
        : prev.defaultSlots;
      const exists = current.includes(slot);
      const nextSlots = exists
        ? current.filter((s) => s !== slot)
        : prev.allSlots.filter((s) => s === slot || current.includes(s));
      return {
        ...prev,
        dateOverrides: {
          ...prev.dateOverrides,
          [selectedDate]: nextSlots,
        },
      };
    });
  };

  const closeSelectedDate = () => {
    updateDraft((prev) => ({
      ...prev,
      dateOverrides: {
        ...prev.dateOverrides,
        [selectedDate]: [],
      },
    }));
  };

  const enableAllForSelectedDate = () => {
    updateDraft((prev) => ({
      ...prev,
      dateOverrides: {
        ...prev.dateOverrides,
        [selectedDate]: [...prev.allSlots],
      },
    }));
  };

  const resetDateOverride = (isoDate: string) => {
    updateDraft((prev) => {
      const nextOverrides = { ...prev.dateOverrides };
      delete nextOverrides[isoDate];
      return {
        ...prev,
        dateOverrides: nextOverrides,
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback('');
    try {
      await onSave(draft);
      setDirty(false);
      setFeedback('تم حفظ جدول الأوقات المتاحة وسيظهر فوراً للعملاء عند الحجز.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر حفظ الأوقات المتاحة.');
    } finally {
      setSaving(false);
    }
  };

  const overrideEntries = useMemo(() => {
    return Object.entries(draft.dateOverrides).sort(([a], [b]) => a.localeCompare(b));
  }, [draft.dateOverrides]);

  return (
    <div className="space-y-6">
      {/* Default Daily Schedule */}
      <section className="clay-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F2130] inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0D5C75]" />
              <span>الجدول اليومي الافتراضي</span>
            </h2>
            <p className="text-xs text-[#4B6175] mt-1">
              الأوقات المفعّلة هنا تظهر تلقائياً للعملاء في جميع الأيام التي لا يوجد لها تخصيص خاص.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateDraft((prev) => ({ ...prev, defaultSlots: [...prev.allSlots] }))}
              className="min-h-[36px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#0D5C75] cursor-pointer"
            >
              تحديد الكل
            </button>
            <button
              type="button"
              onClick={() => updateDraft((prev) => ({ ...prev, defaultSlots: [] }))}
              className="min-h-[36px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#4B6175] cursor-pointer"
            >
              إلغاء الكل
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {draft.allSlots.map((slot) => {
            const active = draft.defaultSlots.includes(slot);
            return (
              <div
                key={slot}
                className={`relative flex items-center rounded-xl transition-all ${
                  active
                    ? 'bg-[#DFF0F5] border border-[#0D5C75]/45 text-[#0D5C75]'
                    : 'bg-[#F1F5F9] border border-[#DCE6F0] text-[#64748B]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleDefaultSlot(slot)}
                  className="flex-1 min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer"
                >
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span className={active ? '' : 'line-through'}>{slot}</span>
                </button>
                {draft.allSlots.length > 1 && (
                  <button
                    type="button"
                    aria-label={`حذف الوقت ${slot}`}
                    onClick={() => handleRemoveSlot(slot)}
                    className="w-7 h-7 me-1 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-white/70 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-[#4B6175] tabular-nums">
          الأوقات المفعّلة حالياً: <strong className="text-[#0F2130]">{draft.defaultSlots.length}</strong> من أصل {draft.allSlots.length}
        </p>

        <form onSubmit={handleAddCustomSlot} className="pt-4 border-t border-[#DCE6F0] flex flex-col sm:flex-row gap-2.5 sm:items-end">
          <label className="flex-1 block space-y-1">
            <span className="text-xs font-medium text-[#0F2130]">إضافة وقت جديد</span>
            <input
              type="text"
              maxLength={20}
              value={customSlot}
              onChange={(e) => {
                setCustomSlot(e.target.value);
                setSlotError('');
              }}
              placeholder="مثال: 06:30 م أو 07:00 ص"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
            />
          </label>
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl clay-btn-soft text-xs font-semibold text-[#0D5C75] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة الوقت</span>
          </button>
        </form>
        {slotError && <p className="text-xs text-[#B91C1C]">{slotError}</p>}
      </section>

      {/* Date-Specific Overrides */}
      <section className="clay-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#0F2130]">تخصيص يوم محدد</h2>
          <p className="text-xs text-[#4B6175] mt-1">
            اختر يوماً لتعديل أوقاته بشكل خاص أو إغلاقه بالكامل دون التأثير على بقية الأيام.
          </p>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {upcomingDates.map((d) => {
            const active = selectedDate === d.iso;
            const overridden = Object.prototype.hasOwnProperty.call(draft.dateOverrides, d.iso);
            const closed = overridden && draft.dateOverrides[d.iso].length === 0;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`relative min-w-[78px] min-h-[72px] px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'clay-btn-primary text-white'
                    : closed
                      ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                      : 'clay-card-sm text-[#0F2130]'
                }`}
              >
                {overridden && !active && (
                  <span
                    className={`absolute top-1.5 end-1.5 w-2 h-2 rounded-full ${
                      closed ? 'bg-[#DC2626]' : 'bg-[#D97706]'
                    }`}
                  />
                )}
                <span className={`text-[11px] font-medium ${active ? 'text-white/85' : ''}`}>
                  {d.dayShort}
                </span>
                <span className="text-lg font-bold tabular-nums leading-tight mt-0.5">{d.dayNum}</span>
                <span className={`text-[10px] mt-0.5 ${active ? 'text-white/80' : 'text-[#64748B]'}`}>
                  {closed ? 'مغلق' : overridden ? `${draft.dateOverrides[d.iso].length} وقت` : 'افتراضي'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE6F0]">
          <div className="text-sm font-semibold text-[#0F2130]">
            {formatDateReadable(selectedDate)}{' '}
            <span
              className={`ms-1.5 inline-block px-2 py-0.5 rounded-md text-[11px] font-medium ${
                hasDateOverride
                  ? selectedDateSlots.length === 0
                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#DFF0F5] text-[#0D5C75]'
              }`}
            >
              {hasDateOverride
                ? selectedDateSlots.length === 0
                  ? 'مغلق بالكامل'
                  : 'مخصص'
                : 'يستخدم الجدول الافتراضي'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={enableAllForSelectedDate}
              className="min-h-[36px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#0D5C75] cursor-pointer"
            >
              فتح الكل
            </button>
            <button
              type="button"
              onClick={closeSelectedDate}
              className="min-h-[36px] px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarOff className="w-3.5 h-3.5" />
              <span>إغلاق اليوم</span>
            </button>
            {hasDateOverride && (
              <button
                type="button"
                onClick={() => resetDateOverride(selectedDate)}
                className="min-h-[36px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#4B6175] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>الافتراضي</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {draft.allSlots.map((slot) => {
            const active = selectedDateSlots.includes(slot);
            return (
              <button
                key={`${selectedDate}-${slot}`}
                type="button"
                onClick={() => toggleDateSlot(slot)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold tabular-nums inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0D5C75] text-white'
                    : 'bg-[#F1F5F9] border border-[#DCE6F0] text-[#64748B] line-through'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>{slot}</span>
              </button>
            );
          })}
        </div>

        {overrideEntries.length > 0 && (
          <div className="pt-4 border-t border-[#DCE6F0] space-y-2">
            <p className="text-xs font-semibold text-[#4B6175]">الأيام المخصّصة حالياً</p>
            <div className="flex flex-wrap gap-2">
              {overrideEntries.map(([iso, slots]) => (
                <div
                  key={iso}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#DCE6F0] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className="font-medium text-[#0F2130] hover:text-[#0D5C75] cursor-pointer"
                  >
                    {formatDateReadable(iso)} ·{' '}
                    <span className={slots.length === 0 ? 'text-[#B91C1C]' : 'text-[#0D5C75]'}>
                      {slots.length === 0 ? 'مغلق' : `${slots.length} أوقات`}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`إلغاء تخصيص ${iso}`}
                    onClick={() => resetDateOverride(iso)}
                    className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Save Action */}
      <div className="clay-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-[#4B6175]">
          {feedback ? (
            <span className="font-medium text-[#0D5C75]">{feedback}</span>
          ) : dirty ? (
            <span className="font-medium text-[#B45309]">لديك تعديلات غير محفوظة.</span>
          ) : (
            <span>جميع تغييرات الأوقات محفوظة ومفعّلة للعملاء.</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="min-h-[46px] px-6 rounded-xl bg-[#0D5C75] hover:bg-[#094659] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ الأوقات المتاحة'}</span>
        </button>
      </div>
    </div>
  );
}
