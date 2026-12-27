import { useState } from 'react';
import { ChevronLeft, MoveHorizontal } from 'lucide-react';
import type { PackageId } from '../types/models.ts';

interface ShowcaseItem {
  id: string;
  packageId: PackageId;
  title: string;
  meta: string;
  summary: string;
  beforeUrl: string;
  beforeAlt: string;
  afterUrl: string;
  afterAlt: string;
  ctaLabel: string;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'exterior_ceramic',
    packageId: 'ceramic',
    title: 'درع اللمعان السيراميكي',
    meta: 'سيدان أزرق ليلي · 160 دقيقة · $165',
    summary: 'إزالة آمنة لآثار الطريق وغبار المكابح، يليها تلميع أحادي المرحلة وحماية سيراميك SiO2.',
    beforeUrl: '/src/assets/images/ba_exterior_before_1798318750718.jpg',
    beforeAlt: 'سيارة سيدان زرقاء داكنة مغطاة بغبار الطريق قبل التلميع',
    afterUrl: '/src/assets/images/ba_exterior_after_1798318750485.jpg',
    afterAlt: 'سيارة سيدان زرقاء داكنة بلمعان مرآوي وجنوط نظيفة بعد السيراميك',
    ctaLabel: 'احجز باقة السيراميك',
  },
  {
    id: 'interior_detail',
    packageId: 'detail',
    title: 'تلميع داخلي وخارجي شامل',
    meta: 'دفع رباعي بجلد داكن · 110 دقيقة · $98',
    summary: 'تنظيف عميق للدواسات، إزالة الغبار عن التابلوه والكونسول، وترطيب الجلد بلمسة ساتان طبيعية.',
    beforeUrl: '/src/assets/images/ba_interior_before_1798318750394.jpg',
    beforeAlt: 'مقصورة سيارة دفع رباعي بها غبار وأوساخ قبل التنظيف',
    afterUrl: '/src/assets/images/ba_interior_after_1798318750186.jpg',
    afterAlt: 'مقصورة سيارة نظيفة بمقاعد جلدية مرطبة وسجاد ناصع بعد التلميع',
    ctaLabel: 'احجز التلميع الشامل',
  },
];

interface BeforeAfterShowcaseProps {
  onSelectPackage: (packageId: PackageId) => void;
}

function SliderComparison({ item }: { item: ShowcaseItem }) {
  const [split, setSplit] = useState(50);

  return (
    <div
      dir="ltr"
      className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-gradient-to-br from-[#DCE5EB] to-[#BCCBD6] select-none touch-pan-y"
    >
      {/* After layer (base) */}
      <img
        src={item.afterUrl}
        alt={item.afterAlt}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {/* Before layer (clipped) */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      >
        <img
          src={item.beforeUrl}
          alt={item.beforeAlt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Measured scrim labels */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#09131A]/75 to-transparent pointer-events-none flex items-end justify-between px-3.5 pb-2.5 text-xs font-semibold text-white">
        <span>قبل</span>
        <span>بعد</span>
      </div>

      {/* Vertical divider line & tactile grip */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-sm pointer-events-none"
        style={{ left: `${split}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white text-[#0F172A] shadow-md flex items-center justify-center">
          <MoveHorizontal className="w-4 h-4" />
        </div>
      </div>

      <input
        type="range"
        min={5}
        max={95}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        aria-label={`مقارنة قبل وبعد لخدمة ${item.title}`}
        className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize m-0"
      />
    </div>
  );
}

export function BeforeAfterShowcase({ onSelectPackage }: BeforeAfterShowcaseProps) {
  const [viewMode, setViewMode] = useState<'side_by_side' | 'slider'>('side_by_side');

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F2130]">
            نتائج التلميع قبل وبعد
          </h2>
          <p className="text-sm text-[#4B6175] mt-1">
            نماذج حقيقية من جلسات التلميع الخارجي والعناية بالمقصورة في <bdi dir="ltr">Dar &amp; Car</bdi>.
          </p>
        </div>

        <div className="inline-flex items-center p-1.5 clay-inset rounded-2xl gap-1">
          <button
            type="button"
            onClick={() => setViewMode('side_by_side')}
            className={`min-h-[38px] px-4 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              viewMode === 'side_by_side'
                ? 'clay-btn-soft text-[#0D5C75]'
                : 'text-[#4B6175] hover:text-[#0F2130]'
            }`}
          >
            جنباً إلى جنب
          </button>
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            className={`min-h-[38px] px-4 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              viewMode === 'slider'
                ? 'clay-btn-soft text-[#0D5C75]'
                : 'text-[#4B6175] hover:text-[#0F2130]'
            }`}
          >
            شريط المقارنة
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {SHOWCASE_ITEMS.map((item) => (
          <article
            key={item.id}
            className="clay-card rounded-[28px] p-4 sm:p-5 flex flex-col justify-between gap-4"
          >
            {viewMode === 'side_by_side' ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="relative aspect-[4/3] rounded-[20px] overflow-hidden bg-gradient-to-br from-[#CBD5E1] to-[#94A3B8] shadow-inner">
                  <img
                    src={item.beforeUrl}
                    alt={item.beforeAlt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#09131A]/75 to-transparent flex items-end px-3 pb-2">
                    <span className="text-xs font-semibold text-white">قبل</span>
                  </div>
                </div>
                <div className="relative aspect-[4/3] rounded-[20px] overflow-hidden bg-gradient-to-br from-[#DCE5EB] to-[#BCCBD6] shadow-inner">
                  <img
                    src={item.afterUrl}
                    alt={item.afterAlt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#09131A]/75 to-transparent flex items-end px-3 pb-2">
                    <span className="text-xs font-semibold text-white">بعد</span>
                  </div>
                </div>
              </div>
            ) : (
              <SliderComparison item={item} />
            )}

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
              <div className="min-w-0">
                <p className="text-xs text-[#4B6175] tabular-nums">{item.meta}</p>
                <h3 className="text-base font-semibold text-[#0F2130] mt-0.5">{item.title}</h3>
                <p className="text-sm text-[#4B6175] mt-1 leading-snug">{item.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectPackage(item.packageId)}
                className="inline-flex items-center justify-center gap-1 min-h-[44px] px-4 rounded-2xl clay-btn-soft text-sm font-semibold text-[#0D5C75] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{item.ctaLabel}</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
