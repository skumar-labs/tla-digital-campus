import {
  makeActivity,
  makeNotification,
  nowIso,
  type ChangeSet,
  type CommandContext,
  type CommandOutcome,
} from './changes';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { describeSessionTime, sessionLabel } from './scheduling';
import {
  classesLeftOutsideAvailability,
  validateAvailabilityWindows,
  type AvailabilityWindowInput,
} from './teachers';
import { isIsoDate, torontoDateOf } from './time';
import {
  SKILLS,
  type Attendance,
  type CampusData,
  type ClassSession,
  type Enrolment,
  type Homework,
  type IsoDate,
  type Notification,
  type ProgressEntry,
  type SkillRatings,
  type Student,
  type Teacher,
  type Weekday,
} from './types';

/**
 * Teacher-side teaching workflow: lesson completion, homework, progress and
 * the teacher's own availability. Every command checks that the acting
 * teacher owns the records (a demo ownership rule, not authentication).
 */

export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const SCORE_MIN = 0;
export const SCORE_MAX = 100;

export const SKILL_LABELS: Record<(typeof SKILLS)[number], string> = {
  speaking: 'Speaking',
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
};

/** Internal coaching rubric labels for the 1–5 scale (not CEFR or exam bands). */
export const RATING_LABELS: Record<number, string> = {
  1: '1 · Beginning',
  2: '2 · Developing',
  3: '3 · Consistent',
  4: '4 · Confident',
  5: '5 · Independent',
};

export interface HomeworkDraft {
  title: string;
  instructions: string;
  dueDate: IsoDate;
}

export interface ProgressDraft {
  ratings: SkillRatings;
  /** Teacher's observation of the student's performance. */
  note: string;
  nextGoal: string;
}

export interface CompletionInput {
  sessionId: string;
  attendance: Attendance;
  topicsCovered: string;
  lessonNotes: string;
  homework: HomeworkDraft | null;
  progress: ProgressDraft | null;
}

export interface AssignHomeworkInput extends HomeworkDraft {
  /** The lesson the homework belongs to (Homework.sessionId is required by the model). */
  sessionId: string;
}

export interface ReviewHomeworkInput {
  homeworkId: string;
  feedback: string;
  /** Optional internal 0–100 score. */
  score: number | null;
}

export interface RecordProgressInput extends ProgressDraft {
  enrolmentId: string;
  /** Optional completed lesson this assessment refers to. */
  sessionId: string | null;
}

// ---------------------------------------------------------------------------
// Rules and derived values (pure, reused by the UI for live hints)

function actingTeacherId(ctx: CommandContext): string | null {
  return ctx.actor.role === 'teacher' ? ctx.actor.id : null;
}

/** Whether `teacherId` may complete the session now. Used by the command and to show the action. */
export function checkCompletionEligibility(
  session: ClassSession,
  teacherId: string | null,
  now: Date,
): Result<ClassSession> {
  if (!teacherId || session.teacherId !== teacherId) {
    return fail('FORBIDDEN', 'You can only complete your own lessons.');
  }
  if (session.status === 'completed') {
    return fail('DUPLICATE', 'This lesson has already been completed.');
  }
  if (session.status === 'cancelled') {
    return fail('INVALID_TRANSITION', 'A cancelled lesson cannot be completed.');
  }
  if (new Date(session.startsAtUtc).getTime() > now.getTime()) {
    return fail(
      'INVALID_TRANSITION',
      `This lesson can be completed once it starts (${describeSessionTime(session)}).`,
    );
  }
  return ok(session);
}

export function isHomeworkOverdue(homework: Homework, today: IsoDate): boolean {
  return homework.status === 'assigned' && homework.dueDate < today;
}

/** Lesson notes as stored: "Topics covered: …" then the notes, so students see both. */
export function composeLessonNotes(topicsCovered: string, lessonNotes: string): string {
  const topics = topicsCovered.trim();
  const notes = lessonNotes.trim();
  return topics ? `Topics covered: ${topics}\n\n${notes}` : notes;
}

