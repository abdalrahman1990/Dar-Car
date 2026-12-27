import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Camera, Loader2, Star, Trash2, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, REVIEW_HIGHLIGHTS } from '../lib/catalog.ts';
import { compressReviewPhoto } from '../lib/imageCompress.ts';
import type { Booking, WashReview, WashReviewInput } from '../types/models.ts';

interface WashReviewModalProps {
  open: boolean;
  booking: Booking | null;
  existingReview?: WashReview | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (input: WashReviewInput, isExisting: boolean) => Promise<void>;
  onDelete?: (bookingId: string) => Promise<void>;
}

const RATING_LABELS: Record<number, string> = {
  1: 'بحاجة لتحسين',
  2: 'مقبول',
  3: 'جيد',
  4: 'ممتاز',
  5: 'استثنائي!',
};

export function WashReviewModal({
  open,
  booking,
  existingReview = null,
  saving = false,
  onClose,
  onSubmit,
  onDelete,
}: WashReviewModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [comment, setComment] = useState<string>('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [compressing, setCompressing] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existingReview) {
      setRating(existingReview.rating);
      setHighlights(existingReview.highlights || []);
      setComment(existingReview.comment || '');
      setPhotos(existingReview.photos || []);
    } else {
      setRating(5);
      setHighlights([]);
      setComment('');
      setPhotos([]);
    }
    setHoveredRating(0);
    setError('');
    setPreviewPhoto(null);
    setDragActive(false);
  }, [open, booking?.id, existingReview]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewPhoto) {
          setPreviewPhoto(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, previewPhoto]);

  if (!open || !booking) return null;

  const activeStars = hoveredRating || rating;
  const maxPhotos = BLUEPRINT_LIMITS.reviewMaxPhotos;
  const remainingSlots = Math.max(0, maxPhotos - photos.length);

  const toggleHighlight = (tag: string) => {
    setHighlights((prev) =>
      prev.includes(tag)
        ? prev.filter((item) => item !== tag)
        : prev.length < BLUEPRINT_LIMITS.reviewMaxHighlights
          ? [...prev, tag]
          : prev,
    );
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    if (remainingSlots <= 0) {
      setError(`يمكنك إرفاق ${maxPhotos} صور كحد أقصى لكل تقييم.`);
      return;
    }

    setError('');
    setCompressing(true);
    try {
      const selected = files.slice(0, remainingSlots);
      const compressedList: string[] = [];
      for (const file of selected) {
        const dataUrl = await compressReviewPhoto(file);
        compressedList.push(dataUrl);
      }
      setPhotos((prev) => [...prev, ...compressedList].slice(0, maxPhotos));
      if (files.length > remainingSlots) {
        setError(`تمت إضافة أول ${remainingSlots} ${remainingSlots === 1 ? 'صورة' : 'صور'} فقط (الحد الأقصى ${maxPhotos}).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
    setError('');
  };

  const handleSave = async () => {
    if (rating < 1 || rating > 5) {
      setError('يرجى اختيار عدد النجوم لتقييم الغسيل.');
      return;
    }
    setError('');
    try {
      await onSubmit(
        {
          bookingId: booking.id,
          packageName: booking.packageName,
          carLabel: `${booking.carSnapshot.makeModel} · ${booking.carSnapshot.plateNumber}`,
          rating,
          highlights,
          comment: comment.trim().slice(0, BLUEPRINT_LIMITS.reviewCommentMax),
          photos,
        },
        Boolean(existingReview),
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التقييم حالياً. حاول مرة أخرى.');
    }
  };

  const handleDelete = async () => {
    if (!onDelete || !existingReview) return;
    setError('');
    setDeleting(true);
    try {
      await onDelete(booking.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف التقييم حالياً.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wash-review-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving && !deleting) {
          onClose();
        }
      }}
    >
      <div className="w-full lg:max-w-lg clay-card rounded-t-[30px] lg:rounded-[30px] p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="wash-review-title" className="text-lg font-bold text-[#0F2130]">
              {existingReview ? 'تعديل تقييم الغسيل' : 'قيّم تجربتك بعد الغسيل'}
            </h2>
            <p className="text-xs text-[#4B6175] mt-1 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#0F2130]">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[#CBD5E1] shrink-0"
                  style={{ backgroundColor: booking.carSnapshot.colorHex }}
                  aria-hidden="true"
                />
                {booking.carSnapshot.makeModel}
              </span>
              <span>· {booking.packageName}</span>
              <span dir="ltr" className="font-mono text-[#0D5C75]">
                {booking.confirmationCode}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق نافذة التقييم"
            onClick={onClose}
            disabled={saving || deleting}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl clay-btn-soft text-[#4B6175] shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Star Rating Picker */}
        <div className="clay-inset rounded-2xl px-4 py-5 text-center space-y-2.5">
          <p className="text-xs font-medium text-[#4B6175]">كيف كانت جودة الغسيل واللمعان؟</p>
          <div
            className="flex items-center justify-center gap-2"
            onMouseLeave={() => setHoveredRating(0)}
          >
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = value <= activeStars;
              return (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} من 5 نجوم`}
                  aria-pressed={rating === value}
                  onMouseEnter={() => setHoveredRating(value)}
                  onFocus={() => setHoveredRating(value)}
                  onBlur={() => setHoveredRating(0)}
                  onClick={() => setRating(value)}
                  className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer"
                >
                  <Star
                    className={`w-9 h-9 transition-colors duration-150 ${
                      filled
                        ? 'text-amber-400 fill-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.45)]'
                        : 'text-[#B5C6D6] fill-transparent'
                    }`}
                    strokeWidth={1.8}
                  />
                </button>
              );
            })}
          </div>
          <p className="text-sm font-bold text-[#0F2130] min-h-[20px]">
            {RATING_LABELS[activeStars] || ''}
          </p>
        </div>

        {/* Quick Feedback Tags */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0F2130]">ما الذي أعجبك؟ (اختياري)</p>
          <div className="flex flex-wrap gap-2">
            {REVIEW_HIGHLIGHTS.map((tag) => {
              const active = highlights.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleHighlight(tag)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'clay-card-active text-[#0D5C75] font-semibold'
                      : 'clay-btn-soft text-[#4B6175] hover:text-[#0F2130]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Written Comment */}
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0F2130]">ملاحظاتك ورأيك (اختياري)</span>
            <span className="text-[11px] text-[#4B6175] tabular-nums">
              {comment.length} / {BLUEPRINT_LIMITS.reviewCommentMax}
            </span>
          </div>
          <textarea
            value={comment}
            maxLength={BLUEPRINT_LIMITS.reviewCommentMax}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="شاركنا انطباعك عن النظافة، الرائحة، سرعة الإنجاز، أو أي ملاحظة تساعدنا على التحسين..."
            className="w-full rounded-2xl border border-[#DCE6F0] bg-white px-3.5 py-3 text-sm text-[#0F2130] placeholder:text-[#8BA0B3] focus:outline-none focus:border-[#0D5C75] resize-none"
          />
        </label>

        {/* Photo Review Attachments */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0F2130]">إرفاق صور بعد الغسيل (اختياري)</span>
            <span className="text-[11px] text-[#4B6175] tabular-nums">
              {photos.length} / {maxPhotos} صور
            </span>
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5">
              {photos.map((src, idx) => (
                <div
                  key={`${idx}-${src.slice(-16)}`}
                  className="relative aspect-square rounded-2xl overflow-hidden border border-white/80 clay-card-sm group"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(src)}
                    className="w-full h-full block cursor-pointer"
                    aria-label={`معاينة الصورة ${idx + 1}`}
                  >
                    <img
                      src={src}
                      alt={`صورة التقييم ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    aria-label={`حذف الصورة ${idx + 1}`}
                    className="absolute top-1.5 end-1.5 w-7 h-7 rounded-full bg-[#0F2130]/75 text-white flex items-center justify-center hover:bg-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {remainingSlots > 0 && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed transition-colors p-4 text-center ${
                dragActive
                  ? 'border-[#0D5C75] bg-[#DFF0F5]/60'
                  : 'border-[#CBDAE8] bg-[#F5F9FC]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                multiple
                onChange={handleFileChange}
                className="sr-only"
                id="review-photo-upload"
              />
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center gap-1.5 text-[#0D5C75] cursor-pointer disabled:opacity-60"
              >
                {compressing ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <Camera className="w-6 h-6" />
                )}
                <span className="text-xs font-semibold">
                  {compressing ? 'جاري تجهيز وضغط الصور...' : 'اضغط لإضافة صور أو اسحبها هنا'}
                </span>
                <span className="text-[11px] text-[#4B6175]">
                  JPG أو PNG أو WebP · يتم ضغط الصور تلقائياً لسرعة الحفظ
                </span>
              </button>
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {existingReview && onDelete && (
            <button
              type="button"
              disabled={saving || deleting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 min-h-[46px] px-3.5 rounded-2xl text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>{deleting ? 'جاري الحذف...' : 'حذف'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || deleting}
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-2xl clay-btn-soft text-sm font-medium text-[#4B6175] cursor-pointer disabled:opacity-50"
          >
            لاحقاً
          </button>
          <button
            type="button"
            disabled={saving || compressing || deleting}
            onClick={handleSave}
            className="flex-1 min-h-[46px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'جاري إرسال التقييم...' : existingReview ? 'حفظ التعديلات' : 'إرسال التقييم'}
          </button>
        </div>
      </div>

      {/* Lightbox preview */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="إغلاق المعاينة"
              onClick={() => setPreviewPhoto(null)}
              className="absolute -top-12 end-0 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewPhoto}
              alt="معاينة صورة التقييم"
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain rounded-2xl bg-[#0B1520]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
