import { describe, expect, it, vi } from 'vitest';
import { createSeed, DEFAULT_PERSONAS } from '@/data/seed';
import { createCampusService } from '@/services/campusService';
import { CAMPUS_SCHEMA_VERSION, CAMPUS_STORAGE_KEY, createCampusStore } from '@/store/campusStore';
import { createPersonaStore, PERSONA_STORAGE_KEY } from '@/store/personaStore';
import { fixedClock, memoryStorage } from '../helpers';

const clock = fixedClock();

function persistedData(storage: ReturnType<typeof memoryStorage>) {
  const raw = storage.dump()[CAMPUS_STORAGE_KEY];
  return raw ? (JSON.parse(raw) as { state: { data: unknown }; version: number }) : null;
}

describe('campus store initialisation and persistence', () => {
  it('seeds on first run and writes versioned data to storage', () => {
    const storage = memoryStorage();
    const store = createCampusStore({ clock, storage });
    expect(store.getState().data).toEqual(createSeed(clock));
    expect(store.getState().persistenceNotice).toBeNull();
    const saved = persistedData(storage);
    expect(saved?.version).toBe(CAMPUS_SCHEMA_VERSION);
    expect(saved?.state.data).toEqual(createSeed(clock));
  });

  it('restores valid persisted data on refresh and never overwrites it with a new seed', () => {
    const storage = memoryStorage();
    const first = createCampusStore({ clock, storage });
    const student = first.getState().data.students['stu-emma-wilson']!;
    first.getState().applyChanges({ students: [{ ...student, goals: 'Changed during the demo' }] });

    // A "refresh" three days later must not reseed.
    const later = fixedClock('2026-12-12T15:00:00Z');
    const second = createCampusStore({ clock: later, storage });
    expect(second.getState().data.students['stu-emma-wilson']!.goals).toBe('Changed during the demo');
    expect(second.getState().data.settings.seedReferenceDate).toBe('2026-12-09');
    expect(second.getState().persistenceNotice).toBeNull();
  });

  it('replaces malformed JSON with a fresh seed and explains why', () => {
    const storage = memoryStorage({ [CAMPUS_STORAGE_KEY]: '{not json' });
    const store = createCampusStore({ clock, storage });
    expect(store.getState().data).toEqual(createSeed(clock));
    expect(store.getState().persistenceNotice).toMatch(/could not be read/);
    expect(persistedData(storage)?.state.data).toEqual(createSeed(clock));
  });

  it('replaces structurally invalid data with a fresh seed', () => {
    const bad = JSON.stringify({ state: { data: { students: 'oops' } }, version: CAMPUS_SCHEMA_VERSION });
    const store = createCampusStore({ clock, storage: memoryStorage({ [CAMPUS_STORAGE_KEY]: bad }) });
    expect(store.getState().data).toEqual(createSeed(clock));
    expect(store.getState().persistenceNotice).toMatch(/could not be read/);
  });

  it('replaces data from an incompatible schema version with a fresh seed', () => {
    const old = JSON.stringify({
      state: { data: createSeed(fixedClock('2026-01-05T15:00:00Z')) },
      version: 0,
    });
    const store = createCampusStore({ clock, storage: memoryStorage({ [CAMPUS_STORAGE_KEY]: old }) });
    expect(store.getState().data.settings.seedReferenceDate).toBe('2026-12-09');
    expect(store.getState().persistenceNotice).toMatch(/incompatible version/);
  });

  it('applies a multi-entity change set in one store update (atomic)', () => {
    const store = createCampusStore({ clock, storage: memoryStorage() });
    const listener = vi.fn();
    store.subscribe(listener);
    const { data } = store.getState();
    const session = data.sessions['ses-emma-completion-demo']!;
    const notification = Object.values(data.notifications)[0]!;
    store.getState().applyChanges({
      sessions: [{ ...session, status: 'completed' }],
      notifications: [{ ...notification, readAtUtc: '2026-12-09T15:00:00.000Z' }],
    });
    expect(listener).toHaveBeenCalledTimes(1);
    const next = store.getState().data;
    expect(next.sessions[session.id]!.status).toBe('completed');
    expect(next.notifications[notification.id]!.readAtUtc).not.toBeNull();
    // Untouched collections keep their identity (cheap re-renders).
    expect(next.students).toBe(data.students);
  });
});

describe('persona store', () => {
  it('persists role and identity across reloads', () => {
    const storage = memoryStorage();
    const a = createPersonaStore(storage);
    a.getState().setStudent('stu-mei-chen');
    const b = createPersonaStore(storage);
    expect(b.getState()).toMatchObject({
      role: 'student',
      studentId: 'stu-mei-chen',
      teacherId: DEFAULT_PERSONAS.teacherId,
    });
  });

  it('falls back to defaults when persisted persona data is invalid', () => {
    const storage = memoryStorage({
      [PERSONA_STORAGE_KEY]: JSON.stringify({ state: { role: 'owner', teacherId: 5 }, version: 1 }),
    });
    expect(createPersonaStore(storage).getState()).toMatchObject({ role: null, ...DEFAULT_PERSONAS });
  });

  it('switching persona does not touch campus data', () => {
    const storage = memoryStorage();
    const campus = createCampusStore({ clock, storage });
    const persona = createPersonaStore(storage);
    const before = campus.getState().data;
    persona.getState().setRole('admin');
    persona.getState().setTeacher('tch-camille-tremblay');
    persona.getState().setStudent('stu-arjun-mehta');
    expect(campus.getState().data).toBe(before);
  });
});

describe('demo reset', () => {
  it('restores the deterministic seed, clears all changes and activity, and resets personas', async () => {
    const storage = memoryStorage();
    const campusStore = createCampusStore({ clock, storage });
    const personaStore = createPersonaStore(storage);
    const service = createCampusService({ campusStore, personaStore, clock });

    personaStore.getState().setStudent('stu-kwame-asante');
    await service.markAllNotificationsRead();
    const emma = campusStore.getState().data.students['stu-emma-wilson']!;
    campusStore.getState().applyChanges({
      students: [{ ...emma, goals: 'edited' }],
      activity: [
        {
          id: 'act-x',
          actor: { role: 'admin', id: null },
          entity: 'demo',
          entityId: null,
          action: 'x',
          summary: 'x',
          atUtc: clock.now().toISOString(),
        },
      ],
    });

    const result = await service.resetDemo();
    expect(result.ok).toBe(true);
    expect(campusStore.getState().data).toEqual(createSeed(clock));
    expect(campusStore.getState().data.activity['act-x']).toBeUndefined();
    expect(personaStore.getState()).toMatchObject({ role: null, ...DEFAULT_PERSONAS });
    expect(persistedData(storage)?.state.data).toEqual(createSeed(clock));
  });
});
