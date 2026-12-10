import { createStore, type StoreApi } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createSeed, type SeedClock } from '@/data/seed';
import { applyChangeSet, type ChangeSet } from '@/domain/changes';
import { isCampusData } from '@/domain/demo';
import type { CampusData } from '@/domain/types';

export const CAMPUS_STORAGE_KEY = 'tla-demo-state';
export const CAMPUS_SCHEMA_VERSION = 1;

export interface CampusState {
  data: CampusData;
  /**
   * Set when persisted data could not be used and a fresh seed was loaded.
   * The UI shows it once and then clears it.
   */
  persistenceNotice: string | null;
  applyChanges: (changes: ChangeSet) => void;
  replaceData: (data: CampusData) => void;
  clearPersistenceNotice: () => void;
}

export type CampusStore = StoreApi<CampusState>;

interface PersistedShape {
  data?: unknown;
}

export interface CampusStoreOptions {
  clock: SeedClock;
  storage?: StateStorage;
}

/**
 * Creates the single normalized store that every persona reads and writes.
 *
 * Persistence rules
 * - Valid persisted data is always restored and never overwritten on load.
 * - Malformed JSON, structurally invalid data or an unknown schema version
 *   are replaced by a fresh seed, and a notice explains what happened.
 */
export function createCampusStore({ clock, storage }: CampusStoreOptions): CampusStore {
  const jsonStorage = createJSONStorage<PersistedShape>(() => storage ?? window.localStorage);

  const store = createStore<CampusState>()(
    persist(
      (set) => ({
        data: createSeed(clock),
        persistenceNotice: null,
        applyChanges: (changes) => set((state) => ({ data: applyChangeSet(state.data, changes) })),
        replaceData: (data) => set({ data }),
        clearPersistenceNotice: () => set({ persistenceNotice: null }),
      }),
      {
        name: CAMPUS_STORAGE_KEY,
        version: CAMPUS_SCHEMA_VERSION,
        storage: jsonStorage
          ? {
              getItem: (name) => {
                try {
                  return jsonStorage.getItem(name);
                } catch {
                  // Unparseable JSON: report as corrupt so merge() reseeds with a notice.
                  return { state: { data: '__corrupt__' }, version: CAMPUS_SCHEMA_VERSION };
                }
              },
              setItem: (name, value) => jsonStorage.setItem(name, value),
              removeItem: (name) => jsonStorage.removeItem(name),
            }
          : undefined,
        partialize: (state) => ({ data: state.data }),
        // Unknown older/newer versions are not migrated in the demo: reseed with a notice.
        migrate: () => ({ data: '__incompatible__' }),
        merge: (persisted, current) => {
          const candidate = (persisted as PersistedShape | undefined)?.data;
          if (candidate === undefined) return current;
          if (isCampusData(candidate)) return { ...current, data: candidate };
          return {
            ...current,
            persistenceNotice:
              candidate === '__incompatible__'
                ? 'Saved demo data was from an incompatible version, so fresh demo data was loaded.'
                : 'Saved demo data could not be read, so fresh demo data was loaded.',
          };
        },
      },
    ),
  );

  // Hydration with synchronous storage has completed at this point. Persist
  // the resulting state immediately so a first-run (or recovered) seed is
  // saved before any edit; otherwise a refresh on a later day would reseed.
  // Re-writing already-valid data stores identical content.
  store.setState((state) => ({ ...state }));
  return store;
}
