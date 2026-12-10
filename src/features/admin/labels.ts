import { fullName } from '@/domain/names';
import type { CampusData, CourseFormat, Enrolment, SessionMode } from '@/domain/types';

export const SESSION_MODE_LABELS: Record<SessionMode, string> = {
  online: 'Online',
  inPerson: 'In person',
};

/** "Emma Wilson — Spanish Fluency A1 with Sofia Martinez" */
export function enrolmentLabel(data: CampusData, enrolment: Enrolment): string {
  const student = data.students[enrolment.studentId];
  const course = data.courses[enrolment.courseId];
  const teacher = data.teachers[enrolment.teacherId];
  return `${student ? fullName(student) : 'Unknown student'} — ${course?.name ?? 'Unknown course'} with ${
    teacher ? fullName(teacher) : 'unknown teacher'
  }`;
}

/** Active enrolments, optionally limited to one student or teacher, sorted by label. */
export function activeEnrolments(
  data: CampusData,
  filter: { studentId?: string; teacherId?: string } = {},
): Enrolment[] {
  return Object.values(data.enrolments)
    .filter(
      (e) =>
        e.status === 'active' &&
        (!filter.studentId || e.studentId === filter.studentId) &&
        (!filter.teacherId || e.teacherId === filter.teacherId),
    )
    .sort((a, b) => enrolmentLabel(data, a).localeCompare(enrolmentLabel(data, b)));
}

/** A demo-only context for dry-running pure commands (previews). Never applied to state. */
export function previewContext(now: Date) {
  let n = 0;
  return {
    now,
    actor: { role: 'admin' as const, id: null },
    newId: (prefix: string) => `${prefix}-preview-${++n}`,
  };
}

/** Session formats a course allows. */
export function modesFor(format: CourseFormat | undefined): SessionMode[] {
  if (format === 'online') return ['online'];
  if (format === 'inPerson') return ['inPerson'];
  return ['online', 'inPerson'];
}
