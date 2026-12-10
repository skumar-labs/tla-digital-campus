import {
  applyChangeSet,
  isAdmin,
  makeActivity,
  makeNotification,
  nowIso,
  type ChangeSet,
  type CommandContext,
  type CommandOutcome,
} from './changes';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { buildWeeklyOccurrences, checkSessionSlot, describeSessionTime, type Occurrence } from './scheduling';
import { addMinutes, torontoDateOf, torontoWallTimeToUtc } from './time';
import type { CampusData, ClassSession, Notification, RescheduleRequest, SessionMode } from './types';

export interface ScheduleInput {
  enrolmentId: string;
  /** First class date (Toronto). */
  startDate: string;
  /** Toronto wall-clock time, HH:mm. */
  time: string;
  /** 1 = one class; 2–8 = weekly series at the same Toronto time. */
  count: number;
  mode: SessionMode;
  /** Admin confirmed booking outside the teacher's working hours. */
  allowOutsideAvailability: boolean;
}

export type OccurrenceStatus = 'ok' | 'needsOverride' | 'blocked';

export interface PlannedOccurrence extends Occurrence {
  status: OccurrenceStatus;
  /** Why it is blocked, or the availability warning. */
  messages: string[];
}

/**
 * Validates every occurrence of a proposed schedule against the latest data,
 * including the earlier occurrences in the same batch. Never mutates state;
 * used both for the live preview and inside the commit command.
 */
export function planSessions(data: CampusData, input: ScheduleInput, now: Date): Result<PlannedOccurrence[]> {
  const enrolment = data.enrolments[input.enrolmentId];
  if (!enrolment) return fail('NOT_FOUND', 'Enrolment not found.');
  const course = data.courses[enrolment.courseId];
  if (!course) return fail('NOT_FOUND', 'Course not found.');
  if (input.startDate < enrolment.startDate) {
    return fail(
      'VALIDATION',
      `Classes cannot start before the enrolment start date (${enrolment.startDate}).`,
    );
  }
  const occurrences = buildWeeklyOccurrences(
    input.startDate,
    input.time,
    input.count,
    course.durationMinutes,
  );
  if (!occurrences.ok) return occurrences;

  let working = data;
  const planned: PlannedOccurrence[] = [];
  occurrences.value.forEach((occurrence, index) => {
    const slot = {
      teacherId: enrolment.teacherId,
      studentId: enrolment.studentId,
      courseId: course.id,
      enrolmentId: enrolment.id,
      mode: input.mode,
      startsAtUtc: occurrence.startsAtUtc,
      endsAtUtc: occurrence.endsAtUtc,
    };
    const check = checkSessionSlot(working, slot, { now, allowOutsideAvailability: true });
    if (!check.ok) {
      planned.push({
        ...occurrence,
        status: 'blocked',
        messages: [check.error.message, ...(check.error.details ?? [])],
      });
      return;
    }
    planned.push({
      ...occurrence,
      status: check.value.warnings.length > 0 ? 'needsOverride' : 'ok',
      messages: check.value.warnings,
    });
    // Later occurrences in the batch must not clash with this one.
    working = applyChangeSet(working, {
      sessions: [{ ...draftSession(slot, `__plan-${index}`), status: 'scheduled' }],
    });
  });
  return ok(planned);
}

