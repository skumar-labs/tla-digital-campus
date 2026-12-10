import {
  addDaysToIsoDate,
  addMinutes,
  torontoDateOf,
  torontoWallTimeToUtcOrThrow,
  weekdayOfIsoDate,
} from '@/domain/time';
import type {
  ActivityEvent,
  AvailabilityWindow,
  CampusData,
  ClassSession,
  Course,
  Enrolment,
  Homework,
  Invoice,
  IsoDate,
  Notification,
  Payment,
  ProgressEntry,
  RescheduleRequest,
  SessionMode,
  Student,
  Teacher,
  WallTime,
  Weekday,
} from '@/domain/types';

/**
 * Deterministic demo seed.
 *
 * Everything is generated relative to the Toronto calendar date of `now`,
 * so the same date always produces the same data. All people, fees and
 * operational records are fictional. Only the course names follow the
 * academy's public catalogue.
 *
 * Scheduling layout (keeps seeded classes conflict-free and inside every
 * teacher's availability on any day of the week):
 * - Non-today classes use slot A (12:00) or slot B (14:00) Toronto time.
 *   12:00–16:00 is inside every teacher's window on every day.
 * - Each teacher uses each (day, slot) at most once.
 * - Today's classes use teacher-specific times (see todayTimes).
 * - Emma's completion-demo class is on the previous weekday at 16:00.
 */

export const SEED_IDS = {
  emma: 'stu-emma-wilson',
  sofia: 'tch-sofia-martinez',
  emmaEnrolment: 'enr-emma-es-a1',
  emmaCompletionSession: 'ses-emma-completion-demo',
  emmaRescheduleSession: 'ses-emma-reschedule-demo',
  emmaOpenInvoice: 'inv-emma-current',
  reminderInvoice: 'inv-diego-pte',
  pendingRequest: 'rr-arjun-pending',
} as const;

const SLOT_A: WallTime = '12:00';
const SLOT_B: WallTime = '14:00';

/** Seed-wide fictional label for in-person classes. */
export const IN_PERSON_LOCATION = 'TLA Toronto studio (demo location)';

function windows(id: string, spec: [Weekday[], WallTime, WallTime][]): AvailabilityWindow[] {
  const result: AvailabilityWindow[] = [];
  for (const [days, start, end] of spec) {
    for (const weekday of days)
      result.push({ id: `${id}-w${weekday}-${start.replace(':', '')}`, weekday, start, end });
  }
  return result;
}

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5];

function buildTeachers(): Teacher[] {
  return [
    {
      id: 'tch-sofia-martinez',
      firstName: 'Sofia',
      lastName: 'Martinez',
      email: 'sofia.martinez@example.com',
      languages: ['spanish'],
      status: 'active',
      bio: 'Spanish fluency coach focused on conversation confidence for beginners and professionals.',
      availability: windows('avl-sofia', [
        [WEEKDAYS, '09:00', '19:00'],
        [[6], '10:00', '16:00'],
        [[0], '11:00', '16:00'],
      ]),
    },
    {
      id: 'tch-daniel-okafor',
      firstName: 'Daniel',
      lastName: 'Okafor',
      email: 'daniel.okafor@example.com',
      languages: ['english'],
      status: 'active',
      bio: 'English exam-preparation coach for IELTS, CELPIP and PTE Core.',
      availability: windows('avl-daniel', [
        [WEEKDAYS, '08:00', '17:00'],
        [[6], '09:00', '16:00'],
        [[0], '11:00', '16:00'],
      ]),
    },
    {
      id: 'tch-camille-tremblay',
      firstName: 'Camille',
      lastName: 'Tremblay',
      email: 'camille.tremblay@example.com',
      languages: ['french', 'english'],
      status: 'active',
      bio: 'French exam coach (TEF, TCF, DELF) who also runs English interview coaching.',
      availability: windows('avl-camille', [
        [WEEKDAYS, '12:00', '21:00'],
        [[6], '10:00', '16:00'],
        [[0], '12:00', '16:00'],
      ]),
    },
  ];
}

function buildCourses(): Course[] {
  const c = (
    id: string,
    name: string,
    language: Course['language'],
    category: Course['category'],
    format: Course['format'],
    level: string | null,
    durationMinutes: number,
    description: string,
    status: Course['status'] = 'active',
  ): Course => ({ id, name, language, category, format, level, durationMinutes, description, status });

  return [
    c(
      'crs-es-a1',
      'Spanish Fluency A1',
      'spanish',
      'fluency',
      'hybrid',
      'A1',
      60,
      'Conversational Spanish foundations: greetings, everyday routines and confident first conversations.',
    ),
    c(
      'crs-es-a2',
      'Spanish Fluency A2',
      'spanish',
      'fluency',
      'hybrid',
      'A2',
      60,
      'Build everyday fluency: past tenses, travel situations and longer conversations.',
    ),
    c(
      'crs-es-b1',
      'Spanish Fluency B1 — Professional',
      'spanish',
      'fluency',
      'online',
      'B1',
      60,
      'Professional Spanish for meetings, presentations and workplace conversation.',
    ),
    c(
      'crs-en-ielts',
      'IELTS Preparation',
      'english',
      'examPrep',
      'online',
      null,
      90,
      'Targeted practice for all four IELTS modules with timed tasks and feedback.',
    ),
    c(
      'crs-en-celpip',
      'CELPIP Preparation',
      'english',
      'examPrep',
      'hybrid',
      null,
      90,
      'CELPIP-General strategies, mock tasks and speaking practice.',
    ),
    c(
      'crs-en-pte',
      'PTE Core Preparation',
      'english',
      'examPrep',
      'online',
      null,
      60,
      'PTE Core question types, pacing and scoring strategies.',
    ),
    c(
      'crs-en-interview',
      'Interview Coaching',
      'english',
      'coaching',
      'hybrid',
      null,
      60,
      'Mock interviews and feedback for clear, confident answers in English.',
    ),
    c(
      'crs-fr-tef-tcf',
      'TEF / TCF Preparation',
      'french',
      'examPrep',
      'online',
      null,
      90,
      'Preparation for TEF Canada and TCF Canada, including oral and written expression.',
    ),
    c(
      'crs-fr-delf',
      'DELF B2 Preparation',
      'french',
      'examPrep',
      'hybrid',
      'B2',
      90,
      'DELF B2 exam practice across comprehension and production tasks.',
    ),
    c(
      'crs-es-summer-intensive',
      'Spanish Summer Intensive',
      'spanish',
      'fluency',
      'online',
      'A2',
      90,
      'Retired short intensive format, kept for historical records.',
      'archived',
    ),
  ];
}