function validateRatings(ratings: SkillRatings): string[] {
  return SKILLS.filter((skill) => {
    const value = ratings[skill];
    return !Number.isInteger(value) || value < RATING_MIN || value > RATING_MAX;
  }).map((skill) => `${SKILL_LABELS[skill]} must be a whole number from ${RATING_MIN} to ${RATING_MAX}.`);
}

export function validateProgressDraft(draft: ProgressDraft): Result<ProgressDraft> {
  const problems = validateRatings(draft.ratings);
  const note = draft.note.trim();
  const nextGoal = draft.nextGoal.trim();
  if (note.length < 3) problems.push('Add a short observation (at least 3 characters).');
  if (note.length > 500) problems.push('Keep the observation to 500 characters or fewer.');
  if (nextGoal.length > 200) problems.push('Keep the next goal to 200 characters or fewer.');
  if (problems.length > 0) return fail('VALIDATION', 'The progress entry is incomplete.', problems);
  return ok({ ratings: { ...draft.ratings }, note, nextGoal });
}

export function validateHomeworkDraft(draft: HomeworkDraft, today: IsoDate): Result<HomeworkDraft> {
  const problems: string[] = [];
  const title = draft.title.trim();
  const instructions = draft.instructions.trim();
  if (title.length < 3 || title.length > 100) problems.push('The title needs 3–100 characters.');
  if (instructions.length < 5 || instructions.length > 1000)
    problems.push('The instructions need 5–1,000 characters.');
  if (!isIsoDate(draft.dueDate)) problems.push('Choose a valid due date.');
  else if (draft.dueDate < today) problems.push('The due date cannot be in the past.');
  if (problems.length > 0) return fail('VALIDATION', 'The homework is incomplete.', problems);
  return ok({ title, instructions, dueDate: draft.dueDate });
}

function buildHomework(ctx: CommandContext, session: ClassSession, draft: HomeworkDraft): Homework {
  return {
    id: ctx.newId('hw'),
    sessionId: session.id,
    studentId: session.studentId,
    teacherId: session.teacherId,
    title: draft.title,
    instructions: draft.instructions,
    dueDate: draft.dueDate,
    status: 'assigned',
    assignedAtUtc: nowIso(ctx),
    studentResponse: null,
    submittedAtUtc: null,
    teacherFeedback: null,
    score: null,
    reviewedAtUtc: null,
  };
}

function buildProgress(
  ctx: CommandContext,
  enrolment: Enrolment,
  sessionId: string | null,
  draft: ProgressDraft,
): ProgressEntry {
  return {
    id: ctx.newId('prg'),
    studentId: enrolment.studentId,
    teacherId: enrolment.teacherId,
    enrolmentId: enrolment.id,
    sessionId,
    date: torontoDateOf(ctx.now),
    ratings: { ...draft.ratings },
    note: draft.note,
    nextGoal: draft.nextGoal,
    createdAtUtc: nowIso(ctx),
  };
}

function homeworkNotification(ctx: CommandContext, homework: Homework, teacher: Teacher): Notification {
  return makeNotification(ctx, {
    audienceRole: 'student',
    recipientId: homework.studentId,
    title: 'New homework',
    message: `${fullName(teacher)} assigned “${homework.title}”, due ${homework.dueDate}.`,
    link: '/student/homework',
  });
}

function progressNotification(ctx: CommandContext, entry: ProgressEntry, teacher: Teacher): Notification {
  return makeNotification(ctx, {
    audienceRole: 'student',
    recipientId: entry.studentId,
    title: 'Progress update',
    message: `${fullName(teacher)} recorded a progress check. Next goal: ${entry.nextGoal || 'see your progress page'}.`,
    link: '/student/progress',
  });
}

