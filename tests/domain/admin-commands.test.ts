import { describe, expect, it } from 'vitest';
import { applyChangeSet, type CommandOutcome } from '@/domain/changes';
import { createStudent, updateStudent, type StudentInput } from '@/domain/students';
import { createTeacher, teacherToInput, updateTeacher, validateAvailabilityWindows } from '@/domain/teachers';
import { courseToInput, createCourse, setCourseArchived, updateCourse } from '@/domain/courses';
import {
  CANCELLED_REQUEST_NOTE,
  RESCHEDULED_REQUEST_NOTE,
  cancelSession,
  planSessions,
  rescheduleSessionByAdmin,
  scheduleSessions,
  type ScheduleInput,
} from '@/domain/sessions';
import {
  approveRescheduleRequest,
  checkRescheduleProposal,
  declineRescheduleRequest,
} from '@/domain/reschedule';
import { createInvoice, nextInvoiceReference, recordPayment, sendPaymentReminder } from '@/domain/billing';
import { invoiceBalanceCents, invoiceStatus, type PaymentInput } from '@/domain/invoices';
import { createEnrolment, type EnrolmentInput } from '@/domain/enrolment';
import { adminMetrics, studentOverview, teacherOverview } from '@/domain/metrics';
import type { Result } from '@/domain/result';
import { torontoDateOf, torontoTimeOf } from '@/domain/time';
import type { CampusData } from '@/domain/types';
import { SEED_IDS } from '@/data/seed';
import { ADMIN, FIXED_NOW, seedAt, testContext } from '../helpers';

// FIXED_NOW = Wed 2026-12-09 10:00 Toronto. Seed: Sofia/Emma Sat 12-12 12:00,
// Liam Thu 12-17 12:00, Arjun Mon 12-14 12:00 (pending → Tue 12-15 14:00).
// One context so generated IDs never collide across chained commands.
const adminCtx = testContext(ADMIN);
const ctx = () => adminCtx;
const SOFIA_TEACHER = { role: 'teacher' as const, id: SEED_IDS.sofia };

