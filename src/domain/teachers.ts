import { isAdmin, makeActivity, type CommandContext, type CommandOutcome } from './changes';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { isWithinAvailability, sessionLabel } from './scheduling';
import { normalizeEmail } from './students';
import { isWallTime, wallTimeToMinutes, WEEKDAY_LABELS } from './time';
import {
  LANGUAGES,
  type AvailabilityWindow,
  type CampusData,
  type ClassSession,
  type Language,
  type Teacher,
  type TeacherStatus,
  type Weekday,
} from './types';

export interface AvailabilityWindowInput {
  weekday: Weekday;
  start: string;
  end: string;
}

export interface TeacherInput {
  firstName: string;
  lastName: string;
  email: string;
  languages: Language[];
  bio: string;
  status: TeacherStatus;
  availability: AvailabilityWindowInput[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks windows are well-formed and do not overlap on the same weekday (touching is fine). */
export function validateAvailabilityWindows(
  windows: AvailabilityWindowInput[],
): Result<AvailabilityWindowInput[]> {
  const problems: string[] = [];
  for (const w of windows) {
    if (!Number.isInteger(w.weekday) || w.weekday < 0 || w.weekday > 6) {
      problems.push('Each window needs a valid day of the week.');
      continue;
    }
    if (!isWallTime(w.start) || !isWallTime(w.end)) {
      problems.push(`${WEEKDAY_LABELS[w.weekday]}: enter times as HH:mm.`);
      continue;
    }
    if (wallTimeToMinutes(w.start) >= wallTimeToMinutes(w.end)) {
      problems.push(`${WEEKDAY_LABELS[w.weekday]} ${w.start}–${w.end}: the start must be before the end.`);
    }
  }
  if (problems.length > 0) return fail('VALIDATION', 'Some availability windows are invalid.', problems);

  const byDay = new Map<Weekday, AvailabilityWindowInput[]>();
  for (const w of windows) byDay.set(w.weekday, [...(byDay.get(w.weekday) ?? []), w]);
  for (const [day, list] of byDay) {
    const sorted = [...list].sort((a, b) => wallTimeToMinutes(a.start) - wallTimeToMinutes(b.start));
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (wallTimeToMinutes(cur.start) < wallTimeToMinutes(prev.end)) {
        problems.push(`${WEEKDAY_LABELS[day]}: ${prev.start}–${prev.end} overlaps ${cur.start}–${cur.end}.`);
      }
    }
  }
  if (problems.length > 0) return fail('VALIDATION', 'Availability windows overlap.', problems);
  return ok(windows);
}

export function futureScheduledSessionsForTeacher(
  data: CampusData,
  teacherId: string,
  now: Date,
): ClassSession[] {
  return Object.values(data.sessions)
    .filter(
      (s) =>
        s.teacherId === teacherId &&
        s.status === 'scheduled' &&
        new Date(s.startsAtUtc).getTime() > now.getTime(),
    )
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
}

/**
 * Future scheduled classes that proposed windows would push outside the
 * teacher's working hours. Classes already outside the current windows (booked
 * with an admin override) are tolerated: an availability edit never blocks on,
 * or silently alters, an override the admin already confirmed.
 */
export function classesLeftOutsideAvailability(
  data: CampusData,
  teacher: Teacher,
  windows: AvailabilityWindowInput[],
  now: Date,
): ClassSession[] {
  const proposed: Teacher = {
    ...teacher,
    availability: windows.map((w, i) => ({ id: `proposed-${i}`, ...w })),
  };
  return futureScheduledSessionsForTeacher(data, teacher.id, now).filter(
    (s) => isWithinAvailability(teacher, s) && !isWithinAvailability(proposed, s),
  );
}

function validateTeacherInput(
  data: CampusData,
  input: TeacherInput,
  ignoreId?: string,
): Result<TeacherInput> {
  const clean: TeacherInput = {
    ...input,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: normalizeEmail(input.email),
    bio: input.bio.trim(),
    languages: LANGUAGES.filter((l) => input.languages.includes(l)),
  };
  if (!clean.firstName || !clean.lastName) return fail('VALIDATION', 'First and last name are required.');
  if (!EMAIL_RE.test(clean.email)) return fail('VALIDATION', 'Enter a valid e-mail address.');
  if (clean.languages.length === 0)
    return fail('VALIDATION', 'Choose at least one language the teacher is qualified to teach.');
  if (clean.status !== 'active' && clean.status !== 'inactive')
    return fail('VALIDATION', 'Choose a valid status.');
  if (clean.bio.length > 500)
    return fail('VALIDATION', 'Qualifications and bio must be 500 characters or fewer.');
  const windows = validateAvailabilityWindows(clean.availability);
  if (!windows.ok) return windows;
  const duplicate = Object.values(data.teachers).find(
    (t) => t.id !== ignoreId && normalizeEmail(t.email) === clean.email,
  );
  if (duplicate) return fail('DUPLICATE', `${fullName(duplicate)} already uses ${clean.email}.`);
  return ok(clean);
}

function toWindows(
  teacherId: string,
  ctx: CommandContext,
  input: AvailabilityWindowInput[],
): AvailabilityWindow[] {
  return [...input]
    .sort((a, b) => a.weekday - b.weekday || wallTimeToMinutes(a.start) - wallTimeToMinutes(b.start))
    .map((w) => ({ id: ctx.newId(`avl-${teacherId}`), weekday: w.weekday, start: w.start, end: w.end }));
}

export function createTeacher(
  data: CampusData,
  ctx: CommandContext,
  input: TeacherInput,
): Result<CommandOutcome<Teacher>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can add teachers.');
  const valid = validateTeacherInput(data, input);
  if (!valid.ok) return valid;
  const id = ctx.newId('tch');
  const { availability, ...rest } = valid.value;
  const teacher: Teacher = { id, ...rest, availability: toWindows(id, ctx, availability) };
  return ok({
    changes: {
      teachers: [teacher],
      activity: [
        makeActivity(ctx, {
          entity: 'teacher',
          entityId: id,
          action: 'created',
          summary: `Added teacher ${fullName(teacher)}.`,
        }),
      ],
    },
    message: `${fullName(teacher)} has been added.`,
    value: teacher,
  });
}