function draftSession(
  slot: {
    teacherId: string;
    studentId: string;
    courseId: string;
    enrolmentId: string;
    mode: SessionMode;
    startsAtUtc: string;
    endsAtUtc: string;
  },
  id: string,
): ClassSession {
  return {
    id,
    ...slot,
    status: 'scheduled',
    meetingReference: null,
    attendance: 'notRecorded',
    lessonNotes: '',
    seriesId: null,
    completedAtUtc: null,
    cancelledAtUtc: null,
    cancellationReason: null,
  };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 'es'}`;
}

/**
 * Builds the ChangeSet for a schedule, all-or-nothing. Exported so the
 * enrolment command can combine it with the new enrolment atomically.
 */
export function buildScheduleChanges(
  data: CampusData,
  ctx: CommandContext,
  input: ScheduleInput,
): Result<{ changes: ChangeSet; sessions: ClassSession[]; warnings: string[] }> {
  const plan = planSessions(data, input, ctx.now);
  if (!plan.ok) return plan;
  const blocked = plan.value.filter((p) => p.status === 'blocked');
  if (blocked.length > 0) {
    return fail(
      'CONFLICT',
      `${blocked.length} of ${plan.value.length} classes cannot be booked, so none were created.`,
      blocked.map((p) => `${p.date}: ${p.messages.join(' ')}`),
    );
  }
  const outside = plan.value.filter((p) => p.status === 'needsOverride');
  if (outside.length > 0 && !input.allowOutsideAvailability) {
    return fail(
      'OUTSIDE_AVAILABILITY',
      `${outside.length} class${outside.length === 1 ? ' is' : 'es are'} outside the teacher's working hours. Confirm the override to book anyway.`,
      outside.map((p) => p.date),
    );
  }

  const enrolment = data.enrolments[input.enrolmentId]!;
  const seriesId = plan.value.length > 1 ? ctx.newId('ser') : null;
  const base = Object.keys(data.sessions).length + 101;
  const sessions: ClassSession[] = plan.value.map((p, i) => ({
    ...draftSession(
      {
        teacherId: enrolment.teacherId,
        studentId: enrolment.studentId,
        courseId: enrolment.courseId,
        enrolmentId: enrolment.id,
        mode: input.mode,
        startsAtUtc: p.startsAtUtc,
        endsAtUtc: p.endsAtUtc,
      },
      ctx.newId('ses'),
    ),
    meetingReference: input.mode === 'online' ? `TLA-ROOM-${base + i}` : null,
    seriesId,
  }));

  const course = data.courses[enrolment.courseId]!;
  const first = sessions[0]!;
  const when =
    sessions.length === 1 ? describeSessionTime(first) : `weekly from ${describeSessionTime(first)}`;
  const student = data.students[enrolment.studentId]!;
  const teacher = data.teachers[enrolment.teacherId]!;
  const notifications: Notification[] = [
    makeNotification(ctx, {
      audienceRole: 'student',
      recipientId: student.id,
      title: sessions.length === 1 ? 'New class scheduled' : `${sessions.length} classes scheduled`,
      message: `${course.name} with ${fullName(teacher)}, ${when}.`,
      link: '/student/classes',
    }),
    makeNotification(ctx, {
      audienceRole: 'teacher',
      recipientId: teacher.id,
      title: sessions.length === 1 ? 'New class scheduled' : `${sessions.length} classes scheduled`,
      message: `${course.name} with ${fullName(student)}, ${when}.`,
      link: '/teacher/schedule',
    }),
  ];
  const warnings =
    outside.length > 0
      ? [`${plural(outside.length, 'class')} booked outside ${fullName(teacher)}'s usual working hours.`]
      : [];
  return ok({
    sessions,
    warnings,
    changes: {
      sessions,
      notifications,
      activity: [
        makeActivity(ctx, {
          entity: 'session',
          entityId: first.id,
          action: 'scheduled',
          summary: `Scheduled ${plural(sessions.length, 'class')} of ${course.name} for ${fullName(student)}${warnings.length ? ' (availability override)' : ''}.`,
        }),
      ],
    },
  });
}

export function scheduleSessions(
  data: CampusData,
  ctx: CommandContext,
  input: ScheduleInput,
): Result<CommandOutcome<ClassSession[]>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can schedule classes.');
  const built = buildScheduleChanges(data, ctx, input);
  if (!built.ok) return built;
  const n = built.value.sessions.length;
  return ok({
    changes: built.value.changes,
    message: [`${plural(n, 'class')} scheduled.`, ...built.value.warnings].join(' '),
    value: built.value.sessions,
  });
}

/** Declines pending requests for a session that the academy changed or cancelled. */
function closePendingRequests(
  data: CampusData,
  ctx: CommandContext,
  sessionId: string,
  note: string,
): { requests: RescheduleRequest[]; notifications: Notification[] } {
  const pending = Object.values(data.rescheduleRequests).filter(
    (r) => r.sessionId === sessionId && r.status === 'pending',
  );
  return {
    requests: pending.map((r) => ({
      ...r,
      status: 'declined',
      resolvedAtUtc: nowIso(ctx),
      decisionNote: note,
    })),
    notifications: pending.map((r) =>
      makeNotification(ctx, {
        audienceRole: 'student',
        recipientId: r.requestedByStudentId,
        title: 'Reschedule request closed',
        message: `Your request was declined: ${note}.`,
        link: `/student/classes/${r.sessionId}`,
      }),
    ),
  };
}

function requireMovableSession(data: CampusData, sessionId: string, now: Date): Result<ClassSession> {
  const session = data.sessions[sessionId];
  if (!session) return fail('NOT_FOUND', 'Class not found.');
  if (session.status !== 'scheduled') {
    return fail('INVALID_TRANSITION', `This class is ${session.status} and can no longer be changed.`);
  }
  if (new Date(session.startsAtUtc).getTime() <= now.getTime()) {
    return fail('INVALID_TRANSITION', 'This class has already started. Only future classes can be changed.');
  }
  return ok(session);
}

export const CANCELLED_REQUEST_NOTE = 'Session cancelled';
export const RESCHEDULED_REQUEST_NOTE = 'Session rescheduled by the academy';

