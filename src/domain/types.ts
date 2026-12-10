/**
 * Domain entities for TLA Digital Campus (demo).
 *
 * Conventions
 * - IDs are stable strings. Never use array indexes as identity.
 * - Instants are UTC ISO-8601 strings (suffix `Utc`), displayed in America/Toronto.
 * - Date-only values are `YYYY-MM-DD` strings (type `IsoDate`), interpreted in Toronto.
 * - Wall-clock times are `HH:mm` strings (type `WallTime`), interpreted in Toronto.
 * - Money is CAD integer cents (suffix `Cents`).
 */

export type IsoDate = string; // YYYY-MM-DD
export type IsoInstant = string; // e.g. 2026-12-09T21:00:00.000Z
export type WallTime = string; // HH:mm (24h, Toronto)

export type Role = 'admin' | 'teacher' | 'student';
export type Language = 'spanish' | 'english' | 'french';

export const LANGUAGES: readonly Language[] = ['spanish', 'english', 'french'];
export const LANGUAGE_LABELS: Record<Language, string> = {
  spanish: 'Spanish',
  english: 'English',
  french: 'French',
};

// ---------------------------------------------------------------------------
// People

export type StudentStatus = 'active' | 'paused' | 'completed';

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: StudentStatus;
  goals: string;
  createdAtUtc: IsoInstant;
}

export type TeacherStatus = 'active' | 'inactive';

/** 0 = Sunday … 6 = Saturday (matches Date#getDay / date-fns). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A weekly working window in Toronto wall-clock time. */
export interface AvailabilityWindow {
  id: string;
  weekday: Weekday;
  start: WallTime;
  end: WallTime;
}

export interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  languages: Language[];
  status: TeacherStatus;
  bio: string;
  availability: AvailabilityWindow[];
}

// ---------------------------------------------------------------------------
// Catalogue and enrolment

export type CourseFormat = 'online' | 'inPerson' | 'hybrid';
export type CourseStatus = 'active' | 'archived';
export type CourseCategory = 'fluency' | 'examPrep' | 'coaching';

export interface Course {
  id: string;
  name: string;
  language: Language;
  category: CourseCategory;
  format: CourseFormat;
  /** CEFR level or exam label; exam courses need not have CEFR levels. */
  level: string | null;
  durationMinutes: number;
  description: string;
  status: CourseStatus;
}

export type EnrolmentStatus = 'active' | 'paused' | 'completed' | 'cancelled';

export interface Enrolment {
  id: string;
  studentId: string;
  teacherId: string;
  courseId: string;
  startDate: IsoDate;
  status: EnrolmentStatus;
  agreedFeeCents: number;
  createdAtUtc: IsoInstant;
}

// ---------------------------------------------------------------------------
// Sessions

export type SessionMode = 'online' | 'inPerson';
export type SessionStatus = 'scheduled' | 'completed' | 'cancelled';
export type Attendance = 'present' | 'absent' | 'notRecorded';

export interface ClassSession {
  id: string;
  enrolmentId: string;
  studentId: string;
  teacherId: string;
  courseId: string;
  startsAtUtc: IsoInstant;
  endsAtUtc: IsoInstant;
  mode: SessionMode;
  status: SessionStatus;
  /** Fictional meeting reference for online sessions; never a real link. */
  meetingReference: string | null;
  attendance: Attendance;
  /** Student-visible lesson notes written at completion. */
  lessonNotes: string;
  seriesId: string | null;
  completedAtUtc: IsoInstant | null;
  cancelledAtUtc: IsoInstant | null;
  cancellationReason: string | null;
}

export type RescheduleStatus = 'pending' | 'approved' | 'declined';

export interface RescheduleRequest {
  id: string;
  sessionId: string;
  requestedByStudentId: string;
  originalStartsAtUtc: IsoInstant;
  originalEndsAtUtc: IsoInstant;
  proposedStartsAtUtc: IsoInstant;
  proposedEndsAtUtc: IsoInstant;
  reason: string;
  status: RescheduleStatus;
  createdAtUtc: IsoInstant;
  resolvedAtUtc: IsoInstant | null;
  decisionNote: string | null;
}