/**
 * Edits a teacher. Rejected (with the affected classes listed) when it would
 * invalidate future scheduled classes: deactivation, removing a language
 * that a future class needs, or availability that no longer covers a class.
 */
export function updateTeacher(
  data: CampusData,
  ctx: CommandContext,
  teacherId: string,
  input: TeacherInput,
): Result<CommandOutcome<Teacher>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can edit teachers.');
  const existing = data.teachers[teacherId];
  if (!existing) return fail('NOT_FOUND', 'Teacher not found.');
  const valid = validateTeacherInput(data, input, teacherId);
  if (!valid.ok) return valid;

  const future = futureScheduledSessionsForTeacher(data, teacherId, ctx.now);
  if (valid.value.status === 'inactive' && existing.status === 'active' && future.length > 0) {
    return fail(
      'INVALID_TRANSITION',
      `${fullName(existing)} has ${future.length} upcoming class${future.length === 1 ? '' : 'es'}. Cancel or reassign them before deactivating.`,
      future.map((s) => sessionLabel(data, s)),
    );
  }

  const lostLanguage = future.filter((s) => {
    const course = data.courses[s.courseId];
    return course !== undefined && !valid.value.languages.includes(course.language);
  });
  if (lostLanguage.length > 0) {
    return fail(
      'INVALID_TRANSITION',
      'Upcoming classes still need a language you removed.',
      lostLanguage.map((s) => sessionLabel(data, s)),
    );
  }

  const { availability, ...rest } = valid.value;
  const teacher: Teacher = { ...existing, ...rest, availability: toWindows(teacherId, ctx, availability) };
  const uncovered = classesLeftOutsideAvailability(data, existing, availability, ctx.now);
  if (uncovered.length > 0) {
    return fail(
      'OUTSIDE_AVAILABILITY',
      'The new availability would leave upcoming classes outside working hours.',
      uncovered.map((s) => sessionLabel(data, s)),
    );
  }

  const statusChanged = existing.status !== teacher.status;
  return ok({
    changes: {
      teachers: [teacher],
      activity: [
        makeActivity(ctx, {
          entity: 'teacher',
          entityId: teacherId,
          action: statusChanged ? 'status-changed' : 'updated',
          summary: statusChanged
            ? `Marked ${fullName(teacher)} as ${teacher.status}.`
            : `Updated ${fullName(teacher)}'s profile or availability.`,
        }),
      ],
    },
    message: `${fullName(teacher)} has been updated.`,
    value: teacher,
  });
}

export function teacherToInput(t: Teacher): TeacherInput {
  return {
    firstName: t.firstName,
    lastName: t.lastName,
    email: t.email,
    languages: [...t.languages],
    bio: t.bio,
    status: t.status,
    availability: t.availability.map((w) => ({ weekday: w.weekday, start: w.start, end: w.end })),
  };
}
