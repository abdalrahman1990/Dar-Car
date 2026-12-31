const CLAY_BUTTON_SELECTOR =
  '.clay-btn-primary, .clay-btn-soft, .theme-btn-primary, .theme-slot-idle, .theme-date-idle';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const RIPPLE_LAYER_CLASS = 'clay-ripple-layer';

let initialized = false;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

function getOrCreateRippleLayer(host: HTMLElement): HTMLElement {
  const existing = host.querySelector<HTMLElement>(`:scope > .${RIPPLE_LAYER_CLASS}`);
  if (existing) return existing;

  host.classList.add('clay-ripple-host');
  const computed = window.getComputedStyle(host);
  if (computed.position === 'static') {
    host.classList.add('clay-ripple-rel');
  }

  const layer = document.createElement('span');
  layer.className = RIPPLE_LAYER_CLASS;
  layer.setAttribute('aria-hidden', 'true');
  host.appendChild(layer);
  return layer;
}

function spawnRipple(host: HTMLElement, clientX: number, clientY: number, fromKeyboard = false): void {
  if (prefersReducedMotion()) return;
  if ((host as HTMLButtonElement).disabled || host.getAttribute('aria-disabled') === 'true') {
    return;
  }

  const rect = host.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const originX = fromKeyboard ? rect.width / 2 : clientX - rect.left;
  const originY = fromKeyboard ? rect.height / 2 : clientY - rect.top;

  // Compute radius to the farthest corner so the ripple cleanly covers the full button
  const maxX = Math.max(originX, rect.width - originX);
  const maxY = Math.max(originY, rect.height - originY);
  const diameter = Math.ceil(Math.hypot(maxX, maxY) * 2.15);

  const layer = getOrCreateRippleLayer(host);
  const wave = document.createElement('span');
  const isLightSurface =
    host.classList.contains('clay-btn-soft') ||
    host.classList.contains('theme-slot-idle') ||
    host.classList.contains('theme-date-idle');

  wave.className = isLightSurface ? 'clay-ripple-wave clay-ripple-wave--soft' : 'clay-ripple-wave';
  wave.style.width = `${diameter}px`;
  wave.style.height = `${diameter}px`;
  wave.style.left = `${originX - diameter / 2}px`;
  wave.style.top = `${originY - diameter / 2}px`;

  layer.appendChild(wave);

  const removeWave = () => {
    wave.remove();
    // Clean up empty layer so React reconciliation stays tidy
    if (layer.childElementCount === 0 && !host.matches(':active')) {
      layer.remove();
      host.classList.remove('clay-ripple-host', 'clay-ripple-rel');
    }
  };

  wave.addEventListener('animationend', removeWave, { once: true });
  window.setTimeout(removeWave, 750);
}

function triggerRebound(host: HTMLElement): void {
  if (prefersReducedMotion()) return;
  if ((host as HTMLButtonElement).disabled || host.getAttribute('aria-disabled') === 'true') {
    return;
  }
  host.classList.remove('clay-rebound');
  // Force reflow so rapid consecutive taps replay the micro-bounce cleanly
  void host.offsetWidth;
  host.classList.add('clay-rebound');
  const cleanup = () => {
    host.classList.remove('clay-rebound');
  };
  host.addEventListener('animationend', cleanup, { once: true });
  window.setTimeout(cleanup, 460);
}

export function initClayRipples(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;

  document.addEventListener(
    'pointerdown',
    (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      const target = event.target as Element | null;
      const host = target?.closest<HTMLElement>(CLAY_BUTTON_SELECTOR);
      if (!host) return;
      spawnRipple(host, event.clientX, event.clientY, false);
    },
    { passive: true },
  );

  document.addEventListener(
    'pointerup',
    (event: PointerEvent) => {
      const target = event.target as Element | null;
      const host = target?.closest<HTMLElement>(CLAY_BUTTON_SELECTOR);
      if (!host) return;
      triggerRebound(host);
    },
    { passive: true },
  );

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.repeat) return;
    const target = event.target as Element | null;
    const host = target?.closest<HTMLElement>(CLAY_BUTTON_SELECTOR);
    if (!host) return;
    spawnRipple(host, 0, 0, true);
    triggerRebound(host);
  });
}
