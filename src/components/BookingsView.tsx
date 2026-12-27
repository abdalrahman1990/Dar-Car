import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Pencil, Star, X } from 'lucide-react';
import { ClayIcon } from './ClayIcon.tsx';
import { WashReviewModal } from './WashReviewModal.tsx';
import {
  buildUpcomingDates,
  formatDateReadable,
  formatUsd,
  getSizeOption,
  getTypeOption,
  TIME_SLOTS,
} from '../lib/catalog.ts';
import type { Booking, BookingStatus, WashReview, WashReviewInput } from '../types/models.ts';

interface BookingsViewProps {
  user: User | null;
  bookings: Booking[];
  loading: boolean;
  onSignIn: () => void;
  onGoToBook: () => void;
  onReschedule: (
    bookingId: string,
    date: string,
    timeSlot: string,
    locationAddress: string,
    notes: string,
  ) => Promise<void>;
  onCancel: (bookingId: string) => Promise<void>;
  onComplete: (bookingId: string) => Promise<void>;
  reviews: WashReview[];
  onSaveReview: (input: WashReviewInput, isExisting: boolean) => Promise<void>;
  onDeleteReview: (bookingId: string) => Promise<void>;
}

type FilterKey = 'upcoming' | 'completed' | 'cancelled';

function statusLabel(status: BookingStatus): string {
  switch (status) {
    case 'confirmed':
      return 'مؤكد';
    case 'in_progress':
      return 'في المسار';
    case 'completed':
      return 'مكتمل';
    case 'cancelled':
      return 'ملغي';
  }
}