function lookup(
  data: CampusData,
  session: ClassSession,
): { student: Student; teacher: Teacher; courseName: string } | null {
  const student = data.students[session.studentId];
  const teacher = data.teachers[session.teacherId];
  if (!student || !teacher) return null;
  return { student, teacher, courseName: data.courses[session.courseId]?.name ?? 'Class' };
}

// ---------------------------------------------------------------------------
// Commands

/**
 * Completes a lesson: attendance, student-visible notes and, optionally, new
 * homework and a progress entry, all in one atomic ChangeSet.
 */
export function completeSession(
  data: CampusData,
  ctx: CommandContext,
  input: CompletionInput,
): Result<CommandOutcome<ClassSession>> {
  const found = data.sessions[input.sessionId];
  if (!found) return fail('NOT_FOUND', 'Lesson not found.');
  const eligible = checkCompletionEligibility(found, actingTeacherId(ctx), ctx.now);
  if (!eligible.ok) return eligible;
  const people = lookup(data, found);
  const enrolment = data.enrolments[found.enrolmentId];
  if (!people || !enrolment) return fail('NOT_FOUND', 'The lesson’s student or enrolment is missing.');

  const problems: string[] = [];
  if (input.attendance !== 'present' && input.attendance !== 'absent')
    problems.push('Record whether the student was present or absent.');
  const notes = input.lessonNotes.trim();
  if (notes.length < 3) problems.push('Write lesson notes for the student (at least 3 characters).');
  if (notes.length > 2000) problems.push('Keep lesson notes to 2,000 characters or fewer.');
  if (input.topicsCovered.trim().length > 300) problems.push('Keep topics to 300 characters or fewer.');
  if (input.progress && input.attendance === 'absent')
    problems.push('A progress entry needs the student to have attended. Record it at the next lesson.');
  if (problems.length > 0) return fail('VALIDATION', 'The lesson record is incomplete.', problems);

  const today = torontoDateOf(ctx.now);
  let homework: Homework | null = null;
  if (input.homework) {
    const draft = validateHomeworkDraft(input.homework, today);
    if (!draft.ok) return draft;
    homework = buildHomework(ctx, found, draft.value);
  }
  let progress: ProgressEntry | null = null;
  if (input.progress) {
    const draft = validateProgressDraft(input.progress);
    if (!draft.ok) return draft;
    progress = buildProgress(ctx, enrolment, found.id, draft.value);
  }

  const session: ClassSession = {
    ...found,
    status: 'completed',
    attendance: input.attendance,
    lessonNotes: composeLessonNotes(input.topicsCovered, notes),
    completedAtUtc: nowIso(ctx),
  };
  const { student, teacher, courseName } = people;
  const when = describeSessionTime(session);
  const notifications: Notification[] = [
    makeNotification(ctx, {
      audienceRole: 'student',
      recipientId: student.id,
      title: input.attendance === 'present' ? 'Lesson notes added' : 'Marked absent',
      message:
        input.attendance === 'present'
          ? `${fullName(teacher)} added notes for ${courseName}, ${when}.`
          : `You were marked absent from ${courseName}, ${when}. Notes from ${fullName(teacher)} are available.`,
      link: `/student/classes/${session.id}`,
    }),
  ];
  if (input.attendance === 'absent') {
    notifications.push(
      makeNotification(ctx, {
        audienceRole: 'admin',
        recipientId: null,
        title: 'Student absence recorded',
        message: `${fullName(student)} was absent from ${courseName} with ${fullName(teacher)}, ${when}.`,
        link: `/admin/students/${student.id}`,
      }),
    );
  }
  if (homework) notifications.push(homeworkNotification(ctx, homework, teacher));
  if (progress) notifications.push(progressNotification(ctx, progress, teacher));

  const extras = [homework && 'homework', progress && 'a progress entry'].filter(Boolean).join(' and ');
  const changes: ChangeSet = {
    sessions: [session],
    homework: homework ? [homework] : [],
    progressEntries: progress ? [progress] : [],
    notifications,
    activity: [
      makeActivity(ctx, {
        entity: 'session',
        entityId: session.id,
        action: 'completed',
        summary: `Completed ${courseName} with ${fullName(student)} (${input.attendance})${extras ? ` with ${extras}` : ''}.`,
      }),
    ],
  };
  return ok({
    changes,
    message: `Lesson completed. ${fullName(student)} was marked ${input.attendance}${extras ? `; ${extras} saved` : ''}.`,
    value: session,
  });
}

