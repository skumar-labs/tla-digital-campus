import { createSeed, type SeedClock } from '@/data/seed';
import { createId } from '@/data/ids';
import type { CommandContext, CommandOutcome } from '@/domain/changes';
import { markAllNotificationsRead, markNotificationRead } from '@/domain/notifications';
import { fail, type Result } from '@/domain/result';
import type {
  CampusData,
  ClassSession,
  Course,
  Enrolment,
  Homework,
  Invoice,
  Payment,
  ProgressEntry,
  RescheduleRequest,
  Student,
  Teacher,
} from '@/domain/types';
import { createStudent, updateStudent, type StudentInput } from '@/domain/students';
import { createTeacher, updateTeacher, type TeacherInput } from '@/domain/teachers';
import { createCourse, setCourseArchived, updateCourse, type CourseInput } from '@/domain/courses';
import {
  cancelSession,
  rescheduleSessionByAdmin,
  scheduleSessions,
  type AdminRescheduleInput,
  type ScheduleInput,
} from '@/domain/sessions';
import {
  approveRescheduleRequest,
  declineRescheduleRequest,
  type ApproveRequestInput,
} from '@/domain/reschedule';
import { createInvoice, recordPayment, sendPaymentReminder, type InvoiceInput } from '@/domain/billing';
import type { PaymentInput } from '@/domain/invoices';
import { createEnrolment, type EnrolmentInput } from '@/domain/enrolment';
import {
  assignHomework,
  completeSession,
  recordProgress,
  reviewHomework,
  updateOwnAvailability,
  type AssignHomeworkInput,
  type CompletionInput,
  type RecordProgressInput,
  type ReviewHomeworkInput,
} from '@/domain/teaching';
import type { AvailabilityWindowInput } from '@/domain/teachers';
import {
  requestReschedule,
  submitHomework,
  type RescheduleRequestInput,
  type SubmitHomeworkInput,
} from '@/domain/learning';
import type { CampusStore } from '@/store/campusStore';
import { actorOf, type PersonaStore } from '@/store/personaStore';

/**
 * The only write path into demo state.
 *
 * Each method resolves the acting persona, runs a pure domain command
 * against the latest data, and applies the resulting ChangeSet in a single
 * store update (atomic). Methods are async so a future API-backed
 * implementation can keep the same contract.
 */
export type ServiceResult<T = undefined> = Result<{ message: string; value: T }>;

export type DomainCommand<T> = (data: CampusData, ctx: CommandContext) => Result<CommandOutcome<T>>;

export interface CampusService {
  /** Runs any domain command as the current persona. */
  execute<T>(command: DomainCommand<T>): Promise<ServiceResult<T>>;
  markNotificationRead(notificationId: string): Promise<ServiceResult>;
  markAllNotificationsRead(): Promise<ServiceResult>;
  // Admin commands (each is validated by a pure domain command and applied atomically).
  createStudent(input: StudentInput): Promise<ServiceResult<Student>>;
  updateStudent(studentId: string, input: StudentInput): Promise<ServiceResult<Student>>;
  createTeacher(input: TeacherInput): Promise<ServiceResult<Teacher>>;
  updateTeacher(teacherId: string, input: TeacherInput): Promise<ServiceResult<Teacher>>;
  createCourse(input: CourseInput): Promise<ServiceResult<Course>>;
  updateCourse(courseId: string, input: CourseInput): Promise<ServiceResult<Course>>;
  setCourseArchived(courseId: string, archived: boolean): Promise<ServiceResult<Course>>;
  createEnrolment(input: EnrolmentInput): Promise<ServiceResult<Enrolment>>;
  scheduleSessions(input: ScheduleInput): Promise<ServiceResult<ClassSession[]>>;
  rescheduleSession(input: AdminRescheduleInput): Promise<ServiceResult<ClassSession>>;
  cancelSession(sessionId: string, reason: string): Promise<ServiceResult<ClassSession>>;
  approveRequest(input: ApproveRequestInput): Promise<ServiceResult<ClassSession>>;
  declineRequest(requestId: string, reason: string): Promise<ServiceResult<RescheduleRequest>>;
  createInvoice(input: InvoiceInput): Promise<ServiceResult<Invoice>>;
  recordPayment(input: PaymentInput): Promise<ServiceResult<Payment>>;
  sendPaymentReminder(invoiceId: string): Promise<ServiceResult>;
  // Teacher commands (the acting teacher must own the records).
  completeLesson(input: CompletionInput): Promise<ServiceResult<ClassSession>>;
  assignHomework(input: AssignHomeworkInput): Promise<ServiceResult<Homework>>;
  reviewHomework(input: ReviewHomeworkInput): Promise<ServiceResult<Homework>>;
  recordProgress(input: RecordProgressInput): Promise<ServiceResult<ProgressEntry>>;
  updateMyAvailability(windows: AvailabilityWindowInput[]): Promise<ServiceResult<Teacher>>;
  // Student commands (own records only; nothing changes a class until the academy decides).
  requestReschedule(input: RescheduleRequestInput): Promise<ServiceResult<RescheduleRequest>>;
  submitHomework(input: SubmitHomeworkInput): Promise<ServiceResult<Homework>>;
  /** Replaces every record with a fresh deterministic seed and restores default personas. */
  resetDemo(): Promise<ServiceResult>;
}