function apply<T>(
  data: CampusData,
  result: Result<CommandOutcome<T>>,
): { data: CampusData; value: T; message: string } {
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}: ${result.error.message}`);
  return {
    data: applyChangeSet(data, result.value.changes),
    value: result.value.value,
    message: result.value.message,
  };
}

const newStudent: StudentInput = {
  firstName: 'Zara',
  lastName: 'Okonkwo',
  email: 'zara.okonkwo@example.com',
  goals: 'Prepare for CELPIP.',
  status: 'active',
};

describe('students', () => {
  it('registers a student and records activity', () => {
    const data = seedAt();
    const { data: next, value } = apply(data, createStudent(data, ctx(), newStudent));
    expect(next.students[value.id]).toMatchObject({ firstName: 'Zara', status: 'active' });
    expect(Object.values(next.activity).some((a) => a.entityId === value.id)).toBe(true);
    expect(adminMetrics(next, FIXED_NOW).activeStudents).toBe(
      adminMetrics(data, FIXED_NOW).activeStudents + 1,
    );
  });

  it('rejects duplicate (case-insensitive) and invalid e-mails', () => {
    const data = seedAt();
    expect(createStudent(data, ctx(), { ...newStudent, email: ' Emma.Wilson@EXAMPLE.com ' })).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
    expect(createStudent(data, ctx(), { ...newStudent, email: 'not-an-email' })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(createStudent(data, ctx(), { ...newStudent, firstName: '  ' })).toMatchObject({ ok: false });
  });

  it('only the admin persona can register or edit', () => {
    const data = seedAt();
    expect(createStudent(data, testContext(SOFIA_TEACHER), newStudent)).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
  });

  it('edits a profile but keeps own e-mail allowed', () => {
    const data = seedAt();
    const emma = data.students[SEED_IDS.emma]!;
    const { value } = apply(
      data,
      updateStudent(data, ctx(), emma.id, {
        ...emma,
        goals: 'Order dinner in Spanish.',
        email: emma.email.toUpperCase(),
      }),
    );
    expect(value.goals).toBe('Order dinner in Spanish.');
    expect(value.email).toBe(emma.email);
  });

  it('blocks leaving active status while future classes exist, listing them', () => {
    const data = seedAt();
    const emma = data.students[SEED_IDS.emma]!;
    const result = updateStudent(data, ctx(), emma.id, { ...emma, status: 'paused' });
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION' } });
    if (!result.ok) expect(result.error.details?.length).toBeGreaterThan(0);
  });

  it('allows a status change when no future classes exist', () => {
    const data = seedAt();
    const noah = data.students['stu-noah-bergstrom']!;
    const { value } = apply(data, updateStudent(data, ctx(), noah.id, { ...noah, status: 'active' }));
    expect(value.status).toBe('active');
  });
});

describe('teachers', () => {
  it('validates availability windows: start before end, no overlaps, touching allowed', () => {
    expect(validateAvailabilityWindows([{ weekday: 1, start: '10:00', end: '09:00' }]).ok).toBe(false);
    expect(
      validateAvailabilityWindows([
        { weekday: 1, start: '09:00', end: '12:00' },
        { weekday: 1, start: '11:00', end: '14:00' },
      ]),
    ).toMatchObject({ ok: false, error: { message: 'Availability windows overlap.' } });
    expect(
      validateAvailabilityWindows([
        { weekday: 1, start: '09:00', end: '12:00' },
        { weekday: 1, start: '12:00', end: '14:00' },
        { weekday: 2, start: '11:00', end: '14:00' },
      ]).ok,
    ).toBe(true);
  });

  it('adds a teacher with languages and availability', () => {
    const data = seedAt();
    const { data: next, value } = apply(
      data,
      createTeacher(data, ctx(), {
        firstName: 'Ines',
        lastName: 'Duarte',
        email: 'ines.duarte@example.com',
        languages: ['spanish', 'english'],
        bio: 'DELE examiner training.',
        status: 'active',
        availability: [{ weekday: 2, start: '09:00', end: '13:00' }],
      }),
    );
    expect(next.teachers[value.id]?.availability).toHaveLength(1);
    expect(value.languages).toEqual(['spanish', 'english']);
  });

  it('rejects a duplicate teacher e-mail and an empty language list', () => {
    const data = seedAt();
    const base = teacherToInput(data.teachers[SEED_IDS.sofia]!);
    expect(createTeacher(data, ctx(), base)).toMatchObject({ ok: false, error: { code: 'DUPLICATE' } });
    expect(createTeacher(data, ctx(), { ...base, email: 'x@example.com', languages: [] })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
  });

  it('blocks deactivation while future classes exist, listing them', () => {
    const data = seedAt();
    const input = { ...teacherToInput(data.teachers[SEED_IDS.sofia]!), status: 'inactive' as const };
    const result = updateTeacher(data, ctx(), SEED_IDS.sofia, input);
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION' } });
    if (!result.ok) expect(result.error.details?.some((d) => d.includes('Emma Wilson'))).toBe(true);
  });

  it('blocks availability that would leave a future class outside working hours', () => {
    const data = seedAt();
    const input = teacherToInput(data.teachers[SEED_IDS.sofia]!);
    // Emma's class is Saturday 12:00; remove Saturday.
    const result = updateTeacher(data, ctx(), SEED_IDS.sofia, {
      ...input,
      availability: input.availability.filter((w) => w.weekday !== 6),
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'OUTSIDE_AVAILABILITY' } });
    if (!result.ok) expect(result.error.details).toHaveLength(2); // Sat 12-12 and 12-19
  });

  it('accepts an availability change that keeps every class covered', () => {
    const data = seedAt();
    const input = teacherToInput(data.teachers[SEED_IDS.sofia]!);
    const { value } = apply(
      data,
      updateTeacher(data, ctx(), SEED_IDS.sofia, {
        ...input,
        availability: input.availability.map((w) => (w.weekday === 6 ? { ...w, end: '14:00' } : w)),
      }),
    );
    expect(value.availability.find((w) => w.weekday === 6)?.end).toBe('14:00');
  });

  it('blocks removing a language that future classes need', () => {
    const data = seedAt();
    const camille = teacherToInput(data.teachers['tch-camille-tremblay']!);
    const result = updateTeacher(data, ctx(), 'tch-camille-tremblay', { ...camille, languages: ['french'] });
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION' } });
  });
});

describe('courses', () => {
  it('adds a course and rejects a duplicate name', () => {
    const data = seedAt();
    const input = {
      name: 'French Conversation A1',
      language: 'french' as const,
      category: 'fluency' as const,
      format: 'online' as const,
      level: 'A1',
      durationMinutes: 60,
      description: 'Everyday French.',
    };
    const { data: next } = apply(data, createCourse(data, ctx(), input));
    expect(createCourse(next, ctx(), { ...input, name: 'french conversation a1' })).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
  });

  it('archives without touching enrolments or classes and blocks new enrolments', () => {
    const data = seedAt();
    const { data: next } = apply(data, setCourseArchived(data, ctx(), 'crs-es-a1', true));
    expect(next.courses['crs-es-a1']?.status).toBe('archived');
    expect(next.enrolments).toBe(data.enrolments);
    expect(next.sessions).toBe(data.sessions);
    expect(
      createEnrolment(next, ctx(), {
        studentId: 'stu-aisha-rahman',
        courseId: 'crs-es-a1',
        teacherId: SEED_IDS.sofia,
        startDate: '2026-12-14',
        agreedFeeCents: 0,
        schedule: null,
        invoice: null,
      }),
    ).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    // Restore.
    expect(setCourseArchived(next, ctx(), 'crs-es-a1', false).ok).toBe(true);
  });

  it('rejects edits that would make existing classes inconsistent', () => {
    const data = seedAt();
    const a1 = courseToInput(data.courses['crs-es-a1']!);
    expect(updateCourse(data, ctx(), 'crs-es-a1', { ...a1, durationMinutes: 90 })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
    expect(updateCourse(data, ctx(), 'crs-es-a1', { ...a1, language: 'french' })).toMatchObject({
      ok: false,
    });
    // Mei has an in-person A2 class coming up.
    const a2 = courseToInput(data.courses['crs-es-a2']!);
    expect(updateCourse(data, ctx(), 'crs-es-a2', { ...a2, format: 'online' })).toMatchObject({ ok: false });
    // A description edit is fine.
    expect(updateCourse(data, ctx(), 'crs-es-a1', { ...a1, description: 'Updated.' }).ok).toBe(true);
  });
});

describe('scheduling classes', () => {
  const base: ScheduleInput = {
    enrolmentId: SEED_IDS.emmaEnrolment,
    startDate: '2026-12-13',
    time: '15:00',
    count: 1,
    mode: 'online',
    allowOutsideAvailability: false,
  };

  it('schedules a one-time class with notifications to both parties', () => {
    const data = seedAt();
    const { data: next, value } = apply(data, scheduleSessions(data, ctx(), base));
    expect(value).toHaveLength(1);
    const session = next.sessions[value[0]!.id]!;
    expect(torontoTimeOf(session.startsAtUtc)).toBe('15:00');
    expect(session.seriesId).toBeNull();
    expect(session.meetingReference).toMatch(/^TLA-ROOM-/);
    const recipients = Object.values(next.notifications)
      .filter((n) => !data.notifications[n.id])
      .map((n) => n.recipientId);
    expect(recipients.sort()).toEqual([SEED_IDS.emma, SEED_IDS.sofia].sort());
    expect(
      studentOverview(next, SEED_IDS.emma, FIXED_NOW).upcomingSessions.some((s) => s.id === session.id),
    ).toBe(true);
  });

  it('schedules a weekly series at the same Toronto time', () => {
    const data = seedAt();
    const { value } = apply(
      data,
      scheduleSessions(data, ctx(), { ...base, startDate: '2026-12-14', time: '10:00', count: 4 }),
    );
    expect(value).toHaveLength(4);
    expect(new Set(value.map((s) => s.seriesId)).size).toBe(1);
    expect(value[0]!.seriesId).not.toBeNull();
    expect(value.map((s) => torontoDateOf(s.startsAtUtc))).toEqual([
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
      '2027-01-04',
    ]);
    expect(value.every((s) => torontoTimeOf(s.startsAtUtc) === '10:00')).toBe(true);
  });

  it('blocks double-booking a student or a teacher', () => {
    const data = seedAt();
    // Emma already has Sat 12:00.
    expect(scheduleSessions(data, ctx(), { ...base, startDate: '2026-12-12', time: '12:00' })).toMatchObject({
      ok: false,
      error: { code: 'CONFLICT' },
    });
    // Liam with Sofia at the same time: teacher conflict.
    expect(
      scheduleSessions(data, ctx(), {
        ...base,
        enrolmentId: 'enr-liam-es-a1',
        startDate: '2026-12-12',
        time: '12:30',
      }),
    ).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
  });

  it('requires an explicit override outside availability, and the override never bypasses conflicts', () => {
    const data = seedAt();
    const outside = { ...base, startDate: '2026-12-13', time: '09:00' }; // Sofia's Sunday starts at 11:00
    expect(scheduleSessions(data, ctx(), outside)).toMatchObject({
      ok: false,
      error: { code: 'OUTSIDE_AVAILABILITY' },
    });
    const { message } = apply(
      data,
      scheduleSessions(data, ctx(), { ...outside, allowOutsideAvailability: true }),
    );
    expect(message).toMatch(/outside/);
    expect(
      scheduleSessions(data, ctx(), {
        ...base,
        startDate: '2026-12-12',
        time: '12:00',
        allowOutsideAvailability: true,
      }),
    ).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
  });

  it('rejects a recurring batch atomically and identifies the conflicting dates', () => {
    const data = seedAt();
    const input = {
      ...base,
      enrolmentId: 'enr-liam-es-a1',
      startDate: '2026-12-10',
      time: '12:00',
      count: 3,
    };
    const plan = planSessions(data, input, FIXED_NOW);
    expect(plan.ok && plan.value.map((p) => p.status)).toEqual(['ok', 'blocked', 'ok']);
    const result = scheduleSessions(data, ctx(), input);
    expect(result).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    if (!result.ok) expect(result.error.details).toEqual([expect.stringContaining('2026-12-17')]);
  });

  it('rejects classes in the past or before the enrolment start', () => {
    const data = seedAt();
    expect(scheduleSessions(data, ctx(), { ...base, startDate: '2026-12-09', time: '09:00' })).toMatchObject({
      ok: false,
    });
    expect(scheduleSessions(data, ctx(), { ...base, startDate: '2026-01-01' })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
  });
});

describe('cancelling and moving classes', () => {
  it('cancels with a reason and auto-declines the pending request', () => {
    const data = seedAt();
    expect(cancelSession(data, ctx(), 'ses-arjun-03', '')).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    const { data: next, message } = apply(
      data,
      cancelSession(data, ctx(), 'ses-arjun-03', 'Teacher unavailable'),
    );
    expect(next.sessions['ses-arjun-03']).toMatchObject({
      status: 'cancelled',
      cancellationReason: 'Teacher unavailable',
    });
    expect(next.rescheduleRequests[SEED_IDS.pendingRequest]).toMatchObject({
      status: 'declined',
      decisionNote: CANCELLED_REQUEST_NOTE,
    });
    expect(message).toMatch(/declined automatically/);
    expect(adminMetrics(next, FIXED_NOW).pendingRequests).toBe(0);
  });

  it('refuses to cancel completed or already-started classes', () => {
    const data = seedAt();
    expect(cancelSession(data, ctx(), 'ses-emma-01', 'oops')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
    expect(cancelSession(data, ctx(), SEED_IDS.emmaCompletionSession, 'oops')).toMatchObject({ ok: false });
  });

  it('moves a class directly, keeping its ID and closing pending requests', () => {
    const data = seedAt();
    const { data: next, value } = apply(
      data,
      rescheduleSessionByAdmin(data, ctx(), {
        sessionId: 'ses-arjun-03',
        date: '2026-12-14',
        time: '15:00',
        mode: 'online',
        allowOutsideAvailability: false,
      }),
    );
    expect(value.id).toBe('ses-arjun-03');
    expect(torontoTimeOf(next.sessions['ses-arjun-03']!.startsAtUtc)).toBe('15:00');
    expect(next.rescheduleRequests[SEED_IDS.pendingRequest]?.decisionNote).toBe(RESCHEDULED_REQUEST_NOTE);
  });

  it('blocks a direct move into a conflict', () => {
    const data = seedAt();
    expect(
      rescheduleSessionByAdmin(data, ctx(), {
        sessionId: SEED_IDS.emmaRescheduleSession,
        date: '2026-12-15',
        time: '12:00', // Sofia teaches Aisha
        mode: 'online',
        allowOutsideAvailability: true,
      }),
    ).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
  });
});

describe('reschedule requests', () => {
  it('approves Arjun’s request: same session ID moves, notifications to both', () => {
    const data = seedAt();
    const request = data.rescheduleRequests[SEED_IDS.pendingRequest]!;
    const { data: next, value } = apply(
      data,
      approveRescheduleRequest(data, ctx(), {
        requestId: request.id,
        note: 'See you then',
        allowOutsideAvailability: false,
      }),
    );
    expect(value.id).toBe(request.sessionId);
    expect(next.sessions[request.sessionId]?.startsAtUtc).toBe(request.proposedStartsAtUtc);
    expect(next.rescheduleRequests[request.id]).toMatchObject({
      status: 'approved',
      decisionNote: 'See you then',
    });
    expect(Object.keys(next.sessions)).toHaveLength(Object.keys(data.sessions).length);
    const titles = Object.values(next.notifications)
      .filter((n) => !data.notifications[n.id])
      .map((n) => n.title);
    expect(titles).toEqual(expect.arrayContaining(['Reschedule approved', 'Class rescheduled']));
    // A second approval is rejected.
    expect(
      approveRescheduleRequest(next, ctx(), {
        requestId: request.id,
        note: '',
        allowOutsideAvailability: false,
      }),
    ).toMatchObject({ ok: false, error: { code: 'INVALID_TRANSITION' } });
  });

  it('approving one request declines another pending request for the same class', () => {
    const data = seedAt();
    const request = data.rescheduleRequests[SEED_IDS.pendingRequest]!;
    const sibling = { ...request, id: 'rr-test-sibling' };
    const withSibling = {
      ...data,
      rescheduleRequests: { ...data.rescheduleRequests, [sibling.id]: sibling },
    };
    const { data: next } = apply(
      withSibling,
      approveRescheduleRequest(withSibling, ctx(), {
        requestId: request.id,
        note: '',
        allowOutsideAvailability: false,
      }),
    );
    expect(next.rescheduleRequests[request.id]?.status).toBe('approved');
    expect(next.rescheduleRequests[sibling.id]).toMatchObject({
      status: 'declined',
      decisionNote: 'Another request for this class was approved',
    });
  });

  it('revalidates against the latest state (stale request is blocked)', () => {
    const data = seedAt();
    const request = data.rescheduleRequests[SEED_IDS.pendingRequest]!;
    // Book Kwame with Daniel at the proposed time first.
    const { data: busy } = apply(
      data,
      scheduleSessions(data, ctx(), {
        enrolmentId: 'enr-kwame-celpip',
        startDate: torontoDateOf(request.proposedStartsAtUtc),
        time: torontoTimeOf(request.proposedStartsAtUtc),
        count: 1,
        mode: 'online',
        allowOutsideAvailability: false,
      }),
    );
    expect(checkRescheduleProposal(busy, request, FIXED_NOW)).toMatchObject({
      ok: false,
      error: { code: 'CONFLICT' },
    });
    expect(
      approveRescheduleRequest(busy, ctx(), {
        requestId: request.id,
        note: '',
        allowOutsideAvailability: true,
      }),
    ).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    expect(busy.rescheduleRequests[request.id]?.status).toBe('pending');
  });

  it('declines with a required reason and keeps the original time', () => {
    const data = seedAt();
    expect(declineRescheduleRequest(data, ctx(), SEED_IDS.pendingRequest, ' ')).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    const { data: next } = apply(
      data,
      declineRescheduleRequest(data, ctx(), SEED_IDS.pendingRequest, 'Daniel is fully booked'),
    );
    expect(next.rescheduleRequests[SEED_IDS.pendingRequest]).toMatchObject({
      status: 'declined',
      decisionNote: 'Daniel is fully booked',
    });
    expect(next.sessions['ses-arjun-03']).toBe(data.sessions['ses-arjun-03']);
  });

  it('only the admin can decide', () => {
    const data = seedAt();
    expect(
      approveRescheduleRequest(data, testContext(SOFIA_TEACHER), {
        requestId: SEED_IDS.pendingRequest,
        note: '',
        allowOutsideAvailability: false,
      }),
    ).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  });
});

describe('invoices and payments', () => {
  const pay = (over: Partial<PaymentInput> = {}): PaymentInput => ({
    invoiceId: SEED_IDS.emmaOpenInvoice,
    amountCents: 20_000,
    receivedDate: '2026-12-09',
    method: 'transfer',
    reference: 'E-TRANSFER 1',
    clientRequestId: 'req-1',
    ...over,
  });

  it('creates an invoice with the next reference and notifies the student', () => {
    const data = seedAt();
    const ref = nextInvoiceReference(data);
    const { data: next, value } = apply(
      data,
      createInvoice(data, ctx(), {
        enrolmentId: 'enr-liam-es-a1',
        amountCents: 24_000,
        issuedDate: '2026-12-09',
        dueDate: '2026-12-23',
        description: 'Spanish A1 — January block',
      }),
    );
    expect(value.reference).toBe(ref);
    expect(invoiceStatus(next, value, '2026-12-09')).toBe('open');
    expect(adminMetrics(next, FIXED_NOW).unpaidBalanceCents).toBe(
      adminMetrics(data, FIXED_NOW).unpaidBalanceCents + 24_000,
    );
  });

  it('validates invoice amount and dates', () => {
    const data = seedAt();
    const input = {
      enrolmentId: 'enr-liam-es-a1',
      amountCents: 0,
      issuedDate: '2026-12-09',
      dueDate: '2026-12-23',
      description: 'Block',
    };
    expect(createInvoice(data, ctx(), input)).toMatchObject({ ok: false, error: { code: 'AMOUNT_INVALID' } });
    expect(createInvoice(data, ctx(), { ...input, amountCents: 100, dueDate: '2026-12-01' })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
  });

  it('records a partial then a final payment for Emma', () => {
    const data = seedAt();
    const invoice = data.invoices[SEED_IDS.emmaOpenInvoice]!;
    expect(invoiceBalanceCents(data, invoice)).toBe(48_000);
    const first = apply(data, recordPayment(data, ctx(), pay()));
    expect(invoiceStatus(first.data, invoice, '2026-12-09')).toBe('partial');
    expect(first.message).toMatch(/remains/);
    const second = apply(
      first.data,
      recordPayment(first.data, ctx(), pay({ amountCents: 28_000, clientRequestId: 'req-2' })),
    );
    expect(invoiceStatus(second.data, invoice, '2026-12-09')).toBe('paid');
    expect(studentOverview(second.data, SEED_IDS.emma, FIXED_NOW).outstandingBalanceCents).toBe(0);
    // Nothing left to pay.
    expect(
      recordPayment(second.data, ctx(), pay({ amountCents: 1, clientRequestId: 'req-3' })),
    ).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
  });

  it('rejects overpayment, zero, future dates and duplicate submissions', () => {
    const data = seedAt();
    expect(recordPayment(data, ctx(), pay({ amountCents: 48_001 }))).toMatchObject({
      ok: false,
      error: { code: 'AMOUNT_INVALID' },
    });
    expect(recordPayment(data, ctx(), pay({ amountCents: 0 }))).toMatchObject({
      ok: false,
      error: { code: 'AMOUNT_INVALID' },
    });
    expect(recordPayment(data, ctx(), pay({ receivedDate: '2026-12-10' }))).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    const { data: next } = apply(data, recordPayment(data, ctx(), pay()));
    expect(recordPayment(next, ctx(), pay())).toMatchObject({ ok: false, error: { code: 'DUPLICATE' } });
  });

  it('simulates a reminder for Diego without sending anything', () => {
    const data = seedAt();
    const { data: next, message } = apply(data, sendPaymentReminder(data, ctx(), SEED_IDS.reminderInvoice));
    const added = Object.values(next.notifications).filter((n) => !data.notifications[n.id]);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      recipientId: 'stu-diego-ramirez',
      simulated: true,
      title: 'Payment reminder',
    });
    expect(message).toMatch(/no e-mail or text was sent/);
  });

  it('refuses a reminder for a paid invoice', () => {
    const data = seedAt();
    const paid = Object.values(data.invoices).find((i) => invoiceBalanceCents(data, i) === 0)!;
    expect(sendPaymentReminder(data, ctx(), paid.id)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
  });
});

describe('enrolment', () => {
  const input: EnrolmentInput = {
    studentId: 'stu-liam-obrien',
    courseId: 'crs-es-a2',
    teacherId: SEED_IDS.sofia,
    startDate: '2026-12-14',
    agreedFeeCents: 48_000,
    schedule: {
      startDate: '2026-12-14',
      time: '10:00',
      count: 2,
      mode: 'online',
      allowOutsideAvailability: false,
    },
    invoice: { dueDate: '2026-12-28', description: 'Spanish Fluency A2 — first block' },
  };

  it('creates the enrolment, classes and invoice in one change set', () => {
    const data = seedAt();
    const result = createEnrolment(data, ctx(), input);
    const { data: next, value, message } = apply(data, result);
    expect(next.enrolments[value.id]).toMatchObject({ status: 'active', agreedFeeCents: 48_000 });
    const sessions = Object.values(next.sessions).filter((s) => s.enrolmentId === value.id);
    expect(sessions).toHaveLength(2);
    const invoices = Object.values(next.invoices).filter((i) => i.enrolmentId === value.id);
    expect(invoices).toHaveLength(1);
    expect(message).toMatch(/2 classes scheduled/);
    expect(teacherOverview(next, SEED_IDS.sofia, FIXED_NOW).assignedStudentIds).toContain('stu-liam-obrien');
    const added = Object.values(next.notifications)
      .filter((n) => !data.notifications[n.id])
      .map((n) => n.title);
    expect(added).toEqual(
      expect.arrayContaining(['Welcome to Spanish Fluency A2', 'New student assigned', 'New invoice']),
    );
  });

  it('enrols without classes or invoice when none are requested', () => {
    const data = seedAt();
    const { data: next, value } = apply(
      data,
      createEnrolment(data, ctx(), { ...input, schedule: null, invoice: null }),
    );
    expect(Object.values(next.sessions).some((s) => s.enrolmentId === value.id)).toBe(false);
    expect(Object.values(next.invoices).some((i) => i.enrolmentId === value.id)).toBe(false);
  });

  it('rejects unqualified teachers, inactive students, duplicates and archived courses', () => {
    const data = seedAt();
    expect(createEnrolment(data, ctx(), { ...input, teacherId: 'tch-daniel-okafor' })).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(createEnrolment(data, ctx(), { ...input, studentId: 'stu-priya-nair' })).toMatchObject({
      ok: false,
    });
    expect(
      createEnrolment(data, ctx(), { ...input, studentId: SEED_IDS.emma, courseId: 'crs-es-a1' }),
    ).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE' },
    });
    expect(createEnrolment(data, ctx(), { ...input, courseId: 'crs-es-summer-intensive' })).toMatchObject({
      ok: false,
    });
    expect(createEnrolment(data, ctx(), { ...input, agreedFeeCents: 0 })).toMatchObject({ ok: false });
  });

  it('creates nothing when the initial schedule conflicts', () => {
    const data = seedAt();
    // Sofia teaches Emma Sat 12-12 at 12:00.
    const result = createEnrolment(data, ctx(), {
      ...input,
      startDate: '2026-12-12',
      schedule: { ...input.schedule!, startDate: '2026-12-12', time: '12:00' },
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
  });
});
