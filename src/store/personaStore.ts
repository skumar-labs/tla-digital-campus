import { createStore, type StoreApi } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { DEFAULT_PERSONAS } from '@/data/seed';
import type { Actor, Role } from '@/domain/types';

export const PERSONA_STORAGE_KEY = 'tla-demo-persona';

/**
 * The demo persona switcher. This is a presentation device only; it is not
 * authentication and grants no real access.
 */
export interface PersonaState {
  role: Role | null;
  teacherId: string;
  studentId: string;
  setRole: (role: Role) => void;
  setTeacher: (teacherId: string) => void;
  setStudent: (studentId: string) => void;
  /** Demo sign-out: clears the selected persona only. Business data is untouched. */
  signOut: () => void;
  resetPersonas: () => void;
}

export type PersonaStore = StoreApi<PersonaState>;

export function createPersonaStore(storage?: StateStorage): PersonaStore {
  return createStore<PersonaState>()(
    persist(
      (set) => ({
        role: null,
        teacherId: DEFAULT_PERSONAS.teacherId,
        studentId: DEFAULT_PERSONAS.studentId,
        setRole: (role) => set({ role }),
        setTeacher: (teacherId) => set({ role: 'teacher', teacherId }),
        setStudent: (studentId) => set({ role: 'student', studentId }),
        signOut: () =>
          set({ role: null, teacherId: DEFAULT_PERSONAS.teacherId, studentId: DEFAULT_PERSONAS.studentId }),
        resetPersonas: () =>
          set({ role: null, teacherId: DEFAULT_PERSONAS.teacherId, studentId: DEFAULT_PERSONAS.studentId }),
      }),
      {
        name: PERSONA_STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(() => storage ?? window.localStorage),
        partialize: (s) => ({ role: s.role, teacherId: s.teacherId, studentId: s.studentId }),
        merge: (persisted, current) => {
          const p = persisted as Partial<PersonaState> | undefined;
          const roleOk =
            p?.role === null || p?.role === 'admin' || p?.role === 'teacher' || p?.role === 'student';
          if (!p || !roleOk || typeof p.teacherId !== 'string' || typeof p.studentId !== 'string')
            return current;
          return { ...current, role: p.role ?? null, teacherId: p.teacherId, studentId: p.studentId };
        },
      },
    ),
  );
}

export function actorOf(state: Pick<PersonaState, 'role' | 'teacherId' | 'studentId'>): Actor | null {
  switch (state.role) {
    case 'admin':
      return { role: 'admin', id: null };
    case 'teacher':
      return { role: 'teacher', id: state.teacherId };
    case 'student':
      return { role: 'student', id: state.studentId };
    default:
      return null;
  }
}