export function BookingsView({
  user,
  bookings,
  loading,
  onSignIn,
  onGoToBook,
  onReschedule,
  onCancel,
  onComplete,
  reviews,
  onSaveReview,
  onDeleteReview,
}: BookingsViewProps) {
  const [filter, setFilter] = useState<FilterKey>('upcoming');
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [nextDate, setNextDate] = useState('');
  const [nextTime, setNextTime] = useState('');
  const [nextAddress, setNextAddress] = useState('');
  const [nextNotes, setNextNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [savingReview, setSavingReview] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const reviewsByBookingId = useMemo(() => {
    const map = new Map<string, WashReview>();
    for (const r of reviews) {
      map.set(r.bookingId, r);
    }
    return map;
  }, [reviews]);

  const upcomingDates = useMemo(() => buildUpcomingDates(10), []);

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (filter === 'upcoming') return b.status === 'confirmed' || b.status === 'in_progress';
      if (filter === 'completed') return b.status === 'completed';
      return b.status === 'cancelled';
    });
  }, [bookings, filter]);

  const openReschedule = (b: Booking) => {
    setRescheduleTarget(b);
    setNextDate(b.date);
    setNextTime(b.timeSlot);
    setNextAddress(b.locationAddress);
    setNextNotes(b.notes);
  };

  const handleSaveReschedule = async () => {
    if (!rescheduleTarget) return;
    setSaving(true);
    try {
      await onReschedule(rescheduleTarget.id, nextDate, nextTime, nextAddress, nextNotes);
      setRescheduleTarget(null);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-4 lg:px-6 py-16 text-center">
        <div className="clay-card rounded-[30px] p-8">
          <div className="flex justify-center mb-4">
            <ClayIcon name="calendar" size="xl" elevated />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130]">مواعيد الغسيل</h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed">
            سجّل الدخول لعرض الحجوزات القادمة، وإعادة جدولة المواعيد، ومتابعة سجل التلميع.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 min-h-[48px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            تسجيل الدخول عبر Google
          </button>
        </div>
      </section>
    );
  }

  const filterLabels: Record<FilterKey, string> = {
    upcoming: 'القادمة',
    completed: 'المكتملة',
    cancelled: 'الملغاة',
  };

  return (
    <section className="max-w-4xl mx-auto px-4 lg:px-6 pt-6 lg:pt-10 pb-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ClayIcon name="calendar" size="lg" elevated />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2130]">مواعيدي</h1>
            <p className="text-sm text-[#4B6175] mt-0.5">أدِر مواعيد غسيل سيارتك القادمة والسابقة.</p>
          </div>
        </div>

        <div className="inline-flex items-center p-1.5 clay-inset rounded-2xl gap-1">
          {(['upcoming', 'completed', 'cancelled'] as FilterKey[]).map((key) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[38px] px-4 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                  active ? 'clay-btn-soft text-[#0D5C75]' : 'text-[#4B6175]'
                }`}
              >
                {filterLabels[key]}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 rounded-[28px] clay-card animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="clay-card rounded-[30px] p-10 text-center">
          <div className="flex justify-center mb-3">
            <ClayIcon name="calendar" size="xl" elevated />
          </div>
          <h2 className="text-base font-semibold text-[#0F2130]">
            لا توجد مواعيد {filterLabels[filter]}
          </h2>
          <p className="text-sm text-[#4B6175] mt-1">
            {filter === 'upcoming'
              ? 'احجز موعداً في الفرع أو غسيلاً متنقلاً متى ما احتاجت سيارتك للتألق.'
              : `ستظهر هنا مواعيدك ${filterLabels[filter]}.`}
          </p>
          {filter === 'upcoming' && (
            <button
              type="button"
              onClick={onGoToBook}
              className="mt-5 min-h-[46px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
            >
              احجز غسيلاً الآن
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => {
            const confirmingCancel = confirmCancelId === b.id;
            return (
              <article
                key={b.id}
                className="clay-card rounded-[28px] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#4B6175] tabular-nums">
                      {statusLabel(b.status)} ·{' '}
                      <span dir="ltr" className="font-mono text-[#0F2130]">{b.confirmationCode}</span>
                    </p>
                    <h2 className="text-lg font-semibold text-[#0F2130] mt-1">{b.packageName}</h2>
                    <p className="text-sm text-[#4B6175] mt-0.5 tabular-nums">
                      {formatDateReadable(b.date)} · {b.timeSlot} · {b.durationMinutes} دقيقة
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-lg font-bold text-[#0F2130] tabular-nums">
                      {b.paymentMethod === 'wash_card' && b.totalPrice === 0
                        ? '1 رصيد'
                        : formatUsd(b.totalPrice)}
                    </p>
                    <p className="text-xs text-[#4B6175]">
                      {b.paymentMethod === 'wash_card' ? 'بطاقة الغسيل' : 'الدفع عند الوصول'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#4B6175] pt-3 border-t border-[#DCE6F0]">
                  <span className="inline-flex items-center gap-2 text-[#0F2130] font-medium">
                    <span
                      className="w-3 h-3 rounded-full border border-[#CBD5E1]"
                      style={{ backgroundColor: b.carSnapshot.colorHex }}
                      aria-hidden="true"
                    />
                    {b.carSnapshot.makeModel}
                  </span>
                  <span>
                    {getTypeOption(b.carSnapshot.vehicleType).label} ·{' '}
                    {getSizeOption(b.carSnapshot.size).label} · {b.carSnapshot.color}
                  </span>
                  <span dir="ltr" className="font-mono text-[#0F2130]">{b.carSnapshot.plateNumber}</span>
                </div>

                <p className="text-xs text-[#4B6175]">
                  {b.locationType === 'studio' ? 'داخل الفرع' : 'غسيل متنقل'} · {b.locationAddress}
                </p>

                {b.notes && <p className="text-xs text-[#4B6175]">ملاحظة: {b.notes}</p>}

                {(b.status === 'confirmed' || b.status === 'in_progress') && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => openReschedule(b)}
                        className="min-h-[42px] px-4 rounded-xl clay-btn-soft text-xs font-medium text-[#0F2130] cursor-pointer"
                      >
                        إعادة الجدولة
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await onComplete(b.id);
                        setFilter('completed');
                        setReviewTarget({ ...b, status: 'completed' });
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#DFF0F5] text-xs font-medium text-[#0D5C75] hover:bg-[#CDE5ED] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تم الإنجاز</span>
                    </button>
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(confirmingCancel ? null : b.id)}
                        className="min-h-[42px] px-4 rounded-xl text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                )}

                {b.status === 'completed' && (() => {
                  const review = reviewsByBookingId.get(b.id);
                  if (!review) {
                    return (
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE6F0]">
                        <span className="text-xs text-[#4B6175]">
                          كيف كانت تجربتك؟ شاركنا تقييمك وصور سيارتك بعد الغسيل.
                        </span>
                        <button
                          type="button"
                          onClick={() => setReviewTarget(b)}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                          <span>تقييم الغسيل</span>
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div className="pt-3 border-t border-[#DCE6F0] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center gap-0.5" aria-label={`${review.rating} من 5 نجوم`}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-4 h-4 ${
                                  star <= review.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-[#C6D5E3] fill-transparent'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-[#0F2130] tabular-nums">
                            {review.rating}/5
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReviewTarget(b)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0D5C75] hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>تعديل التقييم</span>
                        </button>
                      </div>

                      {review.highlights && review.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {review.highlights.map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-1 rounded-lg bg-[#DFF0F5] text-[#0D5C75] text-[11px] font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {review.comment && (
                        <p className="text-xs text-[#334A5E] leading-relaxed">{review.comment}</p>
                      )}

                      {review.photos && review.photos.length > 0 && (
                        <div className="flex items-center gap-2 pt-0.5">
                          {review.photos.map((photo, idx) => (
                            <button
                              key={`${review.id}-photo-${idx}`}
                              type="button"
                              onClick={() => setLightboxPhoto(photo)}
                              className="w-16 h-16 rounded-xl overflow-hidden border border-white/80 clay-card-sm shrink-0 cursor-pointer hover:scale-105 transition-transform"
                              aria-label={`عرض صورة التقييم ${idx + 1}`}
                            >
                              <img
                                src={photo}
                                alt={`صورة الغسيل ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {confirmingCancel && (
                  <div className="p-3.5 rounded-xl bg-[#FEF2F2] flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#991B1B]">
                      هل تريد إلغاء هذا الموعد؟
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="min-h-[36px] px-3 text-xs font-medium text-[#4B6175] cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onCancel(b.id);
                          setConfirmCancelId(null);
                        }}
                        className="min-h-[36px] px-3.5 rounded-lg bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                      >
                        تأكيد الإلغاء
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Reschedule Sheet */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-[#0F172A]/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full lg:max-w-lg clay-card rounded-t-[30px] lg:rounded-[30px] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#0F2130]">إعادة جدولة الموعد</h2>
              <button
                type="button"
                aria-label="إغلاق نافذة إعادة الجدولة"
                onClick={() => setRescheduleTarget(null)}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-2xl clay-btn-soft text-[#4B6175] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <p className="text-sm font-medium text-[#0F2130] mb-2">التاريخ الجديد</p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {upcomingDates.map((d) => {
                  const active = nextDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setNextDate(d.iso)}
                      className={`min-w-[68px] min-h-[62px] rounded-2xl flex flex-col items-center justify-center shrink-0 cursor-pointer ${
                        active ? 'clay-btn-primary text-white' : 'clay-card-sm text-[#0F2130]'
                      }`}
                    >
                      <span className="text-[11px]">{d.dayShort}</span>
                      <span className="text-base font-bold tabular-nums">{d.dayNum}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-[#0F2130] mb-2">الوقت الجديد</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setNextTime(slot)}
                    className={`min-h-[42px] px-2.5 rounded-xl text-xs font-medium tabular-nums cursor-pointer ${
                      nextTime === slot ? 'clay-card-active text-[#0D5C75]' : 'clay-btn-soft text-[#0F2130]'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">الموقع</span>
              <input
                type="text"
                value={nextAddress}
                onChange={(e) => setNextAddress(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm focus:outline-none focus:border-[#0D5C75]"
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">ملاحظات</span>
              <input
                type="text"
                value={nextNotes}
                onChange={(e) => setNextNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm focus:outline-none focus:border-[#0D5C75]"
              />
            </label>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="min-h-[48px] px-5 rounded-2xl clay-btn-soft text-sm font-medium text-[#4B6175] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveReschedule}
                className="flex-1 min-h-[48px] rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ الموعد الجديد'}
              </button>
            </div>
          </div>
        </div>
      )}

      <WashReviewModal
        open={Boolean(reviewTarget)}
        booking={reviewTarget}
        existingReview={reviewTarget ? reviewsByBookingId.get(reviewTarget.id) ?? null : null}
        saving={savingReview}
        onClose={() => setReviewTarget(null)}
        onSubmit={async (input, isExisting) => {
          setSavingReview(true);
          try {
            await onSaveReview(input, isExisting);
          } finally {
            setSavingReview(false);
          }
        }}
        onDelete={async (bookingId) => {
          await onDeleteReview(bookingId);
        }}
      />

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="إغلاق الصورة"
              onClick={() => setLightboxPhoto(null)}
              className="absolute -top-12 end-0 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto}
              alt="صورة تقييم العميل"
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain rounded-2xl bg-[#0B1520]"
            />
          </div>
        </div>
      )}
    </section>
  );
}