// ---------------------------------------------------------------------------
// Learning

export type HomeworkStatus = 'assigned' | 'submitted' | 'reviewed';

/** An assignment plus its single text submission and review (no file uploads). */
export interface Homework {
  id: string;
  sessionId: string;
  studentId: string;
  teacherId: string;
  title: string;
  instructions: string;
  dueDate: IsoDate;
  status: HomeworkStatus;
  assignedAtUtc: IsoInstant;
  studentResponse: string | null;
  submittedAtUtc: IsoInstant | null;
  teacherFeedback: string | null;
  /** Optional 0–100 internal score. */
  score: number | null;
  reviewedAtUtc: IsoInstant | null;
}

export type Skill = 'speaking' | 'listening' | 'reading' | 'writing';
export const SKILLS: readonly Skill[] = ['speaking', 'listening', 'reading', 'writing'];

/** Internal 1–5 coaching rubric. Not a certified exam score. */
export type SkillRatings = Record<Skill, number>;

export interface ProgressEntry {
  id: string;
  studentId: string;
  teacherId: string;
  enrolmentId: string;
  sessionId: string | null;
  date: IsoDate;
  ratings: SkillRatings;
  note: string;
  nextGoal: string;
  createdAtUtc: IsoInstant;
}

// ---------------------------------------------------------------------------
// Fees

export interface Invoice {
  id: string;
  studentId: string;
  enrolmentId: string;
  reference: string;
  description: string;
  issuedDate: IsoDate;
  dueDate: IsoDate;
  amountCents: number;
  createdAtUtc: IsoInstant;
}

/** Derived, never stored. See domain/invoices.ts. */
export type InvoiceStatus = 'paid' | 'overdue' | 'partial' | 'open';

export type PaymentMethod = 'cash' | 'transfer' | 'card';

export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  receivedDate: IsoDate;
  method: PaymentMethod;
  reference: string;
  /** Idempotency key from the submitting dialog; duplicates are rejected. */
  clientRequestId: string;
  createdAtUtc: IsoInstant;
}

// ---------------------------------------------------------------------------
// Notifications and activity

export interface Notification {
  id: string;
  audienceRole: Role;
  /** Teacher or student ID; null for admin-wide notifications. */
  recipientId: string | null;
  title: string;
  message: string;
  /** Optional in-app route the notification links to. */
  link: string | null;
  createdAtUtc: IsoInstant;
  readAtUtc: IsoInstant | null;
  /** True when this previews an external channel (e-mail/SMS) that was NOT sent. */
  simulated: boolean;
}

export interface Actor {
  role: Role;
  /** Teacher or student ID; null for admin. */
  id: string | null;
}

/** Lightweight demo activity log. Not a compliance-grade audit trail. */
export interface ActivityEvent {
  id: string;
  actor: Actor;
  entity:
    | 'student'
    | 'teacher'
    | 'course'
    | 'enrolment'
    | 'session'
    | 'rescheduleRequest'
    | 'homework'
    | 'progress'
    | 'invoice'
    | 'payment'
    | 'notification'
    | 'demo';
  entityId: string | null;
  action: string;
  summary: string;
  atUtc: IsoInstant;
}

// ---------------------------------------------------------------------------
// Aggregate state

export interface DemoSettings {
  /** Toronto date the seed was generated around. */
  seedReferenceDate: IsoDate;
  seededAtUtc: IsoInstant;
  /** Days after which the UI suggests a reset. */
  staleAfterDays: number;
}

export interface CampusData {
  students: Record<string, Student>;
  teachers: Record<string, Teacher>;
  courses: Record<string, Course>;
  enrolments: Record<string, Enrolment>;
  sessions: Record<string, ClassSession>;
  rescheduleRequests: Record<string, RescheduleRequest>;
  homework: Record<string, Homework>;
  progressEntries: Record<string, ProgressEntry>;
  invoices: Record<string, Invoice>;
  payments: Record<string, Payment>;
  notifications: Record<string, Notification>;
  activity: Record<string, ActivityEvent>;
  settings: DemoSettings;
}

export type EntityCollection = Exclude<keyof CampusData, 'settings'>;