export interface CampusServiceDeps {
  campusStore: CampusStore;
  personaStore: PersonaStore;
  clock: SeedClock;
  newId?: (prefix: string) => string;
}

export function createCampusService({
  campusStore,
  personaStore,
  clock,
  newId = createId,
}: CampusServiceDeps): CampusService {
  async function execute<T>(command: DomainCommand<T>): Promise<ServiceResult<T>> {
    const actor = actorOf(personaStore.getState());
    if (!actor) return fail('FORBIDDEN', 'Choose a demo persona first.');
    const ctx: CommandContext = { now: clock.now(), actor, newId };
    const result = command(campusStore.getState().data, ctx);
    if (!result.ok) return result;
    campusStore.getState().applyChanges(result.value.changes);
    return { ok: true, value: { message: result.value.message, value: result.value.value } };
  }

  return {
    execute,
    markNotificationRead: (id) => execute((data, ctx) => markNotificationRead(data, ctx, id)),
    markAllNotificationsRead: () => execute((data, ctx) => markAllNotificationsRead(data, ctx)),
    createStudent: (input) => execute((d, c) => createStudent(d, c, input)),
    updateStudent: (id, input) => execute((d, c) => updateStudent(d, c, id, input)),
    createTeacher: (input) => execute((d, c) => createTeacher(d, c, input)),
    updateTeacher: (id, input) => execute((d, c) => updateTeacher(d, c, id, input)),
    createCourse: (input) => execute((d, c) => createCourse(d, c, input)),
    updateCourse: (id, input) => execute((d, c) => updateCourse(d, c, id, input)),
    setCourseArchived: (id, archived) => execute((d, c) => setCourseArchived(d, c, id, archived)),
    createEnrolment: (input) => execute((d, c) => createEnrolment(d, c, input)),
    scheduleSessions: (input) => execute((d, c) => scheduleSessions(d, c, input)),
    rescheduleSession: (input) => execute((d, c) => rescheduleSessionByAdmin(d, c, input)),
    cancelSession: (id, reason) => execute((d, c) => cancelSession(d, c, id, reason)),
    approveRequest: (input) => execute((d, c) => approveRescheduleRequest(d, c, input)),
    declineRequest: (id, reason) => execute((d, c) => declineRescheduleRequest(d, c, id, reason)),
    createInvoice: (input) => execute((d, c) => createInvoice(d, c, input)),
    recordPayment: (input) => execute((d, c) => recordPayment(d, c, input)),
    sendPaymentReminder: (id) => execute((d, c) => sendPaymentReminder(d, c, id)),
    completeLesson: (input) => execute((d, c) => completeSession(d, c, input)),
    assignHomework: (input) => execute((d, c) => assignHomework(d, c, input)),
    reviewHomework: (input) => execute((d, c) => reviewHomework(d, c, input)),
    recordProgress: (input) => execute((d, c) => recordProgress(d, c, input)),
    updateMyAvailability: (windows) => execute((d, c) => updateOwnAvailability(d, c, windows)),
    requestReschedule: (input) => execute((d, c) => requestReschedule(d, c, input)),
    submitHomework: (input) => execute((d, c) => submitHomework(d, c, input)),
    resetDemo: async () => {
      campusStore.getState().replaceData(createSeed(clock));
      personaStore.getState().resetPersonas();
      return { ok: true, value: { message: 'Demo data has been reset.', value: undefined } };
    },
  };
}
