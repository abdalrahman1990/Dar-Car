import { useMemo, useState, type KeyboardEvent } from 'react';
import type { User } from 'firebase/auth';
import { Check, ChevronLeft, ChevronRight, RotateCw } from 'lucide-react';
import {
  BRAND_LOGO_URL,
  CREDIT_PACKS,
  formatUsd,
  getSizeOption,
  getTypeOption,
  WASH_CARD_IMAGE_URL,
  type CreditPack,
} from '../lib/catalog.ts';
import type { CardTransaction, UserProfile, Vehicle } from '../types/models.ts';
import { AnimatedCounter } from './AnimatedCounter.tsx';
import { ClayIcon } from './ClayIcon.tsx';

interface WashCardViewProps {
  user: User | null;
  profile: UserProfile | null;
  vehicles: Vehicle[];
  transactions: CardTransaction[];
  loading: boolean;
  onSignIn: () => void;
  onTopUp: (pack: CreditPack) => Promise<void>;
  onGoToGarage?: () => void;
}

function PassQrMark({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    const size = 9;
    const grid: boolean[] = [];
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const corner =
          (r < 2 && c < 2) || (r < 2 && c >= size - 2) || (r >= size - 2 && c < 2);
        if (corner) {
          grid.push(true);
        } else {
          const bit = (hash >>> ((r * size + c) % 24)) & 1;
          const mirror = (r * 7 + c * 11 + hash) & 3;
          grid.push(bit === 1 || mirror === 0);
        }
      }
    }
    return { size, grid };
  }, [seed]);

  return (
    <svg
      viewBox={`0 0 ${cells.size} ${cells.size}`}
      className="w-16 h-16 bg-white rounded-xl p-1.5 shrink-0"
      aria-label="رمز التحقق الرقمي عند الدخول"
    >
      {cells.grid.map((on, idx) => {
        if (!on) return null;
        const x = idx % cells.size;
        const y = Math.floor(idx / cells.size);
        return <rect key={idx} x={x} y={y} width={0.86} height={0.86} rx={0.14} fill="#0D1B24" />;
      })}
    </svg>
  );
}

function WashCardBarcode({ code, label }: { code: string; label: string }) {
  const { bars, totalWidth } = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < code.length; i++) {
      hash ^= code.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const segments: { x: number; w: number; tall: boolean }[] = [];
    let x = 4;

    // Start guard bars
    segments.push({ x, w: 2, tall: true });
    x += 4;
    segments.push({ x, w: 2, tall: true });
    x += 5;

    const totalBars = 42;
    for (let i = 0; i < totalBars; i++) {
      if (i === Math.floor(totalBars / 2)) {
        // Center guard bars
        segments.push({ x, w: 1.5, tall: true });
        x += 3.5;
        segments.push({ x, w: 1.5, tall: true });
        x += 4.5;
      }
      hash = Math.imul(hash ^ (i + 17), 16777619) >>> 0;
      const barWidth = [1.5, 2.2, 3.2, 1.8][hash & 3];
      const gapWidth = [2, 2.6, 3.4, 1.8][(hash >>> 2) & 3];
      segments.push({ x, w: barWidth, tall: false });
      x += barWidth + gapWidth;
    }

    // End guard bars
    segments.push({ x, w: 2, tall: true });
    x += 4;
    segments.push({ x, w: 2, tall: true });
    x += 6;

    return { bars: segments, totalWidth: x };
  }, [code]);

  return (
    <div className="bg-white rounded-2xl px-4 py-3 text-center shadow-[inset_0_1px_2px_rgba(15,33,48,0.08)]">
      <svg
        viewBox={`0 0 ${totalWidth} 52`}
        className="w-full h-12"
        role="img"
        aria-label={`باركود بطاقة الغسيل ${label}`}
        preserveAspectRatio="none"
      >
        {bars.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={2}
            width={bar.w}
            height={bar.tall ? 48 : 42}
            rx={0.4}
            fill="#0D1B24"
          />
        ))}
      </svg>
      <p dir="ltr" className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#0F2130] tabular-nums">
        {label}
      </p>
    </div>
  );
}

