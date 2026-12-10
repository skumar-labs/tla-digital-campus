import { makeActivity, makeNotification, nowIso, type CommandContext, type CommandOutcome } from './changes';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { checkSessionSlot, describeSessionTime, type Slot, type SlotCheckResult } from './scheduling';
import { isHomeworkOverdue } from './teaching';
import {
  addDaysToIsoDate,
  addMinutes,
  minutesBetween,
  minutesToWallTime,
  torontoDateOf,
  torontoWallTimeToUtc,
  wallTimeToMinutes,
  weekdayOfIsoDate,
} from './time';
import type { CampusData, ClassSession, Homework, IsoInstant, RescheduleRequest } from './types';

/**
 * Student Portal rules: reschedule requests and homework submission.
 * Every command requires the student persona and acts only on that
 * student's own records (a demo ownership check, not security).
 */

export const REASON_MIN = 3;
export const REASON_MAX = 500;
export const RESPONSE_MIN = 3;
export const RESPONSE_MAX = 4000;

function isStudent(ctx: CommandContext): ctx is CommandContext & { actor: { role: 'student'; id: string } } {
  return ctx.actor.role === 'student' && !!ctx.actor.id;
}

// ---------------------------------------------------------------------------
// Rescheduling

export function pendingRequestFor(data: CampusData, sessionId: string): RescheduleRequest | undefined {
  return Object.values(data.rescheduleRequests).find(
    (r) => r.sessionId === sessionId && r.status === 'pending',
  );
}

/** Requests for one class, newest first. */
export function requestsForSession(data: CampusData, sessionId: string): RescheduleRequest[] {
  return Object.values(data.rescheduleRequests)
    .filter((r) => r.sessionId === sessionId)
    .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
}

/**
 * Can this student ask to move this class? Own class, still scheduled, not yet
 * started, and no other request waiting for the academy.
 */
export function checkRescheduleEligibility(
  data: CampusData,
  session: ClassSession,
  studentId: string | null,
  now: Date,
): Result<null> {
  if (!studentId || session.studentId !== studentId)
    return fail('FORBIDDEN', 'You can only reschedule your own classes.');
  if (session.status === 'completed') return fail('INVALID_TRANSITION', 'This class is already completed.');
  if (session.status === 'cancelled') return fail('INVALID_TRANSITION', 'This class was cancelled.');
  if (new Date(session.startsAtUtc).getTime() <= now.getTime())
    return fail('INVALID_TRANSITION', 'This class has already started.');
  if (pendingRequestFor(data, session.id))
    return fail('DUPLICATE', 'You already have a request waiting for this class.');
  return ok(null);
}

/** The proposed slot keeps the class length; the end is derived, never typed in. */
export function proposedSlot(session: ClassSession, proposedStartsAtUtc: IsoInstant): Slot {
  return {
    startsAtUtc: proposedStartsAtUtc,
    endsAtUtc: addMinutes(proposedStartsAtUtc, minutesBetween(session.startsAtUtc, session.endsAtUtc)),
  };
}

/**
 * Student proposals must be in the future, inside the teacher's working hours
 * (no override), and clash with no class of the teacher or the student.
 */
export function checkStudentProposal(
  data: CampusData,
  session: ClassSession,
  proposedStartsAtUtc: IsoInstant,
  now: Date,
): Result<SlotCheckResult> {
  if (!Number.isFinite(new Date(proposedStartsAtUtc).getTime()))
    return fail('VALIDATION', 'Choose a valid date and time.');
  const slot = proposedSlot(session, proposedStartsAtUtc);
  if (new Date(slot.startsAtUtc).getTime() === new Date(session.startsAtUtc).getTime())
    return fail('VALIDATION', 'Choose a time that differs from the current one.');
  if (new Date(slot.startsAtUtc).getTime() <= now.getTime())
    return fail('IN_PAST', 'The new time must be in the future.');
  return checkSessionSlot(
    data,
    { ...session, ...slot, excludeSessionId: session.id },
    { now, allowOutsideAvailability: false },
  );
}

