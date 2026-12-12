/**
 * Deterministic Seeded PRNG (Mulberry32 + FNV-1a seed hash)
 * Zero Math.random() calls in engine simulation.
 */

export function hashSeed(seed: string | number): number {
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 0x9e3779b9;
}

export function createSeedString(): string {
  const now = Date.now();
  const perf =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? Math.floor(performance.now() * 1000)
      : 0;
  const mixed = ((now ^ (perf << 7)) >>> 0).toString(36).toUpperCase();
  return `RIO-${mixed.padStart(6, '0').slice(-6)}`;
}

export function nextRandom(rngState: number): { value: number; nextRngState: number } {
  const t0 = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(t0 ^ (t0 >>> 15), 1 | t0);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return {
    value,
    nextRngState: t0 >>> 0,
  };
}

export interface SeededRng {
  next: () => number;
  int: (maxExclusive: number) => number;
  range: (minInclusive: number, maxInclusive: number) => number;
  pick: <T>(items: readonly T[]) => T | undefined;
  id: (prefix: string) => string;
  state: () => number;
}

export function createRng(initialState: number): SeededRng {
  let cursor = (initialState >>> 0) || 1;

  const next = (): number => {
    const res = nextRandom(cursor);
    cursor = res.nextRngState;
    return res.value;
  };

  const int = (maxExclusive: number): number => {
    if (maxExclusive <= 0) return 0;
    return Math.floor(next() * maxExclusive);
  };

  const range = (minInclusive: number, maxInclusive: number): number => {
    if (maxInclusive <= minInclusive) return minInclusive;
    return minInclusive + int(maxInclusive - minInclusive + 1);
  };

  const pick = <T>(items: readonly T[]): T | undefined => {
    if (items.length === 0) return undefined;
    return items[int(items.length)];
  };

  const id = (prefix: string): string => {
    const token = Math.floor(next() * 0xffffffff)
      .toString(36)
      .padStart(6, '0')
      .slice(0, 7);
    return `${prefix}-${token}`;
  };

  const state = (): number => cursor >>> 0;

  return { next, int, range, pick, id, state };
}