interface StudentSpec {
  id: string;
  firstName: string;
  lastName: string;
  status: Student['status'];
  goals: string;
  joinedOffset: number;
}

const STUDENT_SPECS: StudentSpec[] = [
  {
    id: 'stu-emma-wilson',
    firstName: 'Emma',
    lastName: 'Wilson',
    status: 'active',
    joinedOffset: -50,
    goals: 'Hold a relaxed conversation in Spanish before a family trip to Mexico.',
  },
  {
    id: 'stu-arjun-mehta',
    firstName: 'Arjun',
    lastName: 'Mehta',
    status: 'active',
    joinedOffset: -40,
    goals: 'Reach the IELTS band needed for a graduate program application.',
  },
  {
    id: 'stu-lucia-fernandes',
    firstName: 'Lucía',
    lastName: 'Fernandes',
    status: 'active',
    joinedOffset: -35,
    goals: 'Improve TEF Canada oral expression for a permanent residence application.',
  },
  {
    id: 'stu-kwame-asante',
    firstName: 'Kwame',
    lastName: 'Asante',
    status: 'active',
    joinedOffset: -30,
    goals: 'Build CELPIP speaking confidence and timing.',
  },
  {
    id: 'stu-mei-chen',
    firstName: 'Mei',
    lastName: 'Chen',
    status: 'active',
    joinedOffset: -60,
    goals: 'Move from basic Spanish to comfortable everyday conversation.',
  },
  {
    id: 'stu-omar-haddad',
    firstName: 'Omar',
    lastName: 'Haddad',
    status: 'active',
    joinedOffset: -20,
    goals: 'Prepare for engineering job interviews in English.',
  },
  {
    id: 'stu-hannah-kowalski',
    firstName: 'Hannah',
    lastName: 'Kowalski',
    status: 'active',
    joinedOffset: -25,
    goals: 'Pass the DELF B2 exam this spring.',
  },
  {
    id: 'stu-diego-ramirez',
    firstName: 'Diego',
    lastName: 'Ramírez',
    status: 'active',
    joinedOffset: -45,
    goals: 'Improve PTE Core listening and writing scores.',
  },
  {
    id: 'stu-aisha-rahman',
    firstName: 'Aisha',
    lastName: 'Rahman',
    status: 'active',
    joinedOffset: -28,
    goals: 'Use Spanish confidently in client meetings.',
  },
  {
    id: 'stu-liam-obrien',
    firstName: 'Liam',
    lastName: "O'Brien",
    status: 'active',
    joinedOffset: -18,
    goals: 'Learn travel Spanish for a year abroad.',
  },
  {
    id: 'stu-priya-nair',
    firstName: 'Priya',
    lastName: 'Nair',
    status: 'paused',
    joinedOffset: -55,
    goals: 'Resume CELPIP preparation after a work relocation.',
  },
  {
    id: 'stu-noah-bergstrom',
    firstName: 'Noah',
    lastName: 'Bergström',
    status: 'completed',
    joinedOffset: -90,
    goals: 'Completed a summer intensive; may return for A2.',
  },
];

interface EnrolmentSpec {
  id: string;
  studentId: string;
  teacherId: string;
  courseId: string;
  startOffset: number;
  status: Enrolment['status'];
  feeCents: number;
}

