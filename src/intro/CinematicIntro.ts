import { subscribeLang, t } from '../i18n/index.ts';

export const INTRO_STORAGE_KEY = 'haisen-intro-seen-v1';

export interface CinematicIntroOptions {
  onBeforeShowroom?: () => void;
  onShowroomReveal?: () => void;
  onComplete?: () => void;
}

export class CinematicIntro {
  private overlay: HTMLElement | null;
  private skipBtn: HTMLButtonElement | null;
  private options: CinematicIntroOptions;

  private timers: number[] = [];
  private active = false;
  private reducedMotion = false;
  private lastFocusedEl: HTMLElement | null = null;

  constructor(options: CinematicIntroOptions = {}) {
    this.options = options;
    this.overlay = document.getElementById('cinema-intro');
    this.skipBtn = document.getElementById('ci-skip') as HTMLButtonElement | null;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.bindEvents();
    this.syncText();
    subscribeLang(() => this.syncText());
  }

  public syncText() {
    if (this.overlay) {
      this.overlay.setAttribute('aria-label', t('intro.aria'));
      const eyebrow = this.overlay.querySelector('.ci-eyebrow');
      if (eyebrow) eyebrow.textContent = t('intro.eyebrow');
      const tagline = this.overlay.querySelector('.ci-tagline');
      if (tagline) tagline.textContent = t('intro.tagline');
    }
    if (this.skipBtn) {
      this.skipBtn.setAttribute('aria-label', t('intro.skip'));
      const span = this.skipBtn.querySelector('span');
      if (span) span.textContent = t('intro.skip');
    }
  }

  public hasSeen(): boolean {
    try {
      return localStorage.getItem(INTRO_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  public markSeen() {
    try {
      localStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore storage availability errors
    }
  }

  public shouldAutoPlay(): boolean {
    return Boolean(this.overlay) && !this.reducedMotion && !this.hasSeen();
  }

  public isActive(): boolean {
    return this.active;
  }

  public start(manualReplay = false) {
    const overlay = this.overlay;
    if (!overlay) {
      document.documentElement.classList.remove('intro-pending', 'intro-active');
      this.options.onShowroomReveal?.();
      this.options.onComplete?.();
      return;
    }

    this.clearTimers();
    this.active = true;
    this.lastFocusedEl =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (manualReplay && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    this.options.onBeforeShowroom?.();

    const minimalMotion = this.reducedMotion;
    overlay.dataset.reduced = minimalMotion ? 'true' : 'false';
    overlay.dataset.phase = 'dark';
    overlay.hidden = false;

    document.documentElement.classList.remove('intro-pending');
    document.documentElement.classList.add('intro-active');

    // Move keyboard focus safely into the intro dialog for screen readers and Tab navigation
    requestAnimationFrame(() => {
      if (this.active) {
        overlay.focus({ preventScroll: true });
      }
    });

    if (minimalMotion) {
      // Gentle minimal-motion cross-dissolve when replayed under reduced motion
      this.schedule(() => {
        if (!this.active) return;
        overlay.dataset.phase = 'reveal';
      }, 40);

      this.schedule(() => {
        if (!this.active) return;
        overlay.dataset.phase = 'doors';
        this.options.onShowroomReveal?.();
      }, 1350);

      this.schedule(() => {
        this.finish();
      }, 1900);
      return;
    }

    // Standard ~4.2s luxury showroom sequence:
    // 1. Dark screen -> ambient lighting sweep & HAISEN emblem reveal
    this.schedule(() => {
      if (!this.active) return;
      overlay.dataset.phase = 'reveal';
    }, 60);

    // 2. Emblem gently yields as doorway seam illuminates
    this.schedule(() => {
      if (!this.active) return;
      overlay.dataset.phase = 'emblem-out';
    }, 2500);

    // 3. Monolith showroom doors glide open & six male models enter into view
    this.schedule(() => {
      if (!this.active) return;
      overlay.dataset.phase = 'doors';
      this.options.onShowroomReveal?.();
    }, 2950);

    // 4. Clean exit into full interactive showroom
    this.schedule(() => {
      this.finish();
    }, 4200);
  }

  public skip() {
    if (!this.active || !this.overlay) return;
    this.clearTimers();
    this.markSeen();
    this.overlay.dataset.phase = 'skipping';
    this.options.onShowroomReveal?.();

    this.schedule(() => {
      this.finish();
    }, 280);
  }

  private finish() {
    this.clearTimers();
    this.markSeen();
    this.active = false;

    if (this.overlay) {
      this.overlay.dataset.phase = 'done';
      this.overlay.hidden = true;
    }

    document.documentElement.classList.remove('intro-pending', 'intro-active');
    this.options.onShowroomReveal?.();
    this.options.onComplete?.();

    if (this.lastFocusedEl && document.contains(this.lastFocusedEl)) {
      this.lastFocusedEl.focus({ preventScroll: true });
    }
    this.lastFocusedEl = null;
  }

  private schedule(fn: () => void, ms: number) {
    const id = window.setTimeout(fn, ms);
    this.timers.push(id);
  }

  private clearTimers() {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
  }

  private bindEvents() {
    this.skipBtn?.addEventListener('click', () => {
      this.skip();
    });

    document.addEventListener('keydown', (e) => {
      if (this.active && e.key === 'Escape') {
        e.preventDefault();
        this.skip();
      }
    });

    document.addEventListener('click', (e) => {
      const tgt = e.target instanceof Element ? e.target.closest('[data-replay-intro]') : null;
      if (!tgt) return;
      e.preventDefault();
      this.start(true);
    });
  }
}