export function assignHomework(
  data: CampusData,
  ctx: CommandContext,
  input: AssignHomeworkInput,
): Result<CommandOutcome<Homework>> {
  const teacherId = actingTeacherId(ctx);
  if (!teacherId) return fail('FORBIDDEN', 'Only teachers assign homework.');
  const session = data.sessions[input.sessionId];
  if (!session) return fail('NOT_FOUND', 'Choose the lesson this homework belongs to.');
  if (session.teacherId !== teacherId)
    return fail('FORBIDDEN', 'You can only assign homework for your own lessons.');
  if (session.status === 'cancelled')
    return fail('INVALID_TRANSITION', 'Homework cannot be attached to a cancelled lesson.');
  const people = lookup(data, session);
  if (!people) return fail('NOT_FOUND', 'The lesson’s student is missing.');
  const draft = validateHomeworkDraft(input, torontoDateOf(ctx.now));
  if (!draft.ok) return draft;
  const homework = buildHomework(ctx, session, draft.value);
  return ok({
    changes: {
      homework: [homework],
      notifications: [homeworkNotification(ctx, homework, people.teacher)],
      activity: [
        makeActivity(ctx, {
          entity: 'homework',
          entityId: homework.id,
          action: 'assigned',
          summary: `Assigned “${homework.title}” to ${fullName(people.student)}.`,
        }),
      ],
    },
    message: `Homework assigned to ${fullName(people.student)}.`,
    value: homework,
  });
}

export function reviewHomework(
  data: CampusData,
  ctx: CommandContext,
  input: ReviewHomeworkInput,
): Result<CommandOutcome<Homework>> {
  const teacherId = actingTeacherId(ctx);
  if (!teacherId) return fail('FORBIDDEN', 'Only teachers review homework.');
  const existing = data.homework[input.homeworkId];
  if (!existing) return fail('NOT_FOUND', 'Homework not found.');
  if (existing.teacherId !== teacherId)
    return fail('FORBIDDEN', 'You can only review homework you assigned.');
  if (existing.status === 'reviewed') return fail('DUPLICATE', 'This homework has already been reviewed.');
  if (existing.status !== 'submitted')
    return fail('INVALID_TRANSITION', 'The student has not submitted this homework yet.');
  const feedback = input.feedback.trim();
  const problems: string[] = [];
  if (feedback.length < 3 || feedback.length > 1000) problems.push('Feedback needs 3–1,000 characters.');
  if (
    input.score !== null &&
    (!Number.isInteger(input.score) || input.score < SCORE_MIN || input.score > SCORE_MAX)
  )
    problems.push(`The score must be a whole number from ${SCORE_MIN} to ${SCORE_MAX}, or left blank.`);
  if (problems.length > 0) return fail('VALIDATION', 'The review is incomplete.', problems);
  const student = data.students[existing.studentId];
  const teacher = data.teachers[teacherId];
  const homework: Homework = {
    ...existing,
    status: 'reviewed',
    teacherFeedback: feedback,
    score: input.score,
    reviewedAtUtc: nowIso(ctx),
  };
  return ok({
    changes: {
      homework: [homework],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: homework.studentId,
          title: 'Homework reviewed',
          message: `${teacher ? fullName(teacher) : 'Your teacher'} left feedback on “${homework.title}”.`,
          link: '/student/homework',
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'homework',
          entityId: homework.id,
          action: 'reviewed',
          summary: `Reviewed “${homework.title}” for ${student ? fullName(student) : 'a student'}${input.score !== null ? ` (score ${input.score}/100)` : ''}.`,
        }),
      ],
    },
    message: `Feedback saved. ${student ? student.firstName : 'The student'} can now see it.`,
    value: homework,
  });
}