const ENROLMENT_SPECS: EnrolmentSpec[] = [
  {
    id: 'enr-emma-es-a1',
    studentId: 'stu-emma-wilson',
    teacherId: 'tch-sofia-martinez',
    courseId: 'crs-es-a1',
    startOffset: -45,
    status: 'active',
    feeCents: 48_000,
  },
  {
    id: 'enr-mei-es-a2',
    studentId: 'stu-mei-chen',
    teacherId: 'tch-sofia-martinez',
    courseId: 'crs-es-a2',
    startOffset: -55,
    status: 'active',
    feeCents: 48_000,
  },
  {
    id: 'enr-aisha-es-b1',
    studentId: 'stu-aisha-rahman',
    teacherId: 'tch-sofia-martinez',
    courseId: 'crs-es-b1',
    startOffset: -21,
    status: 'active',
    feeCents: 48_000,
  },
  {
    id: 'enr-liam-es-a1',
    studentId: 'stu-liam-obrien',
    teacherId: 'tch-sofia-martinez',
    courseId: 'crs-es-a1',
    startOffset: -14,
    status: 'active',
    feeCents: 48_000,
  },
  {
    id: 'enr-noah-es-intensive',
    studentId: 'stu-noah-bergstrom',
    teacherId: 'tch-sofia-martinez',
    courseId: 'crs-es-summer-intensive',
    startOffset: -80,
    status: 'completed',
    feeCents: 36_000,
  },
  {
    id: 'enr-arjun-ielts',
    studentId: 'stu-arjun-mehta',
    teacherId: 'tch-daniel-okafor',
    courseId: 'crs-en-ielts',
    startOffset: -35,
    status: 'active',
    feeCents: 68_000,
  },
  {
    id: 'enr-kwame-celpip',
    studentId: 'stu-kwame-asante',
    teacherId: 'tch-daniel-okafor',
    courseId: 'crs-en-celpip',
    startOffset: -25,
    status: 'active',
    feeCents: 68_000,
  },
  {
    id: 'enr-diego-pte',
    studentId: 'stu-diego-ramirez',
    teacherId: 'tch-daniel-okafor',
    courseId: 'crs-en-pte',
    startOffset: -40,
    status: 'active',
    feeCents: 56_000,
  },
  {
    id: 'enr-priya-celpip',
    studentId: 'stu-priya-nair',
    teacherId: 'tch-daniel-okafor',
    courseId: 'crs-en-celpip',
    startOffset: -50,
    status: 'paused',
    feeCents: 68_000,
  },
  {
    id: 'enr-lucia-tef',
    studentId: 'stu-lucia-fernandes',
    teacherId: 'tch-camille-tremblay',
    courseId: 'crs-fr-tef-tcf',
    startOffset: -30,
    status: 'active',
    feeCents: 68_000,
  },
  {
    id: 'enr-omar-interview',
    studentId: 'stu-omar-haddad',
    teacherId: 'tch-camille-tremblay',
    courseId: 'crs-en-interview',
    startOffset: -15,
    status: 'active',
    feeCents: 45_000,
  },
  {
    id: 'enr-hannah-delf',
    studentId: 'stu-hannah-kowalski',
    teacherId: 'tch-camille-tremblay',
    courseId: 'crs-fr-delf',
    startOffset: -20,
    status: 'active',
    feeCents: 68_000,
  },
];

/** Where a seeded class sits: a day offset plus slot A/B, or an explicit time. */
type When =
  | { offset: number; slot: 'A' | 'B' }
  | { offset: number; time: WallTime }
  | { previousWeekdayAt: WallTime }
  | { today: true };

interface SessionSpec {
  id: string;
  enrolmentId: string;
  when: When;
  mode: SessionMode;
  status: ClassSession['status'];
  attendance?: ClassSession['attendance'];
  notes?: string;
  cancellationReason?: string;
}

