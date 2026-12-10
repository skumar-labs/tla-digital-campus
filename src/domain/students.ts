import { isAdmin, makeActivity, nowIso, type CommandContext, type CommandOutcome } from './changes';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { sessionLabel } from './scheduling';
import type { CampusData, ClassSession, Student, StudentStatus } from './types';

export const STUDENT_STATUSES: readonly StudentStatus[] = ['active', 'paused', 'completed'];

export interface StudentInput {
  firstName: string;
  lastName: string;
  email: string;
  goals: string;
  status: StudentStatus;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validateStudentInput(
  data: CampusData,
  input: StudentInput,
  ignoreId?: string,
): Result<StudentInput> {
  const clean: StudentInput = {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: normalizeEmail(input.email),
    goals: input.goals.trim(),
    status: input.status,
  };
  if (!clean.firstName || !clean.lastName) return fail('VALIDATION', 'First and last name are required.');
  if (clean.firstName.length > 60 || clean.lastName.length > 60) {
    return fail('VALIDATION', 'Names must be 60 characters or fewer.');
  }
  if (!EMAIL_RE.test(clean.email)) return fail('VALIDATION', 'Enter a valid e-mail address.');
  if (!STUDENT_STATUSES.includes(clean.status)) return fail('VALIDATION', 'Choose a valid status.');
  if (clean.goals.length > 500) return fail('VALIDATION', 'Learning goals must be 500 characters or fewer.');
  const duplicate = Object.values(data.students).find(
    (s) => s.id !== ignoreId && normalizeEmail(s.email) === clean.email,
  );
  if (duplicate) {
    return fail('DUPLICATE', `${fullName(duplicate)} already uses ${clean.email}.`);
  }
  return ok(clean);
}

/** Future scheduled classes that would block a student from leaving active status. */
export function futureScheduledSessionsForStudent(
  data: CampusData,
  studentId: string,
  now: Date,
): ClassSession[] {
  return Object.values(data.sessions)
    .filter(
      (s) =>
        s.studentId === studentId &&
        s.status === 'scheduled' &&
        new Date(s.startsAtUtc).getTime() > now.getTime(),
    )
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
}

export function createStudent(
  data: CampusData,
  ctx: CommandContext,
  input: StudentInput,
): Result<CommandOutcome<Student>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can register students.');
  const valid = validateStudentInput(data, input);
  if (!valid.ok) return valid;
  const student: Student = { id: ctx.newId('stu'), ...valid.value, createdAtUtc: nowIso(ctx) };
  return ok({
    changes: {
      students: [student],
      activity: [
        makeActivity(ctx, {
          entity: 'student',
          entityId: student.id,
          action: 'created',
          summary: `Registered ${fullName(student)}.`,
        }),
      ],
    },
    message: `${fullName(student)} has been registered.`,
    value: student,
  });
}

/**
 * Edits a student's profile and status. Records are never deleted. Leaving
 * "active" is rejected while future classes are still scheduled, because
 * they would no longer satisfy the "student active" scheduling rule.
 */
export function updateStudent(
  data: CampusData,
  ctx: CommandContext,
  studentId: string,
  input: StudentInput,
): Result<CommandOutcome<Student>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can edit students.');
  const existing = data.students[studentId];
  if (!existing) return fail('NOT_FOUND', 'Student not found.');
  const valid = validateStudentInput(data, input, studentId);
  if (!valid.ok) return valid;
  if (existing.status === 'active' && valid.value.status !== 'active') {
    const blocking = futureScheduledSessionsForStudent(data, studentId, ctx.now);
    if (blocking.length > 0) {
      return fail(
        'INVALID_TRANSITION',
        `${fullName(existing)} still has ${blocking.length} upcoming class${blocking.length === 1 ? '' : 'es'}. Cancel them before changing the status.`,
        blocking.map((s) => sessionLabel(data, s)),
      );
    }
  }
  const student: Student = { ...existing, ...valid.value };
  const statusChanged = existing.status !== student.status;
  return ok({
    changes: {
      students: [student],
      activity: [
        makeActivity(ctx, {
          entity: 'student',
          entityId: student.id,
          action: statusChanged ? 'status-changed' : 'updated',
          summary: statusChanged
            ? `Changed ${fullName(student)}'s status to ${student.status}.`
            : `Updated ${fullName(student)}'s profile.`,
        }),
      ],
    },
    message: `${fullName(student)} has been updated.`,
    value: student,
  });
}
