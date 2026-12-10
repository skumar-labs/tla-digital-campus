import { describe, expect, it } from 'vitest';
import { createSeed, SEED_IDS } from '@/data/seed';
import { notificationsFor } from '@/domain/access';
import { invoiceBalanceCents } from '@/domain/invoices';
import { studentLearningSummary } from '@/domain/learning';
import { teacherOverview, studentOverview } from '@/domain/metrics';
import { torontoWallTimeToUtcOrThrow } from '@/domain/time';
import { createCampusService } from '@/services/campusService';
import { createCampusStore } from '@/store/campusStore';
import { createPersonaStore } from '@/store/personaStore';
import { FIXED_NOW, fixedClock, memoryStorage } from '../helpers';

const EMMA = SEED_IDS.emma;
const DEMO = SEED_IDS.emmaRescheduleSession;
const SAT_2PM = torontoWallTimeToUtcOrThrow('2026-12-12', '14:00');

function setup() {
  const storage = memoryStorage();
  const clock = fixedClock();
  const campusStore = createCampusStore({ clock, storage });
  const personaStore = createPersonaStore(storage);
  const service = createCampusService({ campusStore, personaStore, clock });
  const data = () => campusStore.getState().data;
  return { storage, clock, campusStore, personaStore, service, data };
}

describe('campusService — Student Portal commands', () => {
  it('request → admin approval → both schedules updated, persisted across a reload', async () => {
    const env = setup();
    env.personaStore.getState().setStudent(EMMA);
    const original = env.data().sessions[DEMO]!;
    const requested = await env.service.requestReschedule({
      sessionId: DEMO,
      proposedStartsAtUtc: SAT_2PM,
      reason: 'Family lunch.',
    });
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;
    expect(env.data().sessions[DEMO]).toEqual(original);

    env.personaStore.getState().setRole('admin');
    const approved = await env.service.approveRequest({
      requestId: requested.value.value.id,
      note: '',
      allowOutsideAvailability: false,
    });
    expect(approved.ok).toBe(true);
    const reloaded = createCampusStore({ clock: env.clock, storage: env.storage }).getState().data;
    expect(reloaded.sessions[DEMO]!.startsAtUtc).toBe(SAT_2PM);
    expect(reloaded.rescheduleRequests[requested.value.value.id]!.status).toBe('approved');
    expect(studentOverview(reloaded, EMMA, FIXED_NOW).nextSession!.startsAtUtc).toBe(SAT_2PM);
    expect(
      teacherOverview(reloaded, SEED_IDS.sofia, FIXED_NOW).upcomingSessions.find((s) => s.id === DEMO)!
        .startsAtUtc,
    ).toBe(SAT_2PM);
    // The completion demo session is preserved.
    expect(reloaded.sessions[SEED_IDS.emmaCompletionSession]!.status).toBe('scheduled');
  });

  it('homework submission updates the teacher queue and the student summary', async () => {
    const env = setup();
    const before = teacherOverview(env.data(), SEED_IDS.sofia, FIXED_NOW).homeworkToReview;
    env.personaStore.getState().setStudent(EMMA);
    const result = await env.service.submitHomework({
      homeworkId: 'hw-emma-weekend',
      response: 'Voy a la playa.',
    });
    expect(result.ok).toBe(true);
    expect(teacherOverview(env.data(), SEED_IDS.sofia, FIXED_NOW).homeworkToReview).toBe(before + 1);
    expect(studentLearningSummary(env.data(), EMMA, FIXED_NOW).homework).toMatchObject({
      assigned: 0,
      submitted: 1,
    });

    env.personaStore.getState().setTeacher(SEED_IDS.sofia);
    expect(
      (
        await env.service.reviewHomework({
          homeworkId: 'hw-emma-weekend',
          feedback: '¡Bien hecho!',
          score: 88,
        })
      ).ok,
    ).toBe(true);
    env.personaStore.getState().setStudent(EMMA);
    expect(studentOverview(env.data(), EMMA, FIXED_NOW).latestFeedback).toEqual({
      title: 'Write about your weekend plans',
      feedback: '¡Bien hecho!',
    });
  });

  it('rejects student commands from other personas without changing state', async () => {
    const env = setup();
    const before = env.data();
    env.personaStore.getState().setRole('admin');
    expect(
      await env.service.requestReschedule({
        sessionId: DEMO,
        proposedStartsAtUtc: SAT_2PM,
        reason: 'Admin try',
      }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    env.personaStore.getState().setTeacher(SEED_IDS.sofia);
    expect(
      await env.service.submitHomework({ homeworkId: 'hw-emma-weekend', response: 'Teacher try' }),
    ).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    env.personaStore.getState().setStudent('stu-mei-chen');
    expect(
      await env.service.requestReschedule({
        sessionId: DEMO,
        proposedStartsAtUtc: SAT_2PM,
        reason: 'Not mine',
      }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(env.data()).toBe(before);
  });

  it('admin payments update the student balance; reminders reach only that student', async () => {
    const env = setup();
    env.personaStore.getState().setRole('admin');
    const invoice = () => env.data().invoices[SEED_IDS.emmaOpenInvoice]!;
    expect(
      (
        await env.service.recordPayment({
          invoiceId: SEED_IDS.emmaOpenInvoice,
          amountCents: 20_000,
          receivedDate: '2026-12-09',
          method: 'transfer',
          reference: 'Demo',
          clientRequestId: 'req-1',
        })
      ).ok,
    ).toBe(true);
    expect(invoiceBalanceCents(env.data(), invoice())).toBe(28_000);
    expect(studentOverview(env.data(), EMMA, FIXED_NOW).outstandingBalanceCents).toBe(28_000);

    expect((await env.service.sendPaymentReminder(SEED_IDS.reminderInvoice)).ok).toBe(true);
    const diego = notificationsFor(env.data(), { role: 'student', id: 'stu-diego-ramirez' });
    expect(diego.some((n) => n.title === 'Payment reminder' && n.simulated)).toBe(true);
    for (const other of [EMMA, 'stu-mei-chen']) {
      expect(
        notificationsFor(env.data(), { role: 'student', id: other }).some(
          (n) => n.title === 'Payment reminder',
        ),
      ).toBe(false);
    }
  });

  it('reset after changes in all three portals restores the seed and default personas', async () => {
    const env = setup();
    env.personaStore.getState().setStudent(EMMA);
    await env.service.requestReschedule({
      sessionId: DEMO,
      proposedStartsAtUtc: SAT_2PM,
      reason: 'Reset test',
    });
    await env.service.submitHomework({ homeworkId: 'hw-emma-weekend', response: 'Reset test response' });
    env.personaStore.getState().setTeacher(SEED_IDS.sofia);
    await env.service.completeLesson({
      sessionId: SEED_IDS.emmaCompletionSession,
      attendance: 'present',
      topicsCovered: '',
      lessonNotes: 'Reset test notes',
      homework: null,
      progress: null,
    });
    env.personaStore.getState().setRole('admin');
    await env.service.sendPaymentReminder(SEED_IDS.reminderInvoice);
    expect(env.data()).not.toEqual(createSeed(env.clock));

    expect((await env.service.resetDemo()).ok).toBe(true);
    expect(env.data()).toEqual(createSeed(env.clock));
    expect(env.personaStore.getState().role).toBeNull();
    const reloaded = createCampusStore({ clock: env.clock, storage: env.storage }).getState().data;
    expect(reloaded).toEqual(createSeed(env.clock));
  });
});
