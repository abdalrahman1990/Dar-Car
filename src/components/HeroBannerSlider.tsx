import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {
  getPackageOption,
  HERO_IMAGE_URL,
  WASH_CARD_IMAGE_URL,
} from '../lib/catalog.ts';
import type { PackageId } from '../types/models.ts';

interface HeroSlide {
  id: string;
  headline: string;
  description: string;
  ctaLabel: string;
  metaPrimary: string;
  metaSecondary: string;
  imageUrl: string;
  imageAlt: string;
  caption: string[];
  action: { type: 'scroll' } | { type: 'package'; packageId: PackageId } | { type: 'card' };
}

interface HeroBannerSliderProps {
  onBookNow: () => void;
  onSelectPackage: (packageId: PackageId) => void;
  onGoToCard: () => void;
}

const AUTO_PLAY_MS = 5500;

export function HeroBannerSlider({
  onBookNow,
  onSelectPackage,
  onGoToCard,
}: HeroBannerSliderProps) {
  const ceramic = getPackageOption('ceramic');
  const detail = getPackageOption('detail');

  const slides: HeroSlide[] = [
    {
      id: 'hero-wash',
      headline: 'غسيل فاخر، محجوز خصيصاً لسيارتك',
      description:
        'اختر نوع الهيكل والحجم ولون الطلاء لمعرفة السعر بدقة. ادفع عند الوصول أو استخدم أرصدة بطاقة الغسيل الرقمية.',
      ctaLabel: 'احجز موعداً الآن',
      metaPrimary: 'ابتداءً من $24',
      metaSecondary: 'متوسط 25 دقيقة',
      imageUrl: HERO_IMAGE_URL,
      imageAlt: 'سيارة ثلاثية الأبعاد محاطة برغوة الغسيل الناعمة',
      caption: ['غسيل يدوي آمن على الطلاء', 'شطف نقي بدون بقع', 'مفتوح يومياً 7 ص – 8 م'],
      action: { type: 'scroll' },
    },
    {
      id: 'hero-ceramic',
      headline: 'درع اللمعان السيراميكي SiO2',
      description:
        'حماية فائقة طاردة للماء والغبار لمدة 6 أشهر مع تلميع مرآوي يبرز عمق لون طلاء سيارتك.',
      ctaLabel: 'اختر الباقة السيراميكية',
      metaPrimary: '$165',
      metaSecondary: 'حماية حتى 6 أشهر',
      imageUrl: ceramic.imageUrl,
      imageAlt: 'سيارة بطبقة حماية سيراميك ثلاثية الأبعاد',
      caption: ['تلميع لمعان أحادي المرحلة', 'طلاء زجاج طارد للماء'],
      action: { type: 'package', packageId: 'ceramic' },
    },
    {
      id: 'hero-detail',
      headline: 'تلميع داخلي وخارجي شامل',
      description:
        'تنظيف عميق للمقاعد والسجاد بالبخار، ترطيب الجلد، وتحضير الطلاء بالطين لاستعادة مظهر الوكالة.',
      ctaLabel: 'احجز التلميع الشامل',
      metaPrimary: '$98',
      metaSecondary: '110 دقيقة عناية',
      imageUrl: detail.imageUrl,
      imageAlt: 'تلميع داخلي وخارجي شامل ثلاثي الأبعاد',
      caption: ['إزالة الشوائب بالطين', 'تنظيف بالبخار', 'حماية من الشمس'],
      action: { type: 'package', packageId: 'detail' },
    },
    {
      id: 'hero-card',
      headline: 'وفّر مع بطاقة الغسيل الرقمية',
      description:
        'اشحن رصيدك مسبقاً واحصل على أسعار أقل لكل غسلة مع جمع أختام الولاء للترقية إلى العضوية الذهبية.',
      ctaLabel: 'عرض بطاقة الغسيل',
      metaPrimary: 'وفّر حتى $73',
      metaSecondary: 'باقة 12 غسلة',
      imageUrl: WASH_CARD_IMAGE_URL,
      imageAlt: 'بطاقة الغسيل الرقمية ثلاثية الأبعاد',
      caption: ['أختام ولاء رقمية', 'استخدام سريع عند المسار'],
      action: { type: 'card' },
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const dragStartX = useRef<number | null>(null);

  const goTo = useCallback(
    (index: number) => {
      setActiveIndex((index + slides.length) % slides.length);
    },
    [slides.length],
  );

  const nextSlide = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const prevSlide = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (paused || hovered) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const id = window.setInterval(nextSlide, AUTO_PLAY_MS);
    return () => window.clearInterval(id);
  }, [paused, hovered, nextSlide]);

  const handleAction = (slide: HeroSlide) => {
    if (slide.action.type === 'scroll') {
      onBookNow();
    } else if (slide.action.type === 'package') {
      onSelectPackage(slide.action.packageId);
    } else {
      onGoToCard();
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragStartX.current = e.clientX;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) < 44) return;
    // In RTL, dragging right advances to the next slide naturally.
    if (delta > 0) {
      nextSlide();
    } else {
      prevSlide();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      nextSlide();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      prevSlide();
    }
  };

  const activeSlide = slides[activeIndex];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="العروض والباقات المميزة"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch focus:outline-none"
    >
      {/* Text & Primary Action */}
      <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-4 gap-5">
        <div key={activeSlide.id} className="transition-opacity duration-300">
          <p className="text-xs font-medium text-[#0D5C75] mb-2 tabular-nums">
            {String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            <span className="mx-2 text-[#94A3B8]">·</span>
            {activeSlide.metaSecondary}
          </p>
          <h1
            className="text-3xl sm:text-4xl lg:text-[2.55rem] font-extrabold tracking-tight text-[#0F2130] leading-[1.22]"
            style={{ textWrap: 'balance' }}
          >
            {activeSlide.headline}
          </h1>
          <p className="mt-3 text-base text-[#4B6175] leading-relaxed max-w-md">
            {activeSlide.description}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleAction(activeSlide)}
              className="inline-flex items-center justify-center min-h-[50px] px-7 rounded-2xl clay-btn-primary text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              {activeSlide.ctaLabel}
            </button>
            <span className="text-xs text-[#4B6175]">
              <span className="font-semibold text-[#0F2130] tabular-nums">
                {activeSlide.metaPrimary}
              </span>
              <span className="mx-1.5">·</span>
              {activeSlide.metaSecondary}
            </span>
          </div>
        </div>

        {/* Slider Controls */}
        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2" role="tablist" aria-label="اختر الشريحة">
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`الشريحة ${idx + 1}: ${slide.headline}`}
                  onClick={() => goTo(idx)}
                  className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'w-8 bg-[#0D5C75] shadow-[0_2px_6px_rgba(13,92,117,0.35)]'
                      : 'w-2.5 bg-[#C5D5E4] hover:bg-[#9FB7CD]'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'تشغيل التبديل التلقائي' : 'إيقاف التبديل التلقائي'}
              title={paused ? 'تشغيل' : 'إيقاف مؤقت'}
              className="w-10 h-10 rounded-xl clay-btn-soft flex items-center justify-center text-[#4B6175] hover:text-[#0F2130] cursor-pointer"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={prevSlide}
              aria-label="الشريحة السابقة"
              className="w-10 h-10 rounded-xl clay-btn-soft flex items-center justify-center text-[#0F2130] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="الشريحة التالية"
              className="w-10 h-10 rounded-xl clay-btn-soft flex items-center justify-center text-[#0F2130] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Visual Slide Frame */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStartX.current = null;
        }}
        className="lg:col-span-7 relative rounded-[32px] overflow-hidden clay-card p-2 min-h-[230px] sm:min-h-[290px] lg:min-h-[345px] touch-pan-y select-none cursor-grab active:cursor-grabbing"
      >
        <div className="relative w-full h-full rounded-[24px] overflow-hidden bg-gradient-to-br from-[#DCEAF3] to-[#C8DFEC]">
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-all duration-500 ease-out ${
                  isActive
                    ? 'opacity-100 scale-100 pointer-events-auto'
                    : 'opacity-0 scale-[1.03] pointer-events-none'
                }`}
              >
                <img
                  src={slide.imageUrl}
                  alt={slide.imageAlt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B2333]/72 via-[#0B2333]/20 to-transparent flex items-end justify-between gap-4 p-4 sm:p-5">
                  <p className="text-xs sm:text-sm text-white font-medium leading-snug">
                    {slide.caption.map((line, lineIdx) => (
                      <span key={line}>
                        {lineIdx > 0 && <span className="mx-2 text-white/60">·</span>}
                        {line}
                      </span>
                    ))}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Overlay quick arrows on touch/wide visual area */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prevSlide();
            }}
            aria-label="السابق"
            className="hidden sm:flex absolute start-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#0F2130] items-center justify-center shadow-md backdrop-blur-xs transition-all cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              nextSlide();
            }}
            aria-label="التالي"
            className="hidden sm:flex absolute end-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#0F2130] items-center justify-center shadow-md backdrop-blur-xs transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
