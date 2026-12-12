export type SoundCategory = 'ui' | 'combat' | 'cash';

export type SoundCategorySettings = Record<SoundCategory, boolean>;

const MUTED_STORAGE_KEY = 'rei_submundo_muted';
const CATEGORIES_STORAGE_KEY = 'rei_submundo_sound_cats_v1';

class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private categories: SoundCategorySettings = {
    ui: true,
    combat: true,
    cash: true,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(MUTED_STORAGE_KEY);
        this.muted = saved === 'true';
        const rawCats = window.localStorage.getItem(CATEGORIES_STORAGE_KEY);
        if (rawCats) {
          const parsed = JSON.parse(rawCats) as Partial<SoundCategorySettings>;
          this.categories = {
            ui: parsed.ui !== false,
            combat: parsed.combat !== false,
            cash: parsed.cash !== false,
          };
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  private getContext(category: SoundCategory): AudioContext | null {
    if (this.muted || !this.categories[category] || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getCategorySettings(): SoundCategorySettings {
    return { ...this.categories };
  }

  public setCategoryEnabled(category: SoundCategory, enabled: boolean): SoundCategorySettings {
    this.categories = {
      ...this.categories,
      [category]: enabled,
    };
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(this.categories));
      } catch {
        // ignore
      }
    }
    if (enabled && !this.muted && category === 'ui') {
      this.playClick();
    }
    return this.getCategorySettings();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTED_STORAGE_KEY, String(this.muted));
      } catch {
        // ignore
      }
    }
    if (!this.muted && this.categories.ui) {
      this.playClick();
    }
    return this.muted;
  }

  public playClick(): void {
    const ctx = this.getContext('ui');
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playCash(): void {
    const ctx = this.getContext('cash');
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.07, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.15);
    });
  }

  public playCombat(won: boolean): void {
    const ctx = this.getContext('combat');
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = won ? [220, 330, 440] : [260, 195, 130];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = won ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.05, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.18);
    });
  }

  public playAlert(): void {
    const ctx = this.getContext('combat');
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(420, now + 0.18);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playVictory(): void {
    const ctx = this.getContext('cash');
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.08, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.38);
    });
  }
}

export const soundFx = new SoundEffects();
