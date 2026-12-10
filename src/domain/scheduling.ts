import { fail, ok, type Result } from './result';
import {
  addDaysToIsoDate,
  addMinutes,
  formatToronto,
  intervalsOverlap,
  torontoDateOf,
  torontoTimeOf,
  torontoWallTimeToUtc,
  wallTimeToMinutes,
  weekdayOfIsoDate,
} from './time';
import type {
  CampusData,
  ClassSession,
  Course,
  IsoDate,
  IsoInstant,
  SessionMode,
  Teacher,
  WallTime,
} from './types';

export interface Slot {
  startsAtUtc: IsoInstant;
  endsAtUtc: IsoInstant;
}

export interface SlotParticipants extends Slot {
  teacherId: string;
  studentId: string;
}

/** Sessions that block a slot: scheduled or completed (cancelled never blocks). */
export function isBlockingSession(session: ClassSession): boolean {
  return session.status === 'scheduled' || session.status === 'completed';
}

/**
 * Sessions that overlap the candidate for the same teacher or the same
 * student. `excludeSessionId` lets a session be moved without clashing with
 * itself during a reschedule.
 */
export function findConflicts(
  data: CampusData,
  candidate: SlotParticipants,
  excludeSessionId?: string,
): ClassSession[] {
  return Object.values(data.sessions).filter(
    (s) =>
      s.id !== excludeSessionId &&
      isBlockingSession(s) &&
      (s.teacherId === candidate.teacherId || s.studentId === candidate.studentId) &&
      intervalsOverlap(s, candidate),
  );
}

/** True when the slot sits entirely inside one of the teacher's weekly windows (Toronto time). */
export function isWithinAvailability(teacher: Teacher, slot: Slot): boolean {
  const date = torontoDateOf(slot.startsAtUtc);
  if (torontoDateOf(slot.endsAtUtc) !== date && torontoTimeOf(slot.endsAtUtc) !== '00:00') return false;
  const weekday = weekdayOfIsoDate(date);
  const start = wallTimeToMinutes(torontoTimeOf(slot.startsAtUtc));
  const endTime = torontoTimeOf(slot.endsAtUtc);
  const end = endTime === '00:00' ? 24 * 60 : wallTimeToMinutes(endTime);
  return teacher.availability.some(
    (w) => w.weekday === weekday && wallTimeToMinutes(w.start) <= start && end <= wallTimeToMinutes(w.end),
  );
}

export function isModeAllowed(course: Course, mode: SessionMode): boolean {
  return course.format === 'hybrid' || course.format === mode;
}

export function describeSessionTime(slot: Slot): string {
  return `${formatToronto(slot.startsAtUtc, 'EEE MMM d, h:mm a')}–${formatToronto(slot.endsAtUtc, 'h:mm a')}`;
}

/** "Spanish Fluency A1 · Emma Wilson · Sat Dec 12, 12:00 PM–1:00 PM" for error details. */
export function sessionLabel(data: CampusData, session: ClassSession): string {
  const course = data.courses[session.courseId]?.name ?? 'Class';
  const student = data.students[session.studentId];
  const who = student ? ` · ${student.firstName} ${student.lastName}` : '';
  return `${course}${who} · ${describeSessionTime(session)}`;
}

export interface SlotCheckInput extends SlotParticipants {
  courseId: string;
  enrolmentId: string;
  mode: SessionMode;
  /** Ignore this session when checking conflicts (reschedules). */
  excludeSessionId?: string;
}

export interface SlotCheckOptions {
  now: Date;
  /**
   * Admin-only: book outside the teacher's weekly availability after an
   * explicit confirmation. Double-booking is never overridable.
   */
  allowOutsideAvailability?: boolean;
}

export interface SlotCheckResult {
  /** Non-blocking notices the UI must show (e.g. availability override used). */
  warnings: string[];
}

