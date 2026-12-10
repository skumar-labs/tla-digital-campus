import { invoiceBalanceCents, invoiceStatus } from './invoices';
import { sumCents } from './money';
import {
  addDaysToIsoDate,
  startOfMonthIsoDate,
  startOfWeekIsoDate,
  torontoDateOf,
  torontoDayRangeUtc,
  torontoRangeUtc,
} from './time';
import type { CampusData, ClassSession, Language } from './types';

/** Dashboard figures, always derived from state. Day/week/month boundaries are Toronto time. */
export interface AdminMetrics {
  activeStudents: number;
  activeTeachers: number;
  classesToday: number;
  classesThisWeek: number;
  unpaidBalanceCents: number;
  overdueInvoices: number;
  collectedThisMonthCents: number;
  pendingRequests: number;
  activeEnrolmentsByLanguage: Record<Language, number>;
  nextSessions: ClassSession[];
}

function inRange(s: ClassSession, range: { startUtc: string; endUtc: string }): boolean {
  const t = new Date(s.startsAtUtc).getTime();
  return t >= new Date(range.startUtc).getTime() && t < new Date(range.endUtc).getTime();
}

export interface TeacherOverview {
  todaySessions: ClassSession[];
  upcomingSessions: ClassSession[];
  /** The next scheduled lesson that has not started yet. */
  nextSession: ClassSession | null;
  /** Scheduled classes that have already started and can be completed. */
  awaitingCompletion: ClassSession[];
  assignedStudentIds: string[];
  homeworkToReview: number;
  /** Assigned homework past its due date (derived). */
  homeworkOverdue: number;
  completedThisWeek: number;
}

export function teacherOverview(data: CampusData, teacherId: string, now: Date): TeacherOverview {
  const todayDate = torontoDateOf(now);
  const today = torontoDayRangeUtc(todayDate);
  const week = torontoRangeUtc(startOfWeekIsoDate(todayDate), 7);
  const mine = Object.values(data.sessions)
    .filter((s) => s.teacherId === teacherId && s.status !== 'cancelled')
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
  const nowMs = now.getTime();
  const students = new Set<string>();
  for (const e of Object.values(data.enrolments)) {
    if (e.teacherId === teacherId && e.status === 'active') students.add(e.studentId);
  }
  return {
    todaySessions: mine.filter((s) => inRange(s, today)),
    // Upcoming = after today (today's classes are listed separately).
    upcomingSessions: mine
      .filter(
        (s) =>
          s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() >= new Date(today.endUtc).getTime(),
      )
      .slice(0, 5),
    nextSession:
      mine.find((s) => s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() > nowMs) ?? null,
    awaitingCompletion: mine.filter(
      (s) => s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() <= nowMs,
    ),
    assignedStudentIds: [...students],
    homeworkToReview: Object.values(data.homework).filter(
      (h) => h.teacherId === teacherId && h.status === 'submitted',
    ).length,
    homeworkOverdue: Object.values(data.homework).filter(
      (h) => h.teacherId === teacherId && h.status === 'assigned' && h.dueDate < todayDate,
    ).length,
    completedThisWeek: mine.filter((s) => s.status === 'completed' && inRange(s, week)).length,
  };
}

export interface StudentOverview {
  nextSession: ClassSession | null;
  upcomingSessions: ClassSession[];
  homeworkOpen: number;
  homeworkReviewed: number;
  outstandingBalanceCents: number;
  latestFeedback: { title: string; feedback: string } | null;
  /** Most recently completed lesson that has student-visible notes. */
  latestLessonNotes: ClassSession | null;
}

export function studentOverview(data: CampusData, studentId: string, now: Date): StudentOverview {
  const nowMs = now.getTime();
  const upcoming = Object.values(data.sessions)
    .filter(
      (s) => s.studentId === studentId && s.status === 'scheduled' && new Date(s.endsAtUtc).getTime() > nowMs,
    )
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
  const reviewed = Object.values(data.homework)
    .filter((h) => h.studentId === studentId && h.status === 'reviewed' && h.teacherFeedback)
    .sort((a, b) => (b.reviewedAtUtc ?? '').localeCompare(a.reviewedAtUtc ?? ''));
  return {
    nextSession: upcoming[0] ?? null,
    upcomingSessions: upcoming.slice(0, 5),
    homeworkOpen: Object.values(data.homework).filter(
      (h) => h.studentId === studentId && h.status === 'assigned',
    ).length,
    homeworkReviewed: reviewed.length,
    outstandingBalanceCents: sumCents(
      Object.values(data.invoices)
        .filter((i) => i.studentId === studentId)
        .map((i) => invoiceBalanceCents(data, i)),
    ),
    latestFeedback: reviewed[0]
      ? { title: reviewed[0].title, feedback: reviewed[0].teacherFeedback ?? '' }
      : null,
    latestLessonNotes:
      Object.values(data.sessions)
        .filter((s) => s.studentId === studentId && s.status === 'completed' && s.lessonNotes)
        .sort((a, b) => b.startsAtUtc.localeCompare(a.startsAtUtc))[0] ?? null,
  };
}

export function adminMetrics(data: CampusData, now: Date): AdminMetrics {
  const today = torontoDateOf(now);
  const todayRange = torontoDayRangeUtc(today);
  const weekRange = torontoRangeUtc(startOfWeekIsoDate(today), 7);
  const monthStart = startOfMonthIsoDate(today);
  const nextMonthStart = startOfMonthIsoDate(addDaysToIsoDate(monthStart, 32));

  const live = Object.values(data.sessions).filter((s) => s.status !== 'cancelled');
  const invoices = Object.values(data.invoices);

  const byLanguage: Record<Language, number> = { spanish: 0, english: 0, french: 0 };
  for (const enrolment of Object.values(data.enrolments)) {
    if (enrolment.status !== 'active') continue;
    const course = data.courses[enrolment.courseId];
    if (course) byLanguage[course.language] += 1;
  }

  return {
    activeStudents: Object.values(data.students).filter((s) => s.status === 'active').length,
    activeTeachers: Object.values(data.teachers).filter((t) => t.status === 'active').length,
    classesToday: live.filter((s) => inRange(s, todayRange)).length,
    classesThisWeek: live.filter((s) => inRange(s, weekRange)).length,
    unpaidBalanceCents: sumCents(invoices.map((i) => invoiceBalanceCents(data, i))),
    overdueInvoices: invoices.filter((i) => invoiceStatus(data, i, today) === 'overdue').length,
    collectedThisMonthCents: sumCents(
      Object.values(data.payments)
        .filter((p) => p.receivedDate >= monthStart && p.receivedDate < nextMonthStart)
        .map((p) => p.amountCents),
    ),
    pendingRequests: Object.values(data.rescheduleRequests).filter((r) => r.status === 'pending').length,
    activeEnrolmentsByLanguage: byLanguage,
    nextSessions: live
      .filter((s) => s.status === 'scheduled' && new Date(s.startsAtUtc).getTime() >= now.getTime())
      .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc))
      .slice(0, 5),
  };
}
