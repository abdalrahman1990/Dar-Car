import { useMemo } from 'react';
import { Calendar, Check, Clock, Sun, Sunrise, Sunset } from 'lucide-react';
import { formatDateReadable } from '../lib/catalog.ts';
import { groupSlotsByPeriod, type TimePeriodKey } from '../lib/bookingThemes.ts';
import { getAvailableSlotsForDate } from '../services/washService.ts';
import type { AvailabilitySettings } from '../types/models.ts';

export interface UpcomingDateOption {
  iso: string;
  dayShort: string;
  dayNum: string;
  monthShort: string;
  label: string;
}

interface DateTimePickerProps {
  dates: UpcomingDateOption[];
  availability: AvailabilitySettings;
  selectedDate: string;
  selectedTime: string;
  onSelectDate: (isoDate: string) => void;
  onSelectTime: (slot: string) => void;
  dateHeading?: string;
  timeHeading?: string;
  emptyMessage?: string;
  durationMinutes?: number;
  compact?: boolean;
}

function PeriodIcon({ period }: { period: TimePeriodKey }) {
  if (period === 'morning') return <Sunrise className="w-4 h-4 shrink-0" aria-hidden="true" />;
  if (period === 'afternoon') return <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />;
  return <Sunset className="w-4 h-4 shrink-0" aria-hidden="true" />;
}

export function DateTimePicker({
  dates,
  availability,
  selectedDate,
  selectedTime,
  onSelectDate,
  onSelectTime,
  dateHeading = 'اختر التاريخ',
  timeHeading = 'اختر الوقت',
  emptyMessage = 'لا توجد أوقات متاحة في هذا اليوم. يرجى اختيار يوم آخر من القائمة أعلاه.',
  durationMinutes,
  compact = false,
}: DateTimePickerProps) {
  const availableSlots = useMemo(
    () => (selectedDate ? getAvailableSlotsForDate(availability, selectedDate) : []),
    [availability, selectedDate],
  );

  const groupedSlots = useMemo(
    () => groupSlotsByPeriod(availableSlots),
    [availableSlots],
  );

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Date Scroller */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <p className="text-sm font-semibold text-[#0F2130]">{dateHeading}</p>
          {selectedDate && (
            <span className="text-xs text-[#4B6175] tabular-nums">
              {formatDateReadable(selectedDate)}
            </span>
          )}
        </div>
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1.5 pt-0.5 px-1 -mx-1 snap-x snap-mandatory date-scroller-mask">
          {dates.map((d) => {
            const active = selectedDate === d.iso;
            const slotCount = getAvailableSlotsForDate(availability, d.iso).length;
            const dayClosed = slotCount === 0;
            return (
              <button
                key={d.iso}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectDate(d.iso)}
                className={`relative snap-start ${
                  compact ? 'min-w-[70px] min-h-[70px]' : 'min-w-[80px] min-h-[82px]'
                } px-2.5 py-2.5 rounded-2xl flex flex-col items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pkg-accent)] focus-visible:ring-offset-2 ${
                  active
                    ? 'theme-btn-primary animate-slot-select'
                    : dayClosed
                      ? 'bg-[#EEF2F6] border border-[#DCE6F0] text-[#94A3B8] hover:border-[#CBD5E1] transition-colors'
                      : 'theme-date-idle'
                }`}
              >
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    active ? 'text-white/90' : dayClosed ? 'text-[#94A3B8]' : 'text-[#4B6175]'
                  }`}
                >
                  {d.dayShort}
                </span>
                <span
                  className={`${
                    compact ? 'text-lg' : 'text-xl'
                  } font-bold tabular-nums leading-tight mt-0.5`}
                >
                  {d.dayNum}
                </span>
                <span
                  className={`text-[10px] font-medium mt-0.5 whitespace-nowrap ${
                    active
                      ? 'text-white/85'
                      : dayClosed
                        ? 'text-[#B91C1C]'
                        : 'text-[#64748B]'
                  }`}
                >
                  {dayClosed ? 'مغلق' : d.monthShort}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Time Slots Grouped by Period */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <p className="text-sm font-semibold text-[#0F2130]">{timeHeading}</p>
          {availableSlots.length > 0 && (
            <span className="text-xs text-[#4B6175] tabular-nums">
              {availableSlots.length} أوقات متاحة
            </span>
          )}
        </div>

        {availableSlots.length === 0 ? (
          <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-xs font-medium text-[#991B1B] animate-booking-in">
            {emptyMessage}
          </div>
        ) : (
          <div key={selectedDate} className="space-y-4 animate-booking-in">
            {groupedSlots.map((group) => (
              <div key={group.key} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2130]">
                    <span className="theme-accent-text">
                      <PeriodIcon period={group.key} />
                    </span>
                    <span>{group.label}</span>
                  </div>
                  {!compact && (
                    <span className="text-[11px] text-[#64748B] truncate">{group.hint}</span>
                  )}
                </div>
                <div
                  className={`grid gap-2 ${
                    compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {group.slots.map((slot) => {
                    const active = selectedTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectTime(slot)}
                        className={`min-h-[46px] px-3 rounded-xl text-xs font-semibold tabular-nums flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pkg-accent)] focus-visible:ring-offset-1 ${
                          active
                            ? 'theme-btn-primary animate-slot-select'
                            : 'theme-slot-idle'
                        }`}
                      >
                        {active && (
                          <Check
                            className="w-3.5 h-3.5 shrink-0 animate-check-pop"
                            strokeWidth={2.75}
                            aria-hidden="true"
                          />
                        )}
                        <span>{slot}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Selected Appointment Summary Line */}
      {availableSlots.length > 0 && selectedTime && (
        <div
          key={`${selectedDate}-${selectedTime}`}
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 rounded-2xl border border-[#DCE6F0]/80 animate-booking-in"
          style={{ backgroundColor: 'var(--pkg-tint)' }}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold theme-accent-text">
            <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{formatDateReadable(selectedDate)}</span>
          </span>
          <span className="text-[#94A3B8] text-xs" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2130] tabular-nums">
            <Clock className="w-3.5 h-3.5 shrink-0 theme-accent-text" aria-hidden="true" />
            <span>{selectedTime}</span>
          </span>
          {typeof durationMinutes === 'number' && durationMinutes > 0 && (
            <>
              <span className="text-[#94A3B8] text-xs" aria-hidden="true">·</span>
              <span className="text-xs text-[#4B6175] tabular-nums">
                المدة التقديرية {durationMinutes} دقيقة
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