export interface SuggestOptions {
  days?: number;
  limit?: number;
  perDay?: number;
  stepMinutes?: number;
}

/**
 * Free slots inside the teacher's weekly hours, from tomorrow (Toronto) over
 * the next days, checked with exactly the rule the request command applies.
 * A manual time may still be later today.
 */
export function suggestRescheduleSlots(
  data: CampusData,
  session: ClassSession,
  now: Date,
  { days = 14, limit = 8, perDay = 2, stepMinutes = 60 }: SuggestOptions = {},
): Slot[] {
  const teacher = data.teachers[session.teacherId];
  if (!teacher) return [];
  const duration = minutesBetween(session.startsAtUtc, session.endsAtUtc);
  const today = torontoDateOf(now);
  const found: Slot[] = [];
  for (let d = 1; d <= days && found.length < limit; d += 1) {
    const date = addDaysToIsoDate(today, d);
    const weekday = weekdayOfIsoDate(date);
    const windows = teacher.availability
      .filter((w) => w.weekday === weekday)
      .sort((a, b) => a.start.localeCompare(b.start));
    let onDay = 0;
    for (const w of windows) {
      const end = wallTimeToMinutes(w.end);
      for (let t = wallTimeToMinutes(w.start); t + duration <= end; t += stepMinutes) {
        if (onDay >= perDay || found.length >= limit) break;
        const start = torontoWallTimeToUtc(date, minutesToWallTime(t));
        if (!start.ok) continue;
        if (checkStudentProposal(data, session, start.value, now).ok) {
          found.push(proposedSlot(session, start.value));
          onDay += 1;
        }
      }
    }
  }
  return found;
}

export interface RescheduleRequestInput {
  sessionId: string;
  proposedStartsAtUtc: IsoInstant;
  reason: string;
}

/** Creates a pending request. The class itself is NOT changed until the academy approves. */
export function requestReschedule(
  data: CampusData,
  ctx: CommandContext,
  input: RescheduleRequestInput,
): Result<CommandOutcome<RescheduleRequest>> {
  if (!isStudent(ctx)) return fail('FORBIDDEN', 'Only students can request a reschedule.');
  const session = data.sessions[input.sessionId];
  if (!session) return fail('NOT_FOUND', 'Class not found.');
  const eligible = checkRescheduleEligibility(data, session, ctx.actor.id, ctx.now);
  if (!eligible.ok) return eligible;
  const reason = input.reason.trim();
  if (reason.length < REASON_MIN || reason.length > REASON_MAX)
    return fail('VALIDATION', `Give a short reason (${REASON_MIN}–${REASON_MAX} characters).`);
  const check = checkStudentProposal(data, session, input.proposedStartsAtUtc, ctx.now);
  if (!check.ok) return check;

  const slot = proposedSlot(session, input.proposedStartsAtUtc);
  const request: RescheduleRequest = {
    id: ctx.newId('rr'),
    sessionId: session.id,
    requestedByStudentId: session.studentId,
    originalStartsAtUtc: session.startsAtUtc,
    originalEndsAtUtc: session.endsAtUtc,
    proposedStartsAtUtc: slot.startsAtUtc,
    proposedEndsAtUtc: slot.endsAtUtc,
    reason,
    status: 'pending',
    createdAtUtc: nowIso(ctx),
    resolvedAtUtc: null,
    decisionNote: null,
  };
  const student = data.students[session.studentId];
  const course = data.courses[session.courseId]?.name ?? 'Class';
  const who = student ? fullName(student) : 'A student';
  const change = `${describeSessionTime(session)} → ${describeSessionTime(slot)}`;
  return ok({
    changes: {
      rescheduleRequests: [request],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'admin',
          recipientId: null,
          title: 'New reschedule request',
          message: `${who} asked to move ${course}: ${change}.`,
          link: '/admin/requests',
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'rescheduleRequest',
          entityId: request.id,
          action: 'requested',
          summary: `${who} requested to move ${course} (${change}).`,
        }),
      ],
    },
    message: 'Request sent. Your class stays at its current time until the academy approves.',
    value: request,
  });
}