/** Every invariant a scheduled class must satisfy. Pure; reads only `data`. */
export function checkSessionSlot(
  data: CampusData,
  input: SlotCheckInput,
  options: SlotCheckOptions,
): Result<SlotCheckResult> {
  const start = new Date(input.startsAtUtc).getTime();
  const end = new Date(input.endsAtUtc).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end))
    return fail('VALIDATION', 'The class time is invalid.');
  if (end <= start) return fail('VALIDATION', 'A class must end after it starts.');
  if (start < options.now.getTime()) return fail('IN_PAST', 'Classes cannot be scheduled in the past.');

  const teacher = data.teachers[input.teacherId];
  const student = data.students[input.studentId];
  const course = data.courses[input.courseId];
  const enrolment = data.enrolments[input.enrolmentId];
  if (!teacher) return fail('NOT_FOUND', 'Teacher not found.');
  if (!student) return fail('NOT_FOUND', 'Student not found.');
  if (!course) return fail('NOT_FOUND', 'Course not found.');
  if (!enrolment) return fail('NOT_FOUND', 'Enrolment not found.');

  if (enrolment.studentId !== student.id || enrolment.courseId !== course.id) {
    return fail('VALIDATION', 'The class does not match the enrolment.');
  }
  if (teacher.status !== 'active')
    return fail('VALIDATION', `${teacher.firstName} ${teacher.lastName} is not active.`);
  if (!teacher.languages.includes(course.language)) {
    return fail('VALIDATION', `${teacher.firstName} ${teacher.lastName} does not teach ${course.name}.`);
  }
  if (student.status !== 'active')
    return fail('VALIDATION', `${student.firstName} ${student.lastName} is not active.`);
  if (enrolment.status !== 'active') return fail('VALIDATION', 'The enrolment is not active.');
  if (!isModeAllowed(course, input.mode)) {
    return fail(
      'VALIDATION',
      `${course.name} is not offered ${input.mode === 'online' ? 'online' : 'in person'}.`,
    );
  }

  const durationMinutes = (end - start) / 60_000;
  if (durationMinutes !== course.durationMinutes) {
    return fail('VALIDATION', `${course.name} classes last ${course.durationMinutes} minutes.`);
  }

  const conflicts = findConflicts(data, input, input.excludeSessionId);
  if (conflicts.length > 0) {
    const details = conflicts.map((s) => {
      const who = s.teacherId === input.teacherId ? 'Teacher' : 'Student';
      return `${who} already has a class ${describeSessionTime(s)}`;
    });
    return fail('CONFLICT', 'This time overlaps another class.', details);
  }

  const warnings: string[] = [];
  if (!isWithinAvailability(teacher, input)) {
    if (!options.allowOutsideAvailability) {
      return fail(
        'OUTSIDE_AVAILABILITY',
        `This time is outside ${teacher.firstName} ${teacher.lastName}'s working hours.`,
      );
    }
    warnings.push(`Booked outside ${teacher.firstName} ${teacher.lastName}'s usual working hours.`);
  }
  return ok({ warnings });
}

export interface Occurrence extends Slot {
  date: IsoDate;
}

export const MAX_WEEKLY_OCCURRENCES = 8;

/**
 * Weekly occurrences that keep the same Toronto wall-clock time across
 * daylight-saving changes. Each occurrence is converted to UTC on its own.
 * Fails as a whole if any occurrence's time does not exist or is ambiguous.
 */
export function buildWeeklyOccurrences(
  startDate: IsoDate,
  time: WallTime,
  count: number,
  durationMinutes: number,
): Result<Occurrence[]> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_WEEKLY_OCCURRENCES) {
    return fail('VALIDATION', `Choose between 1 and ${MAX_WEEKLY_OCCURRENCES} classes.`);
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    return fail('VALIDATION', 'Class duration must be a positive number of minutes.');
  }
  const occurrences: Occurrence[] = [];
  for (let i = 0; i < count; i += 1) {
    const date = addDaysToIsoDate(startDate, i * 7);
    const start = torontoWallTimeToUtc(date, time);
    if (!start.ok) return start;
    occurrences.push({ date, startsAtUtc: start.value, endsAtUtc: addMinutes(start.value, durationMinutes) });
  }
  return ok(occurrences);
}