export function recordProgress(
  data: CampusData,
  ctx: CommandContext,
  input: RecordProgressInput,
): Result<CommandOutcome<ProgressEntry>> {
  const teacherId = actingTeacherId(ctx);
  if (!teacherId) return fail('FORBIDDEN', 'Only teachers record progress.');
  const enrolment = data.enrolments[input.enrolmentId];
  if (!enrolment) return fail('NOT_FOUND', 'Choose the student’s enrolment.');
  if (enrolment.teacherId !== teacherId)
    return fail('FORBIDDEN', 'You can only record progress for your own students.');
  if (enrolment.status === 'cancelled')
    return fail('INVALID_TRANSITION', 'Progress cannot be recorded on a cancelled enrolment.');
  if (input.sessionId !== null) {
    const session = data.sessions[input.sessionId];
    if (!session || session.enrolmentId !== enrolment.id)
      return fail('VALIDATION', 'The selected lesson does not belong to this enrolment.');
    if (session.status !== 'completed' || session.attendance !== 'present')
      return fail('INVALID_TRANSITION', 'Link progress only to a completed lesson the student attended.');
    if (Object.values(data.progressEntries).some((p) => p.sessionId === session.id))
      return fail('DUPLICATE', 'A progress entry already exists for that lesson.');
  }
  const draft = validateProgressDraft(input);
  if (!draft.ok) return draft;
  const entry = buildProgress(ctx, enrolment, input.sessionId, draft.value);
  const student = data.students[enrolment.studentId];
  const teacher = data.teachers[teacherId]!;
  return ok({
    changes: {
      progressEntries: [entry],
      notifications: [progressNotification(ctx, entry, teacher)],
      activity: [
        makeActivity(ctx, {
          entity: 'progress',
          entityId: entry.id,
          action: 'recorded',
          summary: `Recorded progress for ${student ? fullName(student) : 'a student'}.`,
        }),
      ],
    },
    message: `Progress recorded for ${student ? fullName(student) : 'the student'}.`,
    value: entry,
  });
}

/**
 * A teacher edits their own weekly windows. Same rules as the admin edit:
 * windows must be valid and non-overlapping, and no future class may be left
 * outside the new hours (classes already booked with an admin override are
 * tolerated and left unchanged).
 */
export function updateOwnAvailability(
  data: CampusData,
  ctx: CommandContext,
  windows: AvailabilityWindowInput[],
): Result<CommandOutcome<Teacher>> {
  const teacherId = actingTeacherId(ctx);
  if (!teacherId) return fail('FORBIDDEN', 'Only teachers edit their own availability here.');
  const existing = data.teachers[teacherId];
  if (!existing) return fail('NOT_FOUND', 'Teacher not found.');
  const valid = validateAvailabilityWindows(windows);
  if (!valid.ok) return valid;
  const uncovered = classesLeftOutsideAvailability(data, existing, valid.value, ctx.now);
  if (uncovered.length > 0) {
    return fail(
      'OUTSIDE_AVAILABILITY',
      'These upcoming classes would fall outside your working hours. Ask the academy to move them first.',
      uncovered.map((s) => sessionLabel(data, s)),
    );
  }
  const teacher: Teacher = {
    ...existing,
    availability: [...valid.value]
      .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
      .map((w) => ({
        id: ctx.newId(`avl-${teacherId}`),
        weekday: w.weekday as Weekday,
        start: w.start,
        end: w.end,
      })),
  };
  return ok({
    changes: {
      teachers: [teacher],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'admin',
          recipientId: null,
          title: 'Availability updated',
          message: `${fullName(teacher)} changed their weekly working hours.`,
          link: `/admin/teachers/${teacher.id}`,
        }),
      ],
      activity: [
        makeActivity(ctx, {
          entity: 'teacher',
          entityId: teacher.id,
          action: 'availability-updated',
          summary: `${fullName(teacher)} updated their availability.`,
        }),
      ],
    },
    message: 'Availability saved. New bookings use these hours straight away.',
    value: teacher,
  });
}

