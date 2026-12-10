import { describe, expect, it } from 'vitest';
import { createCampusService } from '@/services/campusService';
import { createCampusStore } from '@/store/campusStore';
import { createPersonaStore } from '@/store/personaStore';
import { fixedClock, memoryStorage } from '../helpers';

const SOFIA = 'tch-sofia-martinez';
const DANIEL = 'tch-daniel-okafor';
const EMMA = 'stu-emma-wilson';
const DEMO = 'ses-emma-completion-demo';

function setup() {
  const storage = memoryStorage();
  const clock = fixedClock();
  const campusStore = createCampusStore({ clock, storage });
  const personaStore = createPersonaStore(storage);
  const service = createCampusService({ campusStore, personaStore, clock });
  return { storage, clock, campusStore, personaStore, service };
}

describe('campusService — Teacher Portal commands', () => {
  it('completes the demo lesson with homework and progress atomically, and persists it', async () => {
    const env = setup();
    env.personaStore.getState().setTeacher(SOFIA);
    const before = env.campusStore.getState().data;
    const result = await env.service.completeLesson({
      sessionId: DEMO,
      attendance: 'present',
      topicsCovered: 'Ordering food',
      lessonNotes: 'Great progress with restaurant vocabulary.',
      homework: { title: 'Menu practice', instructions: 'Write a short dialogue.', dueDate: '2026-12-15' },
      progress: {
        ratings: { speaking: 4, listening: 3, reading: 3, writing: 3 },
        note: 'More confident speaking.',
        nextGoal: 'Past tense',
      },
    });
    expect(result.ok).toBe(true);
    const data = env.campusStore.getState().data;
    expect(data.sessions[DEMO]).toMatchObject({ status: 'completed', attendance: 'present' });
    expect(data.sessions[DEMO]!.lessonNotes).toContain('Topics covered: Ordering food');
    expect(Object.keys(data.homework)).toHaveLength(Object.keys(before.homework).length + 1);
    expect(Object.keys(data.progressEntries)).toHaveLength(Object.keys(before.progressEntries).length + 1);
    // The reschedule demo session is untouched.
    expect(data.sessions['ses-emma-reschedule-demo']).toEqual(before.sessions['ses-emma-reschedule-demo']);

    // Refresh: a new store over the same storage sees the completion.
    const reloaded = createCampusStore({ clock: env.clock, storage: env.storage });
    expect(reloaded.getState().data.sessions[DEMO]!.status).toBe('completed');

    // Second submission is rejected and changes nothing.
    const after = env.campusStore.getState().data;
    const again = await env.service.completeLesson({
      sessionId: DEMO,
      attendance: 'present',
      topicsCovered: '',
      lessonNotes: 'Duplicate attempt',
      homework: null,
      progress: null,
    });
    expect(again).toMatchObject({ ok: false, error: { code: 'DUPLICATE' } });
    expect(env.campusStore.getState().data).toBe(after);
  });

  it('rejects another teacher completing Sofia’s lesson (state unchanged)', async () => {
    const env = setup();
    env.personaStore.getState().setTeacher(DANIEL);
    const before = env.campusStore.getState().data;
    const result = await env.service.completeLesson({
      sessionId: DEMO,
      attendance: 'present',
      topicsCovered: '',
      lessonNotes: 'Not my lesson',
      homework: null,
      progress: null,
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(env.campusStore.getState().data).toBe(before);
  });

  it('rejects teacher commands from admin and student personas', async () => {
    const env = setup();
    env.personaStore.getState().setRole('admin');
    expect(
      await env.service.reviewHomework({ homeworkId: 'hw-mei-review', feedback: 'Nice work', score: 90 }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    env.personaStore.getState().setStudent(EMMA);
    expect(await env.service.updateMyAvailability([])).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
  });

  it('only the owning teacher reviews homework', async () => {
    const env = setup();
    env.personaStore.getState().setTeacher(DANIEL);
    expect(
      await env.service.reviewHomework({ homeworkId: 'hw-mei-review', feedback: 'Nice work', score: 90 }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    env.personaStore.getState().setTeacher(SOFIA);
    const ok = await env.service.reviewHomework({
      homeworkId: 'hw-mei-review',
      feedback: 'Nice work',
      score: 90,
    });
    expect(ok.ok).toBe(true);
    expect(env.campusStore.getState().data.homework['hw-mei-review']).toMatchObject({
      status: 'reviewed',
      teacherFeedback: 'Nice work',
      score: 90,
    });
  });

  it('teacher availability changes that strand a booked lesson are rejected', async () => {
    const env = setup();
    env.personaStore.getState().setTeacher(SOFIA);
    const before = env.campusStore.getState().data;
    const weekdaysOnly = [1, 2, 3, 4, 5].map((d) => ({ weekday: d as 1, start: '09:00', end: '19:00' }));
    const result = await env.service.updateMyAvailability(weekdaysOnly);
    expect(result).toMatchObject({ ok: false, error: { code: 'OUTSIDE_AVAILABILITY' } });
    expect(env.campusStore.getState().data).toBe(before);
  });
});
