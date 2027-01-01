import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { formatDateReadable, type WashPackage } from '../lib/catalog.ts';
import type { PackageId, WorkSector } from '../types/models.ts';

interface BurstParticle {
  id: number;
  tx: string;
  ty: string;
  rot: string;
  delay: string;
  size: string;
  color: string;
  shape: 'drop' | 'pill' | 'dot';
}

const BURST_PARTICLES: BurstParticle[] = [
  { id: 1, tx: '-74px', ty: '-44px', rot: '-28deg', delay: '140ms', size: 'w-2.5 h-2.5', color: 'var(--pkg-accent-mid)', shape: 'drop' },
  { id: 2, tx: '76px', ty: '-42px', rot: '32deg', delay: '160ms', size: 'w-2.5 h-2.5', color: '#38BDF8', shape: 'drop' },
  { id: 3, tx: '-54px', ty: '-72px', rot: '-48deg', delay: '120ms', size: 'w-3 h-1.5', color: '#F59E0B', shape: 'pill' },
  { id: 4, tx: '56px', ty: '-70px', rot: '45deg', delay: '150ms', size: 'w-3 h-1.5', color: 'var(--pkg-accent)', shape: 'pill' },
  { id: 5, tx: '0px', ty: '-84px', rot: '0deg', delay: '110ms', size: 'w-2.5 h-2.5', color: '#7DD3E8', shape: 'dot' },
  { id: 6, tx: '-90px', ty: '-8px', rot: '-18deg', delay: '190ms', size: 'w-3 h-1.5', color: '#0EA5E9', shape: 'pill' },
  { id: 7, tx: '92px', ty: '-6px', rot: '22deg', delay: '200ms', size: 'w-2 h-2', color: '#FBBF24', shape: 'dot' },
  { id: 8, tx: '-68px', ty: '34px', rot: '-35deg', delay: '210ms', size: 'w-2 h-2', color: '#7DD3E8', shape: 'dot' },
  { id: 9, tx: '70px', ty: '36px', rot: '36deg', delay: '180ms', size: 'w-2.5 h-2.5', color: 'var(--pkg-accent-mid)', shape: 'drop' },
  { id: 10, tx: '-34px', ty: '-54px', rot: '18deg', delay: '170ms', size: 'w-2 h-2', color: '#10B981', shape: 'dot' },
  { id: 11, tx: '34px', ty: '-56px', rot: '-20deg', delay: '130ms', size: 'w-2.5 h-2.5', color: '#38BDF8', shape: 'drop' },
  { id: 12, tx: '-42px', ty: '48px', rot: '42deg', delay: '220ms', size: 'w-2.5 h-1.5', color: '#F59E0B', shape: 'pill' },
  { id: 13, tx: '44px', ty: '46px', rot: '-38deg', delay: '230ms', size: 'w-2.5 h-1.5', color: '#10B981', shape: 'pill' },
  { id: 14, tx: '-96px', ty: '-36px', rot: '54deg', delay: '185ms', size: 'w-1.5 h-1.5', color: 'var(--pkg-accent)', shape: 'dot' },
];

interface BookingSuccessCardProps {
  confirmedCode: string;
  packageId: PackageId;
  selectedPkg: WashPackage;
  unitLabel: string;
  unitShortLabel: string;
  vehicleLabel: string;
  date: string;
  timeSlot: string;
  resolvedSector?: WorkSector | null;
  onBookAnother: () => void;
  onGoToBookings: () => void;
}