const SESSION_SPECS: SessionSpec[] = [
  // Sofia Martinez — Spanish
  {
    id: 'ses-emma-01',
    enrolmentId: 'enr-emma-es-a1',
    when: { offset: -13, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes:
      'Great start! We practised greetings and introductions. Review the vocabulary list for numbers 1–20.',
  },
  {
    id: 'ses-emma-02',
    enrolmentId: 'enr-emma-es-a1',
    when: { offset: -9, slot: 'A' },
    mode: 'inPerson',
    status: 'completed',
    attendance: 'present',
    notes: 'Covered daily routines and reflexive verbs. Your pronunciation of "rr" is improving.',
  },
  {
    id: 'ses-emma-03',
    enrolmentId: 'enr-emma-es-a1',
    when: { offset: -6, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'We talked about weekend plans using "ir a + infinitive". Homework: write about your weekend.',
  },
  {
    id: SEED_IDS.emmaCompletionSession,
    enrolmentId: 'enr-emma-es-a1',
    when: { previousWeekdayAt: '16:00' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: SEED_IDS.emmaRescheduleSession,
    enrolmentId: 'enr-emma-es-a1',
    when: { offset: 3, slot: 'A' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-emma-06',
    enrolmentId: 'enr-emma-es-a1',
    when: { offset: 10, slot: 'A' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-mei-01',
    enrolmentId: 'enr-mei-es-a2',
    when: { offset: -8, slot: 'B' },
    mode: 'inPerson',
    status: 'completed',
    attendance: 'present',
    notes: 'Preterite vs. imperfect practice through travel stories.',
  },
  {
    id: 'ses-mei-02',
    enrolmentId: 'enr-mei-es-a2',
    when: { offset: -4, slot: 'B' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'Ordering at a restaurant role-play. Homework: write a short restaurant review.',
  },
  {
    id: 'ses-mei-03',
    enrolmentId: 'enr-mei-es-a2',
    when: { today: true },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-mei-04',
    enrolmentId: 'enr-mei-es-a2',
    when: { offset: 2, slot: 'B' },
    mode: 'inPerson',
    status: 'scheduled',
  },
  {
    id: 'ses-aisha-01',
    enrolmentId: 'enr-aisha-es-b1',
    when: { offset: -5, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'Presenting quarterly results in Spanish; focus on connectors and formal register.',
  },
  {
    id: 'ses-aisha-02',
    enrolmentId: 'enr-aisha-es-b1',
    when: { offset: 6, slot: 'A' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-liam-01',
    enrolmentId: 'enr-liam-es-a1',
    when: { offset: -2, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'absent',
    notes: 'Missed class. Please review the alphabet and greetings worksheet before next time.',
  },
  {
    id: 'ses-liam-02',
    enrolmentId: 'enr-liam-es-a1',
    when: { offset: 8, slot: 'A' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-noah-01',
    enrolmentId: 'enr-noah-es-intensive',
    when: { offset: -14, slot: 'B' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'Final intensive session. Wonderful progress — consider continuing with A2.',
  },

  // Daniel Okafor — English exam preparation
  {
    id: 'ses-arjun-01',
    enrolmentId: 'enr-arjun-ielts',
    when: { offset: -7, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'IELTS Writing Task 2 structure. Essay homework assigned.',
  },
  {
    id: 'ses-arjun-02',
    enrolmentId: 'enr-arjun-ielts',
    when: { today: true },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-arjun-03',
    enrolmentId: 'enr-arjun-ielts',
    when: { offset: 5, slot: 'A' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-kwame-01',
    enrolmentId: 'enr-kwame-celpip',
    when: { offset: -10, slot: 'B' },
    mode: 'inPerson',
    status: 'completed',
    attendance: 'present',
    notes: 'CELPIP speaking tasks 1–4 with timing practice.',
  },
  {
    id: 'ses-kwame-02',
    enrolmentId: 'enr-kwame-celpip',
    when: { offset: -3, slot: 'B' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'Listening strategies; homework on describing a scene.',
  },
  {
    id: 'ses-kwame-03',
    enrolmentId: 'enr-kwame-celpip',
    when: { offset: 4, slot: 'A' },
    mode: 'inPerson',
    status: 'scheduled',
  },
  {
    id: 'ses-diego-01',
    enrolmentId: 'enr-diego-pte',
    when: { offset: -12, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'PTE Core summarize-written-text practice.',
  },
  {
    id: 'ses-diego-02',
    enrolmentId: 'enr-diego-pte',
    when: { offset: 1, slot: 'B' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-diego-03',
    enrolmentId: 'enr-diego-pte',
    when: { offset: 7, slot: 'B' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-priya-01',
    enrolmentId: 'enr-priya-celpip',
    when: { offset: -14, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'Last class before the pause. Keep practising task 5 at home.',
  },

  // Camille Tremblay — French exams and English interview coaching
  {
    id: 'ses-lucia-01',
    enrolmentId: 'enr-lucia-tef',
    when: { offset: -9, slot: 'B' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'TEF oral expression section A: asking for information.',
  },
  {
    id: 'ses-lucia-02',
    enrolmentId: 'enr-lucia-tef',
    when: { offset: -2, slot: 'B' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'Section B argumentation practice; strong improvement in fluency.',
  },
  {
    id: 'ses-lucia-03',
    enrolmentId: 'enr-lucia-tef',
    when: { today: true },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-lucia-04',
    enrolmentId: 'enr-lucia-tef',
    when: { offset: 5, slot: 'B' },
    mode: 'online',
    status: 'scheduled',
  },
  {
    id: 'ses-omar-01',
    enrolmentId: 'enr-omar-interview',
    when: { offset: -6, slot: 'B' },
    mode: 'inPerson',
    status: 'completed',
    attendance: 'present',
    notes: 'Behavioural questions with the STAR method.',
  },
  {
    id: 'ses-omar-02',
    enrolmentId: 'enr-omar-interview',
    when: { offset: 3, slot: 'B' },
    mode: 'inPerson',
    status: 'scheduled',
  },
  {
    id: 'ses-hannah-01',
    enrolmentId: 'enr-hannah-delf',
    when: { offset: -10, slot: 'A' },
    mode: 'online',
    status: 'completed',
    attendance: 'present',
    notes: 'DELF B2 written production: formal letter structure.',
  },
  {
    id: 'ses-hannah-02',
    enrolmentId: 'enr-hannah-delf',
    when: { offset: -3, slot: 'A' },
    mode: 'online',
    status: 'cancelled',
    cancellationReason: 'Cancelled by the academy at the student’s request (illness).',
  },
  {
    id: 'ses-hannah-03',
    enrolmentId: 'enr-hannah-delf',
    when: { offset: 2, slot: 'A' },
    mode: 'inPerson',
    status: 'scheduled',
  },
];

/** Most recent Monday–Friday strictly before `today`. */
export function previousWeekday(today: IsoDate): IsoDate {
  let date = addDaysToIsoDate(today, -1);
  while (weekdayOfIsoDate(date) === 0 || weekdayOfIsoDate(date) === 6) date = addDaysToIsoDate(date, -1);
  return date;
}

/** Today's class times per teacher, chosen to sit inside that weekday's availability. */
function todayTimes(today: IsoDate): Record<string, WallTime> {
  const weekday = weekdayOfIsoDate(today);
  const weekend = weekday === 0 || weekday === 6;
  return weekend
    ? { 'tch-daniel-okafor': '12:00', 'tch-sofia-martinez': '14:00', 'tch-camille-tremblay': '14:00' }
    : { 'tch-daniel-okafor': '15:00', 'tch-sofia-martinez': '17:00', 'tch-camille-tremblay': '18:30' };
}

function at(date: IsoDate, time: WallTime): string {
  return torontoWallTimeToUtcOrThrow(date, time);
}

export interface SeedClock {
  now: () => Date;
}

export const systemClock: SeedClock = { now: () => new Date() };

export function createSeed(clock: SeedClock): CampusData {
  const now = clock.now();
  const today = torontoDateOf(now);
  const day = (offset: number) => addDaysToIsoDate(today, offset);

  const teachers = buildTeachers();
  const courses = buildCourses();
  const courseById = new Map(courses.map((c) => [c.id, c]));

  const students: Student[] = STUDENT_SPECS.map((s) => ({
    id: s.id,
    firstName: s.firstName,
    lastName: s.lastName,
    email: `${s.firstName}.${s.lastName}`
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/'/g, '')
      .toLowerCase()
      .concat('@example.com'),
    status: s.status,
    goals: s.goals,
    createdAtUtc: at(day(s.joinedOffset), '10:00'),
  }));

  const enrolments: Enrolment[] = ENROLMENT_SPECS.map((e) => ({
    id: e.id,
    studentId: e.studentId,
    teacherId: e.teacherId,
    courseId: e.courseId,
    startDate: day(e.startOffset),
    status: e.status,
    agreedFeeCents: e.feeCents,
    createdAtUtc: at(day(e.startOffset - 1), '11:00'),
  }));
  const enrolmentById = new Map(enrolments.map((e) => [e.id, e]));

  const todayAt = todayTimes(today);
  const sessions: ClassSession[] = SESSION_SPECS.map((spec, index) => {
    const enrolment = enrolmentById.get(spec.enrolmentId);
    if (!enrolment) throw new Error(`Seed error: unknown enrolment ${spec.enrolmentId}`);
    const course = courseById.get(enrolment.courseId);
    if (!course) throw new Error(`Seed error: unknown course ${enrolment.courseId}`);

    let date: IsoDate;
    let time: WallTime;
    if ('today' in spec.when) {
      date = today;
      time = todayAt[enrolment.teacherId] ?? SLOT_A;
    } else if ('previousWeekdayAt' in spec.when) {
      date = previousWeekday(today);
      time = spec.when.previousWeekdayAt;
    } else if ('slot' in spec.when) {
      date = day(spec.when.offset);
      time = spec.when.slot === 'A' ? SLOT_A : SLOT_B;
    } else {
      date = day(spec.when.offset);
      time = spec.when.time;
    }
    const startsAtUtc = at(date, time);
    const endsAtUtc = addMinutes(startsAtUtc, course.durationMinutes);
    return {
      id: spec.id,
      enrolmentId: enrolment.id,
      studentId: enrolment.studentId,
      teacherId: enrolment.teacherId,
      courseId: course.id,
      startsAtUtc,
      endsAtUtc,
      mode: spec.mode,
      status: spec.status,
      meetingReference: spec.mode === 'online' ? `TLA-ROOM-${String(101 + index)}` : null,
      attendance: spec.attendance ?? 'notRecorded',
      lessonNotes: spec.notes ?? '',
      seriesId: null,
      completedAtUtc: spec.status === 'completed' ? endsAtUtc : null,
      cancelledAtUtc: spec.status === 'cancelled' ? at(addDaysToIsoDate(date, -1), '09:00') : null,
      cancellationReason: spec.cancellationReason ?? null,
    };
  });
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const sessionStart = (id: string) => {
    const s = sessionById.get(id);
    if (!s) throw new Error(`Seed error: unknown session ${id}`);
    return s;
  };
  const sessionDate = (id: string) => torontoDateOf(sessionStart(id).startsAtUtc);

  // Reschedule history -------------------------------------------------------
  const course60 = 60;
  const arjun = sessionStart('ses-arjun-03');
  const arjunProposedStart = at(day(6), SLOT_B);
  const mei = sessionStart('ses-mei-04');
  const meiOriginalStart = at(day(1), SLOT_A);
  const kwame = sessionStart('ses-kwame-03');
  const kwameProposedStart = at(day(1), SLOT_B);
  const rescheduleRequests: RescheduleRequest[] = [
    {
      id: SEED_IDS.pendingRequest,
      sessionId: arjun.id,
      requestedByStudentId: arjun.studentId,
      originalStartsAtUtc: arjun.startsAtUtc,
      originalEndsAtUtc: arjun.endsAtUtc,
      proposedStartsAtUtc: arjunProposedStart,
      proposedEndsAtUtc: addMinutes(arjunProposedStart, 90),
      reason: 'My work shift changed that day. Could we move to the next afternoon?',
      status: 'pending',
      createdAtUtc: at(day(-1), '19:15'),
      resolvedAtUtc: null,
      decisionNote: null,
    },
    {
      id: 'rr-mei-approved',
      sessionId: mei.id,
      requestedByStudentId: mei.studentId,
      originalStartsAtUtc: meiOriginalStart,
      originalEndsAtUtc: addMinutes(meiOriginalStart, course60),
      proposedStartsAtUtc: mei.startsAtUtc,
      proposedEndsAtUtc: mei.endsAtUtc,
      reason: 'I have a dentist appointment at noon.',
      status: 'approved',
      createdAtUtc: at(day(-3), '08:30'),
      resolvedAtUtc: at(day(-2), '10:05'),
      decisionNote: 'Approved — see you at the studio.',
    },
    {
      id: 'rr-kwame-declined',
      sessionId: kwame.id,
      requestedByStudentId: kwame.studentId,
      originalStartsAtUtc: kwame.startsAtUtc,
      originalEndsAtUtc: kwame.endsAtUtc,
      proposedStartsAtUtc: kwameProposedStart,
      proposedEndsAtUtc: addMinutes(kwameProposedStart, 90),
      reason: 'Could we meet earlier in the week?',
      status: 'declined',
      createdAtUtc: at(day(-4), '17:40'),
      resolvedAtUtc: at(day(-3), '09:20'),
      decisionNote: 'Daniel already has a class at that time. Please propose another slot.',
    },
  ];

  // Homework -------------------------------------------------------------------
  const hw = (
    id: string,
    sessionId: string,
    title: string,
    instructions: string,
    dueOffsetFromSession: number,
    status: Homework['status'],
    extra: Partial<Homework> = {},
  ): Homework => {
    const s = sessionStart(sessionId);
    return {
      id,
      sessionId,
      studentId: s.studentId,
      teacherId: s.teacherId,
      title,
      instructions,
      dueDate: addDaysToIsoDate(sessionDate(sessionId), dueOffsetFromSession),
      status,
      assignedAtUtc: s.endsAtUtc,
      studentResponse: null,
      submittedAtUtc: null,
      teacherFeedback: null,
      score: null,
      reviewedAtUtc: null,
      ...extra,
    };
  };

  const homework: Homework[] = [
    hw(
      'hw-emma-intro',
      'ses-emma-01',
      'Introduce yourself',
      'Write 5–6 sentences introducing yourself: name, city, work and one hobby.',
      3,
      'reviewed',
      {
        studentResponse: 'Hola, me llamo Emma. Vivo en Toronto. Soy diseñadora. Me gusta cocinar y nadar.',
        submittedAtUtc: at(day(-11), '20:10'),
        teacherFeedback:
          '¡Muy bien, Emma! Clear sentences. Next time try adding where you are from: "Soy de…".',
        score: 85,
        reviewedAtUtc: at(day(-10), '09:30'),
      },
    ),
    hw(
      'hw-emma-weekend',
      'ses-emma-03',
      'Write about your weekend plans',
      'Write 6–8 sentences about your plans for the weekend using "ir a + infinitive". Include at least two time expressions (el sábado, por la tarde…).',
      8,
      'assigned',
    ),
    hw(
      'hw-mei-review',
      'ses-mei-02',
      'Restaurant review',
      'Write a short review (80–100 words) of a restaurant you visited, using the preterite.',
      4,
      'submitted',
      {
        studentResponse:
          'El sábado pasado fui a un restaurante peruano en Queen Street. Pedí ceviche y mi amiga comió lomo saltado. La comida estuvo deliciosa pero el servicio fue un poco lento…',
        submittedAtUtc: at(day(-1), '21:05'),
      },
    ),
    hw(
      'hw-arjun-essay',
      'ses-arjun-01',
      'IELTS Writing Task 2 essay',
      'Write a 250-word essay: "Some people think universities should focus on job skills. To what extent do you agree?"',
      9,
      'assigned',
    ),
    hw(
      'hw-kwame-scene',
      'ses-kwame-02',
      'Describe a scene (CELPIP Task 3)',
      'Record notes for a 60-second description of a busy park scene, then write the script.',
      3,
      'submitted',
      {
        studentResponse:
          'In this picture I can see a busy park on a sunny afternoon. On the left, two children are flying a kite…',
        submittedAtUtc: at(day(-1), '18:45'),
      },
    ),
    hw(
      'hw-lucia-letter',
      'ses-lucia-01',
      'Formal email request',
      'Write a formal email (120 words) asking for information about a language course.',
      4,
      'reviewed',
      {
        studentResponse:
          'Madame, Monsieur, je me permets de vous écrire afin d’obtenir des renseignements sur…',
        submittedAtUtc: at(day(-6), '19:00'),
        teacherFeedback:
          'Très bon registre formel. Watch agreement with "renseignements" (masculine plural).',
        score: 78,
        reviewedAtUtc: at(day(-5), '12:30'),
      },
    ),
    hw(
      'hw-omar-star',
      'ses-omar-01',
      'Prepare three STAR stories',
      'Prepare three STAR answers: a conflict, a deadline and a leadership example.',
      7,
      'assigned',
    ),
  ];

  // Progress -------------------------------------------------------------------
  const progress = (
    id: string,
    sessionId: string,
    ratings: [number, number, number, number],
    note: string,
    nextGoal: string,
  ): ProgressEntry => {
    const s = sessionStart(sessionId);
    return {
      id,
      studentId: s.studentId,
      teacherId: s.teacherId,
      enrolmentId: s.enrolmentId,
      sessionId,
      date: sessionDate(sessionId),
      ratings: { speaking: ratings[0], listening: ratings[1], reading: ratings[2], writing: ratings[3] },
      note,
      nextGoal,
      createdAtUtc: s.endsAtUtc,
    };
  };

  const progressEntries: ProgressEntry[] = [
    progress(
      'prg-emma-01',
      'ses-emma-01',
      [2, 2, 2, 1],
      'Confident with greetings; hesitant when forming questions.',
      'Ask three questions about someone’s day.',
    ),
    progress(
      'prg-emma-02',
      'ses-emma-02',
      [2, 3, 2, 2],
      'Better listening comprehension; reflexive verbs need practice.',
      'Describe your morning routine in 5 sentences.',
    ),
    progress(
      'prg-emma-03',
      'ses-emma-03',
      [3, 3, 3, 2],
      'Speaking more fluently about future plans.',
      'Use "ir a + infinitive" without notes.',
    ),
    progress(
      'prg-mei-01',
      'ses-mei-01',
      [3, 3, 4, 3],
      'Good narrative structure; mixes preterite and imperfect.',
      'Tell a story with clear background vs. events.',
    ),
    progress(
      'prg-mei-02',
      'ses-mei-02',
      [4, 3, 4, 3],
      'Natural role-play; strong vocabulary.',
      'Write a 100-word review using the preterite.',
    ),
    progress(
      'prg-arjun-01',
      'ses-arjun-01',
      [3, 4, 4, 3],
      'Solid ideas; paragraph cohesion can improve.',
      'Use linking words in every paragraph.',
    ),
    progress(
      'prg-lucia-01',
      'ses-lucia-01',
      [3, 3, 4, 3],
      'Accurate questions; needs faster responses.',
      'Answer section A prompts within the time limit.',
    ),
    progress(
      'prg-lucia-02',
      'ses-lucia-02',
      [4, 3, 4, 3],
      'Argumentation is clearer and more persuasive.',
      'Add counter-arguments in section B.',
    ),
    progress(
      'prg-kwame-01',
      'ses-kwame-01',
      [3, 4, 3, 3],
      'Good pace; sometimes runs out of time on task 4.',
      'Plan answers in 30 seconds.',
    ),
    progress(
      'prg-aisha-01',
      'ses-aisha-01',
      [4, 4, 4, 3],
      'Professional vocabulary is growing quickly.',
      'Practise a 3-minute presentation.',
    ),
    progress(
      'prg-hannah-01',
      'ses-hannah-01',
      [3, 3, 4, 4],
      'Clear letter structure and register.',
      'Write a 250-word opinion essay.',
    ),
  ];

  // Invoices and payments -------------------------------------------------------
  let invoiceNumber = 1040;
  const invoice = (
    id: string,
    enrolmentId: string,
    issuedOffset: number,
    dueOffset: number,
    amountCents: number,
    description: string,
  ): Invoice => {
    const e = enrolmentById.get(enrolmentId);
    if (!e) throw new Error(`Seed error: unknown enrolment ${enrolmentId}`);
    invoiceNumber += 1;
    return {
      id,
      studentId: e.studentId,
      enrolmentId,
      reference: `TLA-INV-${invoiceNumber}`,
      description,
      issuedDate: day(issuedOffset),
      dueDate: day(dueOffset),
      amountCents,
      createdAtUtc: at(day(issuedOffset), '09:00'),
    };
  };

  const invoices: Invoice[] = [
    invoice(
      'inv-noah-intensive',
      'enr-noah-es-intensive',
      -80,
      -66,
      36_000,
      'Spanish Summer Intensive — 4 classes',
    ),
    invoice('inv-emma-first', 'enr-emma-es-a1', -45, -31, 48_000, 'Spanish Fluency A1 — classes 1–8'),
    invoice('inv-mei-a2', 'enr-mei-es-a2', -25, -11, 48_000, 'Spanish Fluency A2 — 8 classes'),
    invoice('inv-priya-celpip', 'enr-priya-celpip', -35, -14, 68_000, 'CELPIP Preparation — 8 classes'),
    invoice('inv-diego-pte', 'enr-diego-pte', -30, -9, 56_000, 'PTE Core Preparation — 8 classes'),
    invoice('inv-arjun-ielts', 'enr-arjun-ielts', -20, -6, 68_000, 'IELTS Preparation — 8 classes'),
    invoice('inv-lucia-tef', 'enr-lucia-tef', -15, -1, 68_000, 'TEF / TCF Preparation — 8 classes'),
    invoice('inv-omar-interview', 'enr-omar-interview', -12, 2, 45_000, 'Interview Coaching — 6 sessions'),
    invoice('inv-kwame-celpip', 'enr-kwame-celpip', -10, 10, 68_000, 'CELPIP Preparation — 8 classes'),
    invoice('inv-liam-a1', 'enr-liam-es-a1', -9, 5, 48_000, 'Spanish Fluency A1 — 8 classes'),
    invoice(SEED_IDS.emmaOpenInvoice, 'enr-emma-es-a1', -6, 8, 48_000, 'Spanish Fluency A1 — classes 9–16'),
    invoice('inv-hannah-delf', 'enr-hannah-delf', -4, 10, 68_000, 'DELF B2 Preparation — 8 classes'),
    invoice(
      'inv-aisha-b1',
      'enr-aisha-es-b1',
      -2,
      12,
      48_000,
      'Spanish Fluency B1 — Professional, 8 classes',
    ),
  ];

  const payment = (
    id: string,
    invoiceId: string,
    amountCents: number,
    receivedOffset: number,
    method: Payment['method'],
    reference: string,
  ): Payment => ({
    id,
    invoiceId,
    amountCents,
    receivedDate: day(receivedOffset),
    method,
    reference,
    clientRequestId: `seed-${id}`,
    createdAtUtc: at(day(receivedOffset), '13:00'),
  });

  const payments: Payment[] = [
    payment('pay-noah-1', 'inv-noah-intensive', 36_000, -70, 'transfer', 'E-transfer (demo)'),
    payment('pay-emma-1', 'inv-emma-first', 48_000, -40, 'transfer', 'E-transfer (demo)'),
    payment('pay-mei-1', 'inv-mei-a2', 48_000, -12, 'card', 'Card at studio (demo)'),
    payment('pay-priya-1', 'inv-priya-celpip', 30_000, -30, 'cash', 'Cash receipt #2207 (demo)'),
    payment('pay-arjun-1', 'inv-arjun-ielts', 34_000, -18, 'transfer', 'E-transfer (demo)'),
    payment('pay-arjun-2', 'inv-arjun-ielts', 34_000, -3, 'transfer', 'E-transfer (demo)'),
    payment('pay-lucia-1', 'inv-lucia-tef', 68_000, -1, 'transfer', 'E-transfer (demo)'),
    payment('pay-omar-1', 'inv-omar-interview', 45_000, -5, 'card', 'Card at studio (demo)'),
    payment('pay-kwame-1', 'inv-kwame-celpip', 20_000, -8, 'cash', 'Cash receipt #2231 (demo)'),
    payment('pay-liam-1', 'inv-liam-a1', 48_000, -2, 'transfer', 'E-transfer (demo)'),
  ];

  // Notifications ---------------------------------------------------------------
  let ntf = 0;
  const notify = (
    audienceRole: Notification['audienceRole'],
    recipientId: string | null,
    title: string,
    message: string,
    offset: number,
    time: WallTime,
    read: boolean,
    link: string | null = null,
  ): Notification => {
    ntf += 1;
    const createdAtUtc = at(day(offset), time);
    return {
      id: `ntf-seed-${String(ntf).padStart(2, '0')}`,
      audienceRole,
      recipientId,
      title,
      message,
      link,
      createdAtUtc,
      readAtUtc: read ? addMinutes(createdAtUtc, 45) : null,
      simulated: false,
    };
  };

  const notifications: Notification[] = [
    notify(
      'admin',
      null,
      'New reschedule request',
      'Arjun Mehta asked to move an IELTS class.',
      -1,
      '19:16',
      false,
      '/admin/requests',
    ),
    notify(
      'admin',
      null,
      'Invoice overdue',
      'TLA-INV-1045 for Diego Ramírez is past its due date.',
      -8,
      '08:00',
      false,
      '/admin/payments',
    ),
    notify('admin', null, 'Homework submitted', 'Mei Chen submitted "Restaurant review".', -1, '21:06', true),
    notify(
      'teacher',
      'tch-sofia-martinez',
      'Homework ready for review',
      'Mei Chen submitted "Restaurant review".',
      -1,
      '21:06',
      false,
      '/teacher/homework',
    ),
    notify(
      'teacher',
      'tch-sofia-martinez',
      'Lesson awaiting completion',
      'Record attendance and notes for Emma Wilson’s Spanish A1 class.',
      -1,
      '18:00',
      false,
      '/teacher/schedule',
    ),
    notify(
      'teacher',
      'tch-daniel-okafor',
      'Reschedule requested',
      'Arjun Mehta asked to move an IELTS class. The academy will confirm.',
      -1,
      '19:16',
      false,
    ),
    notify(
      'teacher',
      'tch-daniel-okafor',
      'Homework ready for review',
      'Kwame Asante submitted "Describe a scene".',
      -1,
      '18:46',
      false,
      '/teacher/homework',
    ),
    notify(
      'teacher',
      'tch-camille-tremblay',
      'Class cancelled',
      'Hannah Kowalski’s DELF class was cancelled by the academy.',
      -4,
      '09:00',
      true,
    ),
    notify(
      'student',
      'stu-emma-wilson',
      'New homework',
      'Sofia assigned "Write about your weekend plans".',
      -6,
      '13:05',
      false,
      '/student/homework',
    ),
    notify(
      'student',
      'stu-emma-wilson',
      'New invoice',
      'Invoice TLA-INV-1051 for Spanish Fluency A1 has been issued.',
      -6,
      '09:01',
      true,
      '/student/payments',
    ),
    notify(
      'student',
      'stu-mei-chen',
      'Reschedule approved',
      'Your Spanish class has moved. Check My classes for the new time.',
      -2,
      '10:06',
      true,
      '/student/classes',
    ),
    notify(
      'student',
      'stu-kwame-asante',
      'Reschedule declined',
      'Daniel already has a class at that time. Please propose another slot.',
      -3,
      '09:21',
      false,
      '/student/classes',
    ),
    notify(
      'student',
      'stu-arjun-mehta',
      'Request received',
      'Your reschedule request is waiting for the academy’s decision.',
      -1,
      '19:16',
      true,
    ),
  ];

  // Activity -------------------------------------------------------------------
  const activity: ActivityEvent[] = [
    {
      id: 'act-seed-01',
      actor: { role: 'admin', id: null },
      entity: 'payment',
      entityId: 'pay-lucia-1',
      action: 'recorded',
      summary: 'Recorded a $680.00 payment from Lucía Fernandes.',
      atUtc: at(day(-1), '13:00'),
    },
    {
      id: 'act-seed-02',
      actor: { role: 'student', id: 'stu-arjun-mehta' },
      entity: 'rescheduleRequest',
      entityId: SEED_IDS.pendingRequest,
      action: 'requested',
      summary: 'Arjun Mehta requested to reschedule an IELTS class.',
      atUtc: at(day(-1), '19:15'),
    },
    {
      id: 'act-seed-03',
      actor: { role: 'student', id: 'stu-mei-chen' },
      entity: 'homework',
      entityId: 'hw-mei-review',
      action: 'submitted',
      summary: 'Mei Chen submitted "Restaurant review".',
      atUtc: at(day(-1), '21:05'),
    },
    {
      id: 'act-seed-04',
      actor: { role: 'admin', id: null },
      entity: 'rescheduleRequest',
      entityId: 'rr-mei-approved',
      action: 'approved',
      summary: 'Approved Mei Chen’s reschedule request.',
      atUtc: at(day(-2), '10:05'),
    },
  ];

  const byId = <T extends { id: string }>(items: T[]): Record<string, T> => {
    const record: Record<string, T> = {};
    for (const item of items) {
      if (record[item.id]) throw new Error(`Seed error: duplicate id ${item.id}`);
      record[item.id] = item;
    }
    return record;
  };

  return {
    students: byId(students),
    teachers: byId(teachers),
    courses: byId(courses),
    enrolments: byId(enrolments),
    sessions: byId(sessions),
    rescheduleRequests: byId(rescheduleRequests),
    homework: byId(homework),
    progressEntries: byId(progressEntries),
    invoices: byId(invoices),
    payments: byId(payments),
    notifications: byId(notifications),
    activity: byId(activity),
    settings: {
      seedReferenceDate: today,
      seededAtUtc: now.toISOString(),
      staleAfterDays: 2,
    },
  };
}

/** Default demo personas (restored on reset). */
export const DEFAULT_PERSONAS = {
  teacherId: SEED_IDS.sofia,
  studentId: SEED_IDS.emma,
} as const;
