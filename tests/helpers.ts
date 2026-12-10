import type { StateStorage } from 'zustand/middleware';
import { createSeed, type SeedClock } from '@/data/seed';
import type { CommandContext } from '@/domain/changes';
import type { Actor } from '@/domain/types';

/** Wednesday 9 Dec 2026, 10:00 Toronto (EST, UTC−5). */
export const FIXED_NOW = new Date('2026-12-09T15:00:00.000Z');

export function fixedClock(iso: string | Date = FIXED_NOW): SeedClock {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return { now: () => new Date(date.getTime()) };
}

export function seedAt(iso: string | Date = FIXED_NOW) {
  return createSeed(fixedClock(iso));
}

export function memoryStorage(
  initial: Record<string, string> = {},
): StateStorage & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    dump: () => Object.fromEntries(map),
  };
}

export function testContext(actor: Actor, now: Date = FIXED_NOW): CommandContext {
  let n = 0;
  return { now, actor, newId: (prefix) => `${prefix}-test-${++n}` };
}

export const ADMIN: Actor = { role: 'admin', id: null };