export function BookingSuccessCard({
  confirmedCode,
  packageId,
  selectedPkg,
  unitLabel,
  unitShortLabel,
  vehicleLabel,
  date,
  timeSlot,
  resolvedSector,
  onBookAnother,
  onGoToBookings,
}: BookingSuccessCardProps) {
  const [burstKey, setBurstKey] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      navigator.vibrate?.([16, 40, 24]);
    } catch {
      // Ignore environments without Vibration API support
    }
  }, []);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(confirmedCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleReplay = () => {
    setBurstKey((prev) => prev + 1);
  };

  return (
    <section
      className="max-w-xl mx-auto px-4 lg:px-6 py-10 sm:py-14"
      data-booking-theme={packageId}
    >
      <div className="relative theme-summary-surface rounded-[32px] p-6 sm:p-8 text-center overflow-hidden confirm-card-in">
        {/* Ambient top glow wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full opacity-45 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--pkg-accent-mid) 0%, transparent 72%)' }}
        />

        {/* Celebratory Medallion + Ripples + Droplet Burst */}
        <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
          <div key={burstKey} aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="confirm-ring confirm-ring-1" />
            <span className="confirm-ring confirm-ring-2" />
            {BURST_PARTICLES.map((p) => (
              <span
                key={p.id}
                className={`confirm-particle absolute ${p.size} ${
                  p.shape === 'drop'
                    ? 'rounded-full rounded-tr-none'
                    : p.shape === 'pill'
                      ? 'rounded-full'
                      : 'rounded-full'
                }`}
                style={
                  {
                    backgroundColor: p.color,
                    '--tx': p.tx,
                    '--ty': p.ty,
                    '--rot': p.rot,
                    animationDelay: p.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          <button
            type="button"
            key={`medallion-${burstKey}`}
            onClick={handleReplay}
            aria-label="إعادة تأثير التأكيد"
            title="اضغط لإعادة التأثير"
            className="relative z-10 w-20 h-20 rounded-full flex items-center justify-center text-white cursor-pointer confirm-medallion-pop focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0D5C75]/25"
            style={{
              background: 'linear-gradient(145deg, var(--pkg-accent-mid) 0%, var(--pkg-accent-deep) 100%)',
              boxShadow:
                '0 14px 28px -6px var(--pkg-shadow), inset 0 2px 4px rgba(255,255,255,0.4), inset 0 -5px 10px rgba(0,0,0,0.24)',
            }}
          >
            <svg
              viewBox="0 0 40 40"
              className="w-10 h-10"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10.5 20.8L17 27.3L29.5 13.5"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="confirm-check-stroke"
              />
            </svg>
          </button>
        </div>

        {/* Heading & subtitle */}
        <div
          className="relative z-10 confirm-rise"
          style={{ '--rise-delay': '180ms' } as React.CSSProperties}
        >
          <h1 className="text-2xl sm:text-[26px] font-bold text-[#0F2130] mt-4 tracking-tight">
            تم تأكيد الموعد بنجاح
          </h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed max-w-md mx-auto">
            تم استلام حجزك وسيتم توجيه {unitLabel} إلى موقع سيارتك عبر واتساب من قبل الإدارة.
          </p>
        </div>

        {/* Receipt Card with one-time pearl sheen sweep */}
        <div
          className="relative z-10 mt-6 clay-inset rounded-2xl p-5 text-start space-y-3 overflow-hidden confirm-rise confirm-sheen"
          style={{ '--rise-delay': '260ms' } as React.CSSProperties}
        >
          <div className="flex items-center justify-between gap-3 text-sm pb-2.5 border-b border-[#DCE6F0]/80">
            <span className="text-[#4B6175]">رمز التأكيد</span>
            <button
              type="button"
              onClick={handleCopyCode}
              title="نسخ رمز التأكيد"
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl font-mono text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                copied
                  ? 'bg-[#DCFCE7] text-[#15803D] scale-[1.03]'
                  : 'bg-white/90 hover:bg-white text-[#0F2130] shadow-xs active:scale-95'
              }`}
            >
              <span dir="ltr">{copied ? 'تم النسخ' : confirmedCode}</span>
              {copied ? (
                <Check className="w-3.5 h-3.5 animate-check-pop" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#4B6175]" />
              )}
            </button>
          </div>

          <div
            className="flex items-center justify-between gap-3 text-sm confirm-rise"
            style={{ '--rise-delay': '320ms' } as React.CSSProperties}
          >
            <span className="text-[#4B6175]">السيارة</span>
            <span className="font-medium text-[#0F2130] truncate max-w-[60%] text-end">
              {vehicleLabel}
            </span>
          </div>

          <div
            className="flex items-center justify-between gap-3 text-sm confirm-rise"
            style={{ '--rise-delay': '370ms' } as React.CSSProperties}
          >
            <span className="text-[#4B6175]">الموعد</span>
            <span className="font-medium text-[#0F2130] tabular-nums text-end">
              {formatDateReadable(date)} · {timeSlot}
            </span>
          </div>

          <div
            className="flex items-center justify-between gap-3 text-sm confirm-rise"
            style={{ '--rise-delay': '420ms' } as React.CSSProperties}
          >
            <span className="text-[#4B6175]">الباقة والفريق</span>
            <span className="font-medium text-[#0F2130] text-end">
              {selectedPkg.name} · {unitShortLabel}
            </span>
          </div>

          {resolvedSector && (
            <div
              className="flex items-center justify-between gap-3 text-sm confirm-rise"
              style={{ '--rise-delay': '470ms' } as React.CSSProperties}
            >
              <span className="text-[#4B6175]">القطاع</span>
              <span className="font-medium text-[#0F2130] truncate max-w-[65%] text-end">
                {resolvedSector.name}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div
          className="relative z-10 mt-6 flex flex-col sm:flex-row gap-3 confirm-rise"
          style={{ '--rise-delay': '460ms' } as React.CSSProperties}
        >
          <button
            type="button"
            onClick={onBookAnother}
            className="flex-1 min-h-[48px] px-5 rounded-2xl clay-btn-soft text-sm font-semibold text-[#0F2130] cursor-pointer"
          >
            احجز غسلة أخرى
          </button>
          <button
            type="button"
            onClick={onGoToBookings}
            className="flex-1 min-h-[48px] px-5 rounded-2xl theme-btn-primary text-sm font-semibold cursor-pointer"
          >
            عرض مواعيدي
          </button>
        </div>
      </div>
    </section>
  );
}
