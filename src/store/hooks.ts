import { createContext, useContext, useMemo } from 'react';
import { useStore } from 'zustand';
import type { SeedClock } from '@/data/seed';
import type { Actor, CampusData } from '@/domain/types';
import type { CampusService } from '@/services/campusService';
import type { CampusState, CampusStore } from './campusStore';
import { actorOf, type PersonaState, type PersonaStore } from './personaStore';

export interface CampusContextValue {
  campusStore: CampusStore;
  personaStore: PersonaStore;
  service: CampusService;
  clock: SeedClock;
}

export const CampusContext = createContext<CampusContextValue | null>(null);

function useCampusContext(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('CampusProvider is missing');
  return ctx;
}

/** Selects from campus state. Return stable references (or memoise derived values with useMemo). */
export function useCampusState<T>(selector: (state: CampusState) => T): T {
  return useStore(useCampusContext().campusStore, selector);
}

export function useCampusData(): CampusData {
  return useCampusState((s) => s.data);
}

export function usePersona<T>(selector: (state: PersonaState) => T): T {
  return useStore(useCampusContext().personaStore, selector);
}

export function useActor(): Actor | null {
  const role = usePersona((s) => s.role);
  const teacherId = usePersona((s) => s.teacherId);
  const studentId = usePersona((s) => s.studentId);
  return useMemo(() => actorOf({ role, teacherId, studentId }), [role, teacherId, studentId]);
}

export function useCampusService(): CampusService {
  return useCampusContext().service;
}

export function useClock(): SeedClock {
  return useCampusContext().clock;
}

/**
 * Current instant from the injected clock, kept referentially stable within
 * a minute so it can be a memo dependency. Updates on the next render after
 * the minute changes (screens re-render on any data change).
 */
export function useNow(): Date {
  const clock = useCampusContext().clock;
  const current = clock.now();
  const minute = Math.floor(current.getTime() / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by minute on purpose
  return useMemo(() => current, [minute]);
}
