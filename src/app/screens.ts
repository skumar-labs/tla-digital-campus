import { createElement, lazy, useState, type ComponentType, type ReactElement } from 'react';
import type { Role } from '@/domain/types';

/** A route screen whose code is loaded on demand, with a preload hook. */
export interface LazyScreen {
  (): ReactElement;
  preload: () => Promise<void>;
}

/**
 * Route-level code splitting. The module is fetched the first time the screen
 * renders (or when `preload` is called). Once loaded, new mounts render the
 * component directly; the choice is fixed per mount so a page never remounts
 * (and loses form state) when its chunk finishes loading.
 */
export function lazyScreen<M>(load: () => Promise<M>, pick: (module: M) => ComponentType): LazyScreen {
  let loaded: ComponentType | null = null;
  let pending: Promise<void> | null = null;
  const preload = () =>
    (pending ??= load().then(
      (module) => {
        loaded = pick(module);
      },
      (error: unknown) => {
        pending = null; // allow a retry after a failed chunk request
        throw error;
      },
    ));
  const Deferred = lazy(() => preload().then(() => ({ default: loaded as ComponentType })));
  function Screen() {
    const [Component] = useState<ComponentType>(() => loaded ?? Deferred);
    return createElement(Component);
  }
  Screen.preload = preload;
  return Screen;
}

export const Screens = {
  AdminDashboard: lazyScreen(
    () => import('@/features/admin/AdminDashboard'),
    (m) => m.AdminDashboard,
  ),
  Students: lazyScreen(
    () => import('@/features/admin/students/StudentsPage'),
    (m) => m.StudentsPage,
  ),
  NewStudent: lazyScreen(
    () => import('@/features/admin/students/NewStudentPage'),
    (m) => m.NewStudentPage,
  ),
  StudentProfile: lazyScreen(
    () => import('@/features/admin/students/StudentProfilePage'),
    (m) => m.StudentProfilePage,
  ),
  Teachers: lazyScreen(
    () => import('@/features/admin/teachers/TeachersPage'),
    (m) => m.TeachersPage,
  ),
  TeacherProfile: lazyScreen(
    () => import('@/features/admin/teachers/TeacherProfilePage'),
    (m) => m.TeacherProfilePage,
  ),
  Courses: lazyScreen(
    () => import('@/features/admin/courses/CoursesPage'),
    (m) => m.CoursesPage,
  ),
  Calendar: lazyScreen(
    () => import('@/features/admin/calendar/CalendarPage'),
    (m) => m.CalendarPage,
  ),
  Requests: lazyScreen(
    () => import('@/features/admin/requests/RequestsPage'),
    (m) => m.RequestsPage,
  ),
  Payments: lazyScreen(
    () => import('@/features/admin/payments/PaymentsPage'),
    (m) => m.PaymentsPage,
  ),
  Enrol: lazyScreen(
    () => import('@/features/admin/enrol/EnrolPage'),
    (m) => m.EnrolPage,
  ),
  Settings: lazyScreen(
    () => import('@/features/admin/SettingsPage'),
    (m) => m.SettingsPage,
  ),
  Notifications: lazyScreen(
    () => import('@/features/shared/NotificationsPage'),
    (m) => m.NotificationsPage,
  ),
  TeacherDashboard: lazyScreen(
    () => import('@/features/teacher/TeacherDashboard'),
    (m) => m.TeacherDashboard,
  ),
  TeacherSchedule: lazyScreen(
    () => import('@/features/teacher/schedule/TeacherSchedulePage'),
    (m) => m.TeacherSchedulePage,
  ),
  TeacherStudents: lazyScreen(
    () => import('@/features/teacher/students/TeacherStudentsPage'),
    (m) => m.TeacherStudentsPage,
  ),
  TeacherStudent: lazyScreen(
    () => import('@/features/teacher/students/TeacherStudentPage'),
    (m) => m.TeacherStudentPage,
  ),
  TeacherHomework: lazyScreen(
    () => import('@/features/teacher/homework/TeacherHomeworkPage'),
    (m) => m.TeacherHomeworkPage,
  ),
  TeacherAvailability: lazyScreen(
    () => import('@/features/teacher/availability/TeacherAvailabilityPage'),
    (m) => m.TeacherAvailabilityPage,
  ),
  StudentDashboard: lazyScreen(
    () => import('@/features/student/StudentDashboard'),
    (m) => m.StudentDashboard,
  ),
  StudentClasses: lazyScreen(
    () => import('@/features/student/classes/StudentClassesPage'),
    (m) => m.StudentClassesPage,
  ),
  StudentClass: lazyScreen(
    () => import('@/features/student/classes/StudentClassPage'),
    (m) => m.StudentClassPage,
  ),
  StudentHomework: lazyScreen(
    () => import('@/features/student/homework/StudentHomeworkPage'),
    (m) => m.StudentHomeworkPage,
  ),
  StudentProgress: lazyScreen(
    () => import('@/features/student/progress/StudentProgressPage'),
    (m) => m.StudentProgressPage,
  ),
  StudentPayments: lazyScreen(
    () => import('@/features/student/payments/StudentPaymentsPage'),
    (m) => m.StudentPaymentsPage,
  ),
} satisfies Record<string, LazyScreen>;

/** Route path → screen. Every navigation entry has a built screen. */
export const SCREEN_BY_PATH: Record<string, LazyScreen> = {
  '/admin': Screens.AdminDashboard,
  '/admin/students': Screens.Students,
  '/admin/students/new': Screens.NewStudent,
  '/admin/students/:studentId': Screens.StudentProfile,
  '/admin/teachers': Screens.Teachers,
  '/admin/teachers/:teacherId': Screens.TeacherProfile,
  '/admin/courses': Screens.Courses,
  '/admin/calendar': Screens.Calendar,
  '/admin/requests': Screens.Requests,
  '/admin/payments': Screens.Payments,
  '/admin/enrol': Screens.Enrol,
  '/admin/settings': Screens.Settings,
  '/admin/notifications': Screens.Notifications,
  '/teacher': Screens.TeacherDashboard,
  '/teacher/schedule': Screens.TeacherSchedule,
  '/teacher/students': Screens.TeacherStudents,
  '/teacher/students/:studentId': Screens.TeacherStudent,
  '/teacher/homework': Screens.TeacherHomework,
  '/teacher/availability': Screens.TeacherAvailability,
  '/teacher/notifications': Screens.Notifications,
  '/student': Screens.StudentDashboard,
  '/student/classes': Screens.StudentClasses,
  '/student/classes/:sessionId': Screens.StudentClass,
  '/student/homework': Screens.StudentHomework,
  '/student/progress': Screens.StudentProgress,
  '/student/payments': Screens.StudentPayments,
  '/student/notifications': Screens.Notifications,
};

/** Fetches every screen of one portal (used after the shell renders, so navigation feels instant). */
export function preloadPortal(role: Role): Promise<void> {
  const prefix = `/${role}`;
  const screens = new Set(
    Object.entries(SCREEN_BY_PATH)
      .filter(([path]) => path === prefix || path.startsWith(`${prefix}/`))
      .map(([, screen]) => screen),
  );
  return Promise.all([...screens].map((s) => s.preload())).then(() => undefined);
}

/** Loads every screen; tests call this so routes render synchronously. */
export function preloadAllScreens(): Promise<void> {
  return Promise.all(Object.values(Screens).map((s) => s.preload())).then(() => undefined);
}