// ---------------------------------------------------------------------------
// Teacher-scoped read models

export interface TeacherStudentSummary {
  student: Student;
  /** Enrolments with this teacher only. */
  enrolments: Enrolment[];
  nextSession: ClassSession | null;
  attendance: { present: number; absent: number };
  homework: { assigned: number; submitted: number; reviewed: number; overdue: number };
  latestProgress: ProgressEntry | null;
}

/** Students with at least one enrolment with the teacher, with only that teacher's records. */
export function teacherStudentSummaries(
  data: CampusData,
  teacherId: string,
  now: Date,
): TeacherStudentSummary[] {
  const today = torontoDateOf(now);
  const byStudent = new Map<string, Enrolment[]>();
  for (const e of Object.values(data.enrolments)) {
    if (e.teacherId === teacherId) byStudent.set(e.studentId, [...(byStudent.get(e.studentId) ?? []), e]);
  }
  const sessions = Object.values(data.sessions).filter((s) => s.teacherId === teacherId);
  const homework = Object.values(data.homework).filter((h) => h.teacherId === teacherId);
  const progress = Object.values(data.progressEntries).filter((p) => p.teacherId === teacherId);
  const summaries: TeacherStudentSummary[] = [];
  for (const [studentId, enrolments] of byStudent) {
    const student = data.students[studentId];
    if (!student) continue;
    const mine = sessions.filter((s) => s.studentId === studentId);
    const hw = homework.filter((h) => h.studentId === studentId);
    const latest = progress
      .filter((p) => p.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtUtc.localeCompare(a.createdAtUtc))[0];
    summaries.push({
      student,
      enrolments,
      nextSession:
        mine
          .filter((s) => s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() > now.getTime())
          .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc))[0] ?? null,
      attendance: {
        present: mine.filter((s) => s.status === 'completed' && s.attendance === 'present').length,
        absent: mine.filter((s) => s.status === 'completed' && s.attendance === 'absent').length,
      },
      homework: {
        assigned: hw.filter((h) => h.status === 'assigned').length,
        submitted: hw.filter((h) => h.status === 'submitted').length,
        reviewed: hw.filter((h) => h.status === 'reviewed').length,
        overdue: hw.filter((h) => isHomeworkOverdue(h, today)).length,
      },
      latestProgress: latest ?? null,
    });
  }
  return summaries.sort((a, b) => fullName(a.student).localeCompare(fullName(b.student)));
}

/** Progress entries oldest first, optionally limited to one teacher's entries. */
export function progressHistory(data: CampusData, studentId: string, teacherId?: string): ProgressEntry[] {
  return Object.values(data.progressEntries)
    .filter((p) => p.studentId === studentId && (!teacherId || p.teacherId === teacherId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAtUtc.localeCompare(b.createdAtUtc));
}

/** Rating change per skill versus the previous entry (null for the first entry). */
export function ratingChanges(
  entries: ProgressEntry[],
): { entry: ProgressEntry; change: SkillRatings | null }[] {
  return entries.map((entry, i) => {
    const previous = entries[i - 1];
    if (!previous) return { entry, change: null };
    const change = {} as SkillRatings;
    for (const skill of SKILLS) change[skill] = entry.ratings[skill] - previous.ratings[skill];
    return { entry, change };
  });
}
