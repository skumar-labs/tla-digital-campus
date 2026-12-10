import { buildInvoice } from './billing';
import {
  applyChangeSet,
  isAdmin,
  makeActivity,
  makeNotification,
  mergeChangeSets,
  nowIso,
  type ChangeSet,
  type CommandContext,
  type CommandOutcome,
} from './changes';
import { formatCad } from './money';
import { fullName } from './names';
import { fail, ok, type Result } from './result';
import { buildScheduleChanges, type ScheduleInput } from './sessions';
import { isIsoDate, torontoDateOf } from './time';
import type { CampusData, Enrolment } from './types';

export interface EnrolmentInput {
  studentId: string;
  courseId: string;
  teacherId: string;
  startDate: string;
  agreedFeeCents: number;
  /** Optional initial classes (one class or a weekly series). */
  schedule: Omit<ScheduleInput, 'enrolmentId'> | null;
  /** Optional invoice for the agreed fee. Created only when explicitly requested. */
  invoice: { dueDate: string; description: string } | null;
}

/** Checks a student/course/teacher combination before any schedule is planned. */
export function validateEnrolmentChoice(
  data: CampusData,
  input: Pick<EnrolmentInput, 'studentId' | 'courseId' | 'teacherId'>,
): Result<true> {
  const student = data.students[input.studentId];
  const course = data.courses[input.courseId];
  const teacher = data.teachers[input.teacherId];
  if (!student) return fail('NOT_FOUND', 'Choose a student.');
  if (!course) return fail('NOT_FOUND', 'Choose a course.');
  if (!teacher) return fail('NOT_FOUND', 'Choose a teacher.');
  if (student.status !== 'active')
    return fail('VALIDATION', `${fullName(student)} is ${student.status}. Only active students can enrol.`);
  if (course.status !== 'active')
    return fail('VALIDATION', `${course.name} is archived and closed to new enrolments.`);
  if (teacher.status !== 'active') return fail('VALIDATION', `${fullName(teacher)} is inactive.`);
  if (!teacher.languages.includes(course.language)) {
    return fail('VALIDATION', `${fullName(teacher)} is not qualified to teach ${course.name}.`);
  }
  const duplicate = Object.values(data.enrolments).find(
    (e) =>
      e.studentId === student.id &&
      e.courseId === course.id &&
      (e.status === 'active' || e.status === 'paused'),
  );
  if (duplicate) {
    return fail(
      'DUPLICATE',
      `${fullName(student)} already has ${duplicate.status === 'active' ? 'an active' : 'a paused'} enrolment in ${course.name}.`,
    );
  }
  return ok(true);
}

/**
 * Creates an enrolment together with its optional classes and invoice in a
 * single ChangeSet. If any part is invalid nothing is created.
 */
export function createEnrolment(
  data: CampusData,
  ctx: CommandContext,
  input: EnrolmentInput,
): Result<CommandOutcome<Enrolment>> {
  if (!isAdmin(ctx)) return fail('FORBIDDEN', 'Only the academy admin can enrol students.');
  const choice = validateEnrolmentChoice(data, input);
  if (!choice.ok) return choice;
  if (!isIsoDate(input.startDate)) return fail('VALIDATION', 'Enter a valid start date.');
  if (!Number.isSafeInteger(input.agreedFeeCents) || input.agreedFeeCents < 0) {
    return fail('AMOUNT_INVALID', 'The agreed fee must be zero or more.');
  }
  if (input.invoice && input.agreedFeeCents === 0) {
    return fail('VALIDATION', 'An invoice needs an agreed fee above zero.');
  }

  const enrolment: Enrolment = {
    id: ctx.newId('enr'),
    studentId: input.studentId,
    teacherId: input.teacherId,
    courseId: input.courseId,
    startDate: input.startDate,
    status: 'active',
    agreedFeeCents: input.agreedFeeCents,
    createdAtUtc: nowIso(ctx),
  };
  const working = applyChangeSet(data, { enrolments: [enrolment] });

  const parts: ChangeSet[] = [];
  let classCount = 0;
  let warnings: string[] = [];
  if (input.schedule) {
    const schedule = buildScheduleChanges(working, ctx, { ...input.schedule, enrolmentId: enrolment.id });
    if (!schedule.ok) return schedule;
    parts.push(schedule.value.changes);
    classCount = schedule.value.sessions.length;
    warnings = schedule.value.warnings;
  }
  let invoiceRef: string | null = null;
  if (input.invoice) {
    const invoice = buildInvoice(working, ctx, {
      enrolmentId: enrolment.id,
      amountCents: input.agreedFeeCents,
      issuedDate: torontoDateOf(ctx.now),
      dueDate: input.invoice.dueDate,
      description: input.invoice.description,
    });
    if (!invoice.ok) return invoice;
    invoiceRef = invoice.value.reference;
    parts.push({
      invoices: [invoice.value],
      notifications: [
        makeNotification(ctx, {
          audienceRole: 'student',
          recipientId: enrolment.studentId,
          title: 'New invoice',
          message: `${invoice.value.reference}: ${invoice.value.description}, ${formatCad(invoice.value.amountCents)}.`,
          link: '/student/payments',
        }),
      ],
    });
  }

  const student = data.students[input.studentId]!;
  const teacher = data.teachers[input.teacherId]!;
  const course = data.courses[input.courseId]!;
  const base: ChangeSet = {
    enrolments: [enrolment],
    notifications: [
      makeNotification(ctx, {
        audienceRole: 'student',
        recipientId: student.id,
        title: `Welcome to ${course.name}`,
        message: `You are enrolled with ${fullName(teacher)} from ${input.startDate}.`,
        link: '/student',
      }),
      makeNotification(ctx, {
        audienceRole: 'teacher',
        recipientId: teacher.id,
        title: 'New student assigned',
        message: `${fullName(student)} enrolled in ${course.name}.`,
        link: '/teacher/students',
      }),
    ],
    activity: [
      makeActivity(ctx, {
        entity: 'enrolment',
        entityId: enrolment.id,
        action: 'created',
        summary: `Enrolled ${fullName(student)} in ${course.name} with ${fullName(teacher)}${classCount ? `, ${classCount} class${classCount === 1 ? '' : 'es'} scheduled` : ''}${invoiceRef ? `, invoice ${invoiceRef}` : ''}.`,
      }),
    ],
  };

  const extras = [
    classCount ? `${classCount} class${classCount === 1 ? '' : 'es'} scheduled` : null,
    invoiceRef ? `invoice ${invoiceRef} issued` : null,
  ].filter(Boolean);
  return ok({
    changes: mergeChangeSets(base, ...parts),
    message: [
      `${fullName(student)} is enrolled in ${course.name}${extras.length ? ` (${extras.join(', ')})` : ''}.`,
      ...warnings,
    ].join(' '),
    value: enrolment,
  });
}