export function cancelSession(
  data: CampusData,
  ctx: CommandContext,
  sessionId: string,
  reason: string,
): Result<CommandOutcome<ClassSession>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can cancel classes.');
  const found = requireMovableSession(data, sessionId, ctx.now);
  if (!found.ok) return found;
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) return fail('VALIDATION', 'Give a short reason for the cancellation.');
  const session: ClassSession = {
    ...found.value,
    status: 'cancelled',
    cancelledAtUtc: nowIso(ctx),
    cancellationReason: cleanReason,
  };
  const closed = closePendingRequests(data, ctx, sessionId, CANCELLED_REQUEST_NOTE);
  const course = data.courses[session.courseId]?.name ?? 'Class';
  const when = describeSessionTime(session);
  const student = data.students[session.studentId]!;
  const teacher = data.teachers[session.teacherId]!;
  return ok({
    changes: {
      sessions: [session],
      rescheduleRequests: closed.requests,
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: session.studentId,
          title: 'Class cancelled',
          message: `${course}, ${when}, was cancelled by the academy. Reason: ${cleanReason}`,
          link: `/student/classes/${session.id}`,
        }),
        makeNotification(ctx, {
          audienceRole: 'teacher',
          recipientId: session.teacherId,
          title: 'Class cancelled',
          message: `${course} with ${fullName(student)}, ${when}, was cancelled.`,
          link: '/teacher/schedule',
        }),
        ...closed.notifications,
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'session',
          entityId: sessionId,
          action: 'cancelled',
          summary: `Cancelled ${course} for ${fullName(student)} with ${fullName(teacher)} (${when}).${closed.requests.length ? ' Pending reschedule request declined.' : ''}`,
        }),
      ],
    },
    message: `Class cancelled.${closed.requests.length ? ` ${closed.requests.length} pending reschedule request declined automatically.` : ''} No refund or credit rules are applied in this demo.`,
    value: session,
  });
}

export interface AdminRescheduleInput {
  sessionId: string;
  date: string;
  time: string;
  mode: SessionMode;
  allowOutsideAvailability: boolean;
}

/** Admin moves a future class directly. The session ID is kept. */
export function rescheduleSessionByAdmin(
  data: CampusData,
  ctx: CommandContext,
  input: AdminRescheduleInput,
): Result<CommandOutcome<ClassSession>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can move classes.');
  const found = requireMovableSession(data, input.sessionId, ctx.now);
  if (!found.ok) return found;
  const original = found.value;
  const start = torontoWallTimeToUtc(input.date, input.time);
  if (!start.ok) return start;
  const durationMinutes =
    (new Date(original.endsAtUtc).getTime() - new Date(original.startsAtUtc).getTime()) / 60_000;
  const moved: ClassSession = {
    ...original,
    mode: input.mode,
    meetingReference:
      input.mode === 'online'
        ? (original.meetingReference ?? `TLA-ROOM-${Object.keys(data.sessions).length + 101}`)
        : null,
    startsAtUtc: start.value,
    endsAtUtc: addMinutes(start.value, durationMinutes),
  };
  if (moved.startsAtUtc === original.startsAtUtc && moved.mode === original.mode) {
    return fail('VALIDATION', 'Choose a different time or format.');
  }
  const check = checkSessionSlot(
    data,
    { ...moved, excludeSessionId: original.id },
    { now: ctx.now, allowOutsideAvailability: input.allowOutsideAvailability },
  );
  if (!check.ok) return check;

  const closed = closePendingRequests(data, ctx, original.id, RESCHEDULED_REQUEST_NOTE);
  const course = data.courses[moved.courseId]?.name ?? 'Class';
  const student = data.students[moved.studentId]!;
  const change = `${describeSessionTime(original)} → ${describeSessionTime(moved)}`;
  return ok({
    changes: {
      sessions: [moved],
      rescheduleRequests: closed.requests,
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: moved.studentId,
          title: 'Class time changed',
          message: `${course}: ${change}.`,
          link: `/student/classes/${moved.id}`,
        }),
        makeNotification(ctx, {
          audienceRole: 'teacher',
          recipientId: moved.teacherId,
          title: 'Class time changed',
          message: `${course} with ${fullName(student)}: ${change}.`,
          link: '/teacher/schedule',
        }),
        ...closed.notifications,
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'session',
          entityId: moved.id,
          action: 'rescheduled',
          summary: `Moved ${course} for ${fullName(student)}: ${change}${check.value.warnings.length ? ' (availability override)' : ''}.`,
        }),
      ],
    },
    message: ['Class moved.', ...check.value.warnings].join(' '),
    value: moved,
  });
}

export function sessionDateInToronto(session: ClassSession): string {
  return torontoDateOf(session.startsAtUtc);
}
