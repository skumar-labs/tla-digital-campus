import { isAdmin, makeActivity, type CommandContext, type CommandOutcome } from './changes';
import { fail, ok, type Result } from './result';
import { isModeAllowed, sessionLabel } from './scheduling';
import {
  LANGUAGES,
  type CampusData,
  type ClassSession,
  type Course,
  type CourseCategory,
  type CourseFormat,
  type Language,
} from './types';

export const COURSE_FORMATS: readonly CourseFormat[] = ['online', 'inPerson', 'hybrid'];
export const COURSE_CATEGORIES: readonly CourseCategory[] = ['fluency', 'examPrep', 'coaching'];
export const COURSE_FORMAT_LABELS: Record<CourseFormat, string> = {
  online: 'Online',
  inPerson: 'In person',
  hybrid: 'Hybrid (online or in person)',
};
export const COURSE_CATEGORY_LABELS: Record<CourseCategory, string> = {
  fluency: 'Fluency',
  examPrep: 'Exam preparation',
  coaching: 'Coaching',
};
export const DURATION_OPTIONS = [30, 45, 60, 75, 90, 120] as const;

export interface CourseInput {
  name: string;
  language: Language;
  category: CourseCategory;
  format: CourseFormat;
  level: string | null;
  durationMinutes: number;
  description: string;
}

function validateCourseInput(data: CampusData, input: CourseInput, ignoreId?: string): Result<CourseInput> {
  const clean: CourseInput = {
    ...input,
    name: input.name.trim(),
    description: input.description.trim(),
    level: input.level?.trim() ? input.level.trim() : null,
  };
  if (clean.name.length < 3 || clean.name.length > 80)
    return fail('VALIDATION', 'Course name must be 3–80 characters.');
  if (!LANGUAGES.includes(clean.language)) return fail('VALIDATION', 'Choose a language.');
  if (!COURSE_CATEGORIES.includes(clean.category)) return fail('VALIDATION', 'Choose a category.');
  if (!COURSE_FORMATS.includes(clean.format)) return fail('VALIDATION', 'Choose a class format.');
  if (!Number.isInteger(clean.durationMinutes) || clean.durationMinutes < 15 || clean.durationMinutes > 240) {
    return fail('VALIDATION', 'Class duration must be between 15 and 240 minutes.');
  }
  if (clean.level && clean.level.length > 20)
    return fail('VALIDATION', 'Level must be 20 characters or fewer.');
  const duplicate = Object.values(data.courses).find(
    (c) => c.id !== ignoreId && c.name.toLowerCase() === clean.name.toLowerCase(),
  );
  if (duplicate) return fail('DUPLICATE', `A course named "${duplicate.name}" already exists.`);
  return ok(clean);
}

function futureScheduledSessionsForCourse(data: CampusData, courseId: string, now: Date): ClassSession[] {
  return Object.values(data.sessions)
    .filter((s) => s.courseId === courseId && s.status === 'scheduled' && new Date(s.startsAtUtc) > now)
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
}

export function activeEnrolmentCount(data: CampusData, courseId: string): number {
  return Object.values(data.enrolments).filter((e) => e.courseId === courseId && e.status === 'active')
    .length;
}

export function createCourse(
  data: CampusData,
  ctx: CommandContext,
  input: CourseInput,
): Result<CommandOutcome<Course>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can add courses.');
  const valid = validateCourseInput(data, input);
  if (!valid.ok) return valid;
  const course: Course = { id: ctx.newId('crs'), ...valid.value, status: 'active' };
  return ok({
    changes: {
      courses: [course],
      activity: [
        makeActivity(ctx, {
          entity: 'course',
          entityId: course.id,
          action: 'created',
          summary: `Added course ${course.name}.`,
        }),
      ],
    },
    message: `${course.name} has been added to the catalogue.`,
    value: course,
  });
}

/**
 * Edits a course without touching existing classes. Changes that would make
 * existing records inconsistent are rejected instead:
 * - language, once any enrolment references the course (teacher qualification);
 * - duration or format, while future scheduled classes depend on them.
 */
export function updateCourse(
  data: CampusData,
  ctx: CommandContext,
  courseId: string,
  input: CourseInput,
): Result<CommandOutcome<Course>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can edit courses.');
  const existing = data.courses[courseId];
  if (!existing) return fail('NOT_FOUND', 'Course not found.');
  const valid = validateCourseInput(data, input, courseId);
  if (!valid.ok) return valid;
  const next: Course = { ...existing, ...valid.value };

  if (
    next.language !== existing.language &&
    Object.values(data.enrolments).some((e) => e.courseId === courseId)
  ) {
    return fail(
      'INVALID_TRANSITION',
      'The language cannot change once students have enrolled. Create a new course instead.',
    );
  }
  const future = futureScheduledSessionsForCourse(data, courseId, ctx.now);
  if (next.durationMinutes !== existing.durationMinutes && future.length > 0) {
    return fail(
      'INVALID_TRANSITION',
      'The duration cannot change while classes are scheduled. Existing classes keep their length.',
      future.map((s) => sessionLabel(data, s)),
    );
  }
  const badMode = future.filter((s) => !isModeAllowed(next, s.mode));
  if (badMode.length > 0) {
    return fail(
      'INVALID_TRANSITION',
      'Upcoming classes use a format this change would no longer allow.',
      badMode.map((s) => sessionLabel(data, s)),
    );
  }
  return ok({
    changes: {
      courses: [next],
      activity: [
        makeActivity(ctx, {
          entity: 'course',
          entityId: courseId,
          action: 'updated',
          summary: `Updated course ${next.name}.`,
        }),
      ],
    },
    message: `${next.name} has been updated.`,
    value: next,
  });
}

/** Archiving hides a course from new enrolments; existing enrolments and classes are kept unchanged. */
export function setCourseArchived(
  data: CampusData,
  ctx: CommandContext,
  courseId: string,
  archived: boolean,
): Result<CommandOutcome<Course>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can archive courses.');
  const existing = data.courses[courseId];
  if (!existing) return fail('NOT_FOUND', 'Course not found.');
  const status = archived ? 'archived' : 'active';
  if (existing.status === status) return fail('INVALID_TRANSITION', `${existing.name} is already ${status}.`);
  const next: Course = { ...existing, status };
  const active = activeEnrolmentCount(data, courseId);
  return ok({
    changes: {
      courses: [next],
      activity: [
        makeActivity(ctx, {
          entity: 'course',
          entityId: courseId,
          action: archived ? 'archived' : 'restored',
          summary: `${archived ? 'Archived' : 'Restored'} course ${next.name}.`,
        }),
      ],
    },
    message: archived
      ? `${next.name} is archived. ${active > 0 ? `Its ${active} active enrolment${active === 1 ? '' : 's'} and their classes are unchanged.` : 'It can no longer be chosen for new enrolments.'}`
      : `${next.name} is available for new enrolments again.`,
    value: next,
  });
}

export function courseToInput(c: Course): CourseInput {
  return {
    name: c.name,
    language: c.language,
    category: c.category,
    format: c.format,
    level: c.level,
    durationMinutes: c.durationMinutes,
    description: c.description,
  };
}
