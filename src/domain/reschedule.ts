import {
  isAdmin,
  makeActivity,
  makeNotification,
  nowIso,
  type CommandContext,
  type CommandOutcome,
} from './changes';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { checkSessionSlot, describeSessionTime, type SlotCheckResult } from './scheduling';
import type { CampusData, ClassSession, RescheduleRequest } from './types';

/**
 * Checks a request's proposed slot against the CURRENT data (never the state
 * at request time). Availability is reported as a warning so the admin can
 * decide on an explicit override; conflicts and past times are errors.
 */
export function checkRescheduleProposal(
  data: CampusData,
  request: RescheduleRequest,
  now: Date,
): Result<SlotCheckResult> {
  const session = data.sessions[request.sessionId];
  if (!session) return fail('NOT_FOUND', 'The original class no longer exists.');
  if (session.status !== 'scheduled') {
    return fail('INVALID_TRANSITION', `The original class is ${session.status}.`);
  }
  if (new Date(session.startsAtUtc).getTime() <= now.getTime()) {
    return fail('INVALID_TRANSITION', 'The original class has already started.');
  }
  const originalMinutes = new Date(session.endsAtUtc).getTime() - new Date(session.startsAtUtc).getTime();
  const proposedMinutes =
    new Date(request.proposedEndsAtUtc).getTime() - new Date(request.proposedStartsAtUtc).getTime();
  if (originalMinutes !== proposedMinutes)
    return fail('VALIDATION', 'The proposed time must keep the class length.');
  return checkSessionSlot(
    data,
    {
      ...session,
      startsAtUtc: request.proposedStartsAtUtc,
      endsAtUtc: request.proposedEndsAtUtc,
      excludeSessionId: session.id,
    },
    { now, allowOutsideAvailability: true },
  );
}

function pendingRequest(data: CampusData, requestId: string): Result<RescheduleRequest> {
  const request = data.rescheduleRequests[requestId];
  if (!request) return fail('NOT_FOUND', 'Request not found.');
  if (request.status !== 'pending')
    return fail('INVALID_TRANSITION', `This request was already ${request.status}.`);
  return ok(request);
}

export interface ApproveRequestInput {
  requestId: string;
  note: string;
  allowOutsideAvailability: boolean;
}

/** Moves the ORIGINAL session (same ID) to the proposed time. Nothing changes if re-validation fails. */
export function approveRescheduleRequest(
  data: CampusData,
  ctx: CommandContext,
  input: ApproveRequestInput,
): Result<CommandOutcome<ClassSession>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can approve requests.');
  const found = pendingRequest(data, input.requestId);
  if (!found.ok) return found;
  const request = found.value;
  const check = checkRescheduleProposal(data, request, ctx.now);
  if (!check.ok) return check;
  if (check.value.warnings.length > 0 && !input.allowOutsideAvailability) {
    return fail(
      'OUTSIDE_AVAILABILITY',
      'The proposed time is outside the teacher’s working hours. Confirm the override to approve.',
    );
  }

  const original = data.sessions[request.sessionId]!;
  const moved: ClassSession = {
    ...original,
    startsAtUtc: request.proposedStartsAtUtc,
    endsAtUtc: request.proposedEndsAtUtc,
  };
  const note = input.note.trim() || null;
  const approved: RescheduleRequest = {
    ...request,
    status: 'approved',
    resolvedAtUtc: nowIso(ctx),
    decisionNote: note,
  };
  const course = data.courses[moved.courseId]?.name ?? 'Class';
  const student = data.students[moved.studentId]!;
  const change = `${describeSessionTime(original)} → ${describeSessionTime(moved)}`;
  // Another pending request for the same session is now stale.
  const others = Object.values(data.rescheduleRequests)
    .filter((r) => r.sessionId === original.id && r.status === 'pending' && r.id !== request.id)
    .map((r) => ({
      ...r,
      status: 'declined' as const,
      resolvedAtUtc: nowIso(ctx),
      decisionNote: 'Another request for this class was approved',
    }));

  return ok({
    changes: {
      sessions: [moved],
      rescheduleRequests: [approved, ...others],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: moved.studentId,
          title: 'Reschedule approved',
          message: `${course}: ${change}.${note ? ` Note: ${note}` : ''}`,
          link: `/student/classes/${moved.id}`,
        }),
        makeNotification(ctx, {
          audienceRole: 'teacher',
          recipientId: moved.teacherId,
          title: 'Class rescheduled',
          message: `${course} with ${fullName(student)}: ${change}.`,
          link: '/teacher/schedule',
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'rescheduleRequest',
          entityId: request.id,
          action: 'approved',
          summary: `Approved ${fullName(student)}’s reschedule request (${change})${check.value.warnings.length ? ' with availability override' : ''}.`,
        }),
      ],
    },
    message: `Request approved. The class now runs ${describeSessionTime(moved)}.`,
    value: moved,
  });
}

/** Declines a request with a reason. The original class time is kept. */
export function declineRescheduleRequest(
  data: CampusData,
  ctx: CommandContext,
  requestId: string,
  reason: string,
): Result<CommandOutcome<RescheduleRequest>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can decline requests.');
  const found = pendingRequest(data, requestId);
  if (!found.ok) return found;
  const note = reason.trim();
  if (note.length < 3) return fail('VALIDATION', 'Give the student a short reason for declining.');
  const request: RescheduleRequest = {
    ...found.value,
    status: 'declined',
    resolvedAtUtc: nowIso(ctx),
    decisionNote: note,
  };
  const session = data.sessions[request.sessionId];
  const course = session ? (data.courses[session.courseId]?.name ?? 'Class') : 'Class';
  const student = data.students[request.requestedByStudentId];
  return ok({
    changes: {
      rescheduleRequests: [request],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: request.requestedByStudentId,
          title: 'Reschedule declined',
          message: `${course} stays at ${session ? describeSessionTime(session) : 'its original time'}. Reason: ${note}`,
          link: `/student/classes/${request.sessionId}`,
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'rescheduleRequest',
          entityId: request.id,
          action: 'declined',
          summary: `Declined ${student ? fullName(student) : 'a student'}’s reschedule request.`,
        }),
      ],
    },
    message: 'Request declined. The original class time is unchanged.',
    value: request,
  });
}
