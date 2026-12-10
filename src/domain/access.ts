import type { Actor, CampusData, ClassSession, Notification, Student } from './types';

/**
 * Persona scoping. These are tested domain checks that keep each demo view
 * consistent. They are NOT authentication or authorization.
 */

export function studentIdsForTeacher(data: CampusData, teacherId: string): Set<string> {
  const ids = new Set<string>();
  for (const enrolment of Object.values(data.enrolments)) {
    if (enrolment.teacherId === teacherId) ids.add(enrolment.studentId);
  }
  return ids;
}

export function canViewStudent(data: CampusData, actor: Actor, studentId: string): boolean {
  switch (actor.role) {
    case 'admin':
      return true;
    case 'teacher':
      return actor.id !== null && studentIdsForTeacher(data, actor.id).has(studentId);
    case 'student':
      return actor.id === studentId;
  }
}

export function canViewSession(actor: Actor, session: ClassSession): boolean {
  switch (actor.role) {
    case 'admin':
      return true;
    case 'teacher':
      return session.teacherId === actor.id;
    case 'student':
      return session.studentId === actor.id;
  }
}

export function visibleStudents(data: CampusData, actor: Actor): Student[] {
  return Object.values(data.students).filter((s) => canViewStudent(data, actor, s.id));
}

export function visibleSessions(data: CampusData, actor: Actor): ClassSession[] {
  return Object.values(data.sessions).filter((s) => canViewSession(actor, s));
}

export function isNotificationFor(notification: Notification, actor: Actor): boolean {
  if (notification.audienceRole !== actor.role) return false;
  return actor.role === 'admin' || notification.recipientId === actor.id;
}

export function notificationsFor(data: CampusData, actor: Actor): Notification[] {
  return Object.values(data.notifications)
    .filter((n) => isNotificationFor(n, actor))
    .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
}
