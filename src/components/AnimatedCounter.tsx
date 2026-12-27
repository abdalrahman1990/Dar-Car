import { useEffect, useRef, useState } from 'react';

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  showDelta?: boolean;
  deltaClassName?: string;
  animateOnMount?: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AnimatedCounter({
  value,
  duration = 650,
  className = '',
  showDelta = false,
  deltaClassName = 'bg-emerald-400/25 text-emerald-100 border border-emerald-200/35',
  animateOnMount = true,
}: AnimatedCounterProps) {
  const safeTarget = Number.isFinite(value) ? Math.round(value) : 0;

  const [displayValue, setDisplayValue] = useState<number>(() =>
    animateOnMount && !prefersReducedMotion() && safeTarget !== 0 ? 0 : safeTarget,
  );
  const [deltaEvent, setDeltaEvent] = useState<{ amount: number; key: number } | null>(null);
  const [popKey, setPopKey] = useState<number>(0);

  const displayRef = useRef<number>(displayValue);
  const prevTargetRef = useRef<number | null>(null);
  const eventCounterRef = useRef<number>(0);

  useEffect(() => {
    const isInitialMount = prevTargetRef.current === null;
    const prevTarget = prevTargetRef.current ?? safeTarget;
    prevTargetRef.current = safeTarget;

    const startValue = displayRef.current;
    const reduced = prefersReducedMotion();

    let deltaTimer: number | undefined;

    if (!isInitialMount && prevTarget !== safeTarget) {
      const diff = safeTarget - prevTarget;
      eventCounterRef.current += 1;
      const nextKey = eventCounterRef.current;

      if (!reduced) {
        setPopKey(nextKey);
      }

      if (showDelta) {
        setDeltaEvent({ amount: diff, key: nextKey });
        deltaTimer = window.setTimeout(() => {
          setDeltaEvent((curr) => (curr && curr.key === nextKey ? null : curr));
        }, 1250);
      }
    }

    if (reduced || startValue === safeTarget || (isInitialMount && !animateOnMount)) {
      displayRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return () => {
        if (deltaTimer !== undefined) window.clearTimeout(deltaTimer);
      };
    }

    let rafId = 0;
    const startTime = performance.now();
    const effectiveDuration = isInitialMount ? Math.min(duration, 560) : duration;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / effectiveDuration, 1);
      // Cubic ease-out for smooth deceleration into the final digit
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + (safeTarget - startValue) * eased);

      if (next !== displayRef.current) {
        displayRef.current = next;
        setDisplayValue(next);
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else if (displayRef.current !== safeTarget) {
        displayRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (deltaTimer !== undefined) window.clearTimeout(deltaTimer);
    };
  }, [safeTarget, duration, showDelta, animateOnMount]);

  const isPositive = deltaEvent !== null && deltaEvent.amount > 0;
  const resolvedDeltaClass =
    deltaEvent !== null && !isPositive
      ? 'bg-amber-400/25 text-amber-100 border border-amber-200/35'
      : deltaClassName;

  return (
    <span className="relative inline-flex items-baseline gap-2.5 tabular-nums">
      <span
        key={popKey}
        className={`inline-block tabular-nums ${popKey > 0 ? 'animate-counter-pop' : ''} ${className}`}
      >
        {displayValue}
      </span>
      {showDelta && deltaEvent !== null && (
        <span
          key={deltaEvent.key}
          dir="ltr"
          aria-live="polite"
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap pointer-events-none animate-counter-delta ${resolvedDeltaClass}`}
        >
          {deltaEvent.amount > 0 ? `+${deltaEvent.amount}` : deltaEvent.amount}
        </span>
      )}
    </span>
  );
}