// ---------------------------------------------------------------------------
// Homework

export interface SubmitHomeworkInput {
  homeworkId: string;
  response: string;
}

/**
 * Assigned → submitted, own homework only. Late submissions are accepted and
 * flagged; a submission cannot be edited or resubmitted (demo policy).
 */
export function submitHomework(
  data: CampusData,
  ctx: CommandContext,
  input: SubmitHomeworkInput,
): Result<CommandOutcome<Homework>> {
  if (!isStudent(ctx)) return fail('FORBIDDEN', 'Only students can submit homework.');
  const homework = data.homework[input.homeworkId];
  if (!homework) return fail('NOT_FOUND', 'Homework not found.');
  if (homework.studentId !== ctx.actor.id) return fail('FORBIDDEN', 'You can only submit your own homework.');
  if (homework.status === 'submitted') return fail('DUPLICATE', 'This homework was already submitted.');
  if (homework.status === 'reviewed')
    return fail('INVALID_TRANSITION', 'This homework was already reviewed.');
  const response = input.response.trim();
  if (response.length < RESPONSE_MIN || response.length > RESPONSE_MAX)
    return fail('VALIDATION', `Write your response (${RESPONSE_MIN}–${RESPONSE_MAX} characters).`);

  const late = isHomeworkOverdue(homework, torontoDateOf(ctx.now));
  const submitted: Homework = {
    ...homework,
    status: 'submitted',
    studentResponse: response,
    submittedAtUtc: nowIso(ctx),
  };
  const student = data.students[homework.studentId];
  const teacher = data.teachers[homework.teacherId];
  const who = student ? fullName(student) : 'A student';
  return ok({
    changes: {
      homework: [submitted],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'teacher',
          recipientId: homework.teacherId,
          title: 'Homework submitted',
          message: `${who} submitted “${homework.title}”${late ? ' after the due date' : ''}.`,
          link: `/teacher/homework?homework=${homework.id}`,
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'homework',
          entityId: homework.id,
          action: 'submitted',
          summary: `${who} submitted “${homework.title}”${late ? ' (late)' : ''}.`,
        }),
      ],
    },
    message: `Homework submitted${late ? ' after the due date' : ''}. ${teacher ? teacher.firstName : 'Your teacher'} will review it.`,
    value: submitted,
  });
}

// ---------------------------------------------------------------------------
// Read models (own records only)

export interface StudentLearningSummary {
  completedLessons: number;
  present: number;
  absent: number;
  homework: { assigned: number; overdue: number; submitted: number; reviewed: number };
  pendingRequests: number;
}

export function studentLearningSummary(
  data: CampusData,
  studentId: string,
  now: Date,
): StudentLearningSummary {
  const today = torontoDateOf(now);
  const completed = Object.values(data.sessions).filter(
    (s) => s.studentId === studentId && s.status === 'completed',
  );
  const hw = Object.values(data.homework).filter((h) => h.studentId === studentId);
  return {
    completedLessons: completed.length,
    present: completed.filter((s) => s.attendance === 'present').length,
    absent: completed.filter((s) => s.attendance === 'absent').length,
    homework: {
      assigned: hw.filter((h) => h.status === 'assigned').length,
      overdue: hw.filter((h) => isHomeworkOverdue(h, today)).length,
      submitted: hw.filter((h) => h.status === 'submitted').length,
      reviewed: hw.filter((h) => h.status === 'reviewed').length,
    },
    pendingRequests: Object.values(data.rescheduleRequests).filter(
      (r) => r.requestedByStudentId === studentId && r.status === 'pending',
    ).length,
  };
}