function formatTxDate(tx: CardTransaction): string {
  try {
    const dt = tx.createdAt?.toDate ? tx.createdAt.toDate() : null;
    if (!dt) return 'الآن';
    return dt.toLocaleDateString('ar-u-nu-latn', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'مؤخراً';
  }
}

export function WashCardView({
  user,
  profile,
  vehicles,
  transactions,
  loading,
  onSignIn,
  onTopUp,
  onGoToGarage,
}: WashCardViewProps) {
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedCarIdx, setSelectedCarIdx] = useState(0);

  const orderedVehicles = useMemo(() => {
    return [...vehicles].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }, [vehicles]);

  const activeVehicle = orderedVehicles.length > 0
    ? orderedVehicles[selectedCarIdx % orderedVehicles.length]
    : null;

  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsFlipped((prev) => !prev);
    }
  };

  const handleBuy = async (pack: CreditPack) => {
    setBuyingId(pack.id);
    setNotice('');
    try {
      await onTopUp(pack);
      setNotice(`تمت إضافة ${pack.credits} رصيد غسيل إلى بطاقتك الرقمية.`);
    } finally {
      setBuyingId(null);
    }
  };

  if (!user || !profile) {
    return (
      <section className="max-w-xl mx-auto px-4 lg:px-6 py-14 text-center">
        <div className="clay-card rounded-[30px] p-8">
          <div className="w-32 h-32 mx-auto rounded-[26px] overflow-hidden clay-inset p-1 mb-5">
            <img
              src={WASH_CARD_IMAGE_URL}
              alt="بطاقة الغسيل الرقمية ثلاثية الأبعاد"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-[22px]"
            />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130]">بطاقة الغسيل الرقمية</h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed">
            اشترِ باقات الغسيل بأسعار أقل، واجمع أختام الولاء، وتحقق من دخولك ببطاقة العضوية.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 min-h-[48px] px-7 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            تسجيل الدخول عبر Google
          </button>
        </div>
      </section>
    );
  }

  const tierLabel =
    profile.tier === 'gold' ? 'عضوية ذهبية' : profile.tier === 'silver' ? 'عضوية فضية' : 'عضوية قياسية';

  return (
    <section className="max-w-6xl mx-auto px-4 lg:px-6 pt-6 lg:pt-10 pb-8 space-y-8">
      <div className="flex items-center gap-3.5">
        <ClayIcon name="card" size="lg" elevated />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2130]">بطاقة الغسيل</h1>
          <p className="text-sm text-[#4B6175] mt-0.5">
            الأرصدة المسبقة الدفع، أختام الولاء، ورمز الدخول إلى مسار الغسيل.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          {/* 3D Flip Digital Wash Card */}
          <div className="space-y-2.5">
            <div
              role="button"
              tabIndex={0}
              aria-pressed={isFlipped}
              aria-label={
                isFlipped
                  ? 'اضغط لقلب البطاقة وعرض الوجه الأمامي'
                  : 'اضغط لقلب البطاقة وعرض بيانات السيارة والباركود'
              }
              onClick={() => setIsFlipped((prev) => !prev)}
              onKeyDown={handleCardKeyDown}
              className="card-flip-scene w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D5C75] focus-visible:ring-offset-2 rounded-[30px]"
            >
              <div className={`card-flip-inner ${isFlipped ? 'is-flipped' : ''}`}>
                {/* Front Face */}
                <div className="card-flip-face rounded-[30px] clay-pass text-white p-6 sm:p-7 flex flex-col justify-between gap-7 relative overflow-hidden">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={BRAND_LOGO_URL}
                        alt="شعار Dar & Car"
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover border border-white/25 shrink-0 scale-[1.04]"
                      />
                      <div>
                        <p className="text-xs text-white/65 font-medium">{tierLabel}</p>
                        <p dir="ltr" className="text-xl font-extrabold tracking-tight mt-0.5 text-start">
                          Dar <span className="text-[#7DD3E8]">&amp;</span> Car
                        </p>
                      </div>
                    </div>
                    <PassQrMark seed={profile.cardNumber} />
                  </div>

                  <div>
                    <p className="text-xs text-white/65">الأرصدة المتاحة</p>
                    <p className="text-5xl font-bold tracking-tight tabular-nums mt-1">
                      <AnimatedCounter value={profile.washCredits} showDelta />
                    </p>
                  </div>

                  <div className="flex items-end justify-between gap-4 pt-4 border-t border-white/15">
                    <div>
                      <p className="text-xs text-white/60">صاحب البطاقة</p>
                      <p className="text-sm font-medium mt-0.5">{profile.displayName}</p>
                    </div>
                    <div className="text-end">
                      <p dir="ltr" className="font-mono text-xs text-white/85 tabular-nums">
                        {profile.cardNumber}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-white/60">
                        <RotateCw className="w-3 h-3" />
                        <span>اضغط للقلب</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Back Face — Vehicle Details & Barcode */}
                <div className="card-flip-face card-flip-back rounded-[30px] clay-pass text-white p-6 sm:p-7 flex flex-col justify-between gap-4 relative overflow-hidden">
                  {/* Magnetic strip accent */}
                  <div className="absolute inset-x-0 top-0 h-3 bg-black/45" aria-hidden="true" />

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-white/60">ظهر البطاقة الرقمية</p>
                      <p className="text-sm font-semibold mt-0.5">بيانات السيارة والباركود</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-white/75 bg-white/10 px-2.5 py-1 rounded-lg">
                      <RotateCw className="w-3 h-3" />
                      <span>الوجه الأمامي</span>
                    </span>
                  </div>

                  {/* Vehicle details box */}
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 space-y-2">
                    {activeVehicle ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: activeVehicle.colorHex }}
                              aria-hidden="true"
                            />
                            <p className="text-sm font-bold truncate">
                              {activeVehicle.makeModel}
                              <span className="text-white/65 font-normal ms-1.5 tabular-nums text-xs">
                                {activeVehicle.year}
                              </span>
                            </p>
                          </div>
                          <span
                            dir="ltr"
                            className="font-mono text-[11px] font-semibold bg-white/15 px-2 py-0.5 rounded-md shrink-0"
                          >
                            {activeVehicle.plateNumber}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-white/75">
                          <span className="truncate">
                            {getTypeOption(activeVehicle.vehicleType).label} ·{' '}
                            {getSizeOption(activeVehicle.size).label} · {activeVehicle.color}
                          </span>
                          {orderedVehicles.length > 1 && (
                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                aria-label="السيارة السابقة"
                                onClick={() =>
                                  setSelectedCarIdx(
                                    (idx) => (idx - 1 + orderedVehicles.length) % orderedVehicles.length,
                                  )
                                }
                                className="w-6 h-6 rounded-md bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[10px] tabular-nums text-white/80 px-0.5">
                                {(selectedCarIdx % orderedVehicles.length) + 1}/{orderedVehicles.length}
                              </span>
                              <button
                                type="button"
                                aria-label="السيارة التالية"
                                onClick={() =>
                                  setSelectedCarIdx((idx) => (idx + 1) % orderedVehicles.length)
                                }
                                className="w-6 h-6 rounded-md bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-white/75">
                          لا توجد سيارة محفوظة بعد لعرض بياناتها هنا.
                        </p>
                        {onGoToGarage && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onGoToGarage();
                            }}
                            className="text-xs font-semibold text-white bg-white/18 hover:bg-white/28 px-2.5 py-1.5 rounded-lg shrink-0 cursor-pointer"
                          >
                            أضف سيارة
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Scannable Barcode */}
                  <WashCardBarcode
                    code={`${profile.cardNumber}|${activeVehicle?.plateNumber ?? 'MEMBER'}`}
                    label={
                      activeVehicle
                        ? `${profile.cardNumber} · ${activeVehicle.plateNumber}`
                        : profile.cardNumber
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-1">
              <p className="text-xs text-[#4B6175]">
                {isFlipped
                  ? 'امسح الباركود عند مدخل مسار الغسيل.'
                  : 'اضغط على البطاقة لقلبها وعرض السيارة والباركود.'}
              </p>
              <button
                type="button"
                onClick={() => setIsFlipped((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C75] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{isFlipped ? 'عرض الوجه' : 'اقلب البطاقة'}</span>
              </button>
            </div>
          </div>

          <div className="clay-card rounded-[28px] p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0F2130]">أختام الولاء</h2>
              <span className="text-xs text-[#4B6175] tabular-nums">
                <AnimatedCounter value={profile.stampCount} duration={500} /> من 6
              </span>
            </div>
            <p className="text-xs text-[#4B6175] mt-1">
              اجمع 6 أختام للحصول على مزايا العضوية الذهبية في زياراتك القادمة.
            </p>
            <div className="grid grid-cols-6 gap-2.5 mt-4">
              {Array.from({ length: 6 }, (_, idx) => {
                const filled = idx < profile.stampCount;
                return (
                  <div
                    key={idx}
                    className={`aspect-square rounded-2xl flex items-center justify-center transition-colors ${
                      filled
                        ? 'clay-btn-primary text-white'
                        : 'clay-inset text-[#7B92A7]'
                    }`}
                  >
                    {filled ? <Check className="w-5 h-5" strokeWidth={2.5} /> : <span className="text-xs tabular-nums">{idx + 1}</span>}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-[#4B6175] mt-4 tabular-nums">
              إجمالي الغسلات المحجوزة:{' '}
              <AnimatedCounter value={profile.totalWashes} duration={600} className="font-semibold text-[#0F2130]" />
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <ClayIcon name="card" size="md" elevated />
              <h2 className="text-xl font-semibold text-[#0F2130]">شحن أرصدة الغسيل</h2>
            </div>
            {notice && (
              <p className="text-sm text-[#0D5C75] bg-[#DFF0F5] rounded-xl px-4 py-3">{notice}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {CREDIT_PACKS.map((pack) => {
                const busy = buyingId === pack.id;
                return (
                  <div
                    key={pack.id}
                    className="clay-card rounded-[24px] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F2130]">{pack.label}</p>
                      <p className="text-3xl font-bold text-[#0F2130] tabular-nums mt-2">
                        {formatUsd(pack.priceUsd)}
                      </p>
                      <p className="text-xs text-[#4B6175] mt-1 tabular-nums">
                        {pack.credits} رصيد · {pack.savingsLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBuy(pack)}
                      className="w-full min-h-[44px] px-4 rounded-2xl clay-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {busy ? 'جاري الإضافة...' : 'إضافة رصيد'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold text-[#0F2130]">سجل البطاقة</h2>
            {loading ? (
              <div className="h-32 rounded-[24px] clay-card animate-pulse" />
            ) : transactions.length === 0 ? (
              <div className="clay-card rounded-[24px] p-6 text-sm text-[#4B6175]">
                ستظهر هنا عمليات الشحن واستخدام الأرصدة.
              </div>
            ) : (
              <div className="clay-card rounded-[24px] divide-y divide-[#DCE6F0]">
                {transactions.map((tx) => (
                  <div key={tx.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F2130] truncate">{tx.title}</p>
                      <p className="text-xs text-[#4B6175] mt-0.5">{formatTxDate(tx)}</p>
                    </div>
                    <div className="text-end shrink-0">
                      <p
                        dir="ltr"
                        className={`text-sm font-semibold tabular-nums ${
                          tx.creditsDelta > 0 ? 'text-[#0D5C75]' : 'text-[#0F2130]'
                        }`}
                      >
                        {tx.creditsDelta > 0 ? `+${tx.creditsDelta}` : tx.creditsDelta} رصيد
                      </p>
                      {tx.amountUsd > 0 && (
                        <p className="text-xs text-[#4B6175] tabular-nums">{formatUsd(tx.amountUsd)}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
