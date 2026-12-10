import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { PlannedScreen } from '@/components/common/PlannedScreen';
import type { Role } from '@/domain/types';
import { AdminDashboard } from '@/features/admin/AdminDashboard';
import { CalendarPage } from '@/features/admin/calendar/CalendarPage';
import { CoursesPage } from '@/features/admin/courses/CoursesPage';
import { EnrolPage } from '@/features/admin/enrol/EnrolPage';
import { PaymentsPage } from '@/features/admin/payments/PaymentsPage';
import { RequestsPage } from '@/features/admin/requests/RequestsPage';
import { SettingsPage } from '@/features/admin/SettingsPage';
import { NewStudentPage } from '@/features/admin/students/NewStudentPage';
import { StudentProfilePage } from '@/features/admin/students/StudentProfilePage';
import { StudentsPage } from '@/features/admin/students/StudentsPage';
import { TeacherProfilePage } from '@/features/admin/teachers/TeacherProfilePage';
import { TeachersPage } from '@/features/admin/teachers/TeachersPage';
import { NotFoundPage } from '@/features/shared/NotFoundPage';
import { NotificationsPage } from '@/features/shared/NotificationsPage';
import { StudentClassesPage } from '@/features/student/classes/StudentClassesPage';
import { StudentClassPage } from '@/features/student/classes/StudentClassPage';
import { StudentHomeworkPage } from '@/features/student/homework/StudentHomeworkPage';
import { StudentPaymentsPage } from '@/features/student/payments/StudentPaymentsPage';
import { StudentProgressPage } from '@/features/student/progress/StudentProgressPage';
import { StudentDashboard } from '@/features/student/StudentDashboard';
import { TeacherAvailabilityPage } from '@/features/teacher/availability/TeacherAvailabilityPage';
import { TeacherHomeworkPage } from '@/features/teacher/homework/TeacherHomeworkPage';
import { TeacherSchedulePage } from '@/features/teacher/schedule/TeacherSchedulePage';
import { TeacherStudentPage } from '@/features/teacher/students/TeacherStudentPage';
import { TeacherStudentsPage } from '@/features/teacher/students/TeacherStudentsPage';
import { TeacherDashboard } from '@/features/teacher/TeacherDashboard';
import { WelcomePage } from '@/features/welcome/WelcomePage';
import { NAVIGATION, ROLE_HOME } from './navigation';
import { RequireRole } from './RequireRole';
import { RouteError } from './RouteError';

/** Screens built so far. Every other navigation entry renders a labelled placeholder. */
const SCREENS: Record<string, ReactNode> = {
  '/admin': <AdminDashboard />,
  '/admin/students': <StudentsPage />,
  '/admin/students/new': <NewStudentPage />,
  '/admin/students/:studentId': <StudentProfilePage />,
  '/admin/teachers': <TeachersPage />,
  '/admin/teachers/:teacherId': <TeacherProfilePage />,
  '/admin/courses': <CoursesPage />,
  '/admin/calendar': <CalendarPage />,
  '/admin/requests': <RequestsPage />,
  '/admin/payments': <PaymentsPage />,
  '/admin/enrol': <EnrolPage />,
  '/admin/settings': <SettingsPage />,
  '/admin/notifications': <NotificationsPage />,
  '/teacher': <TeacherDashboard />,
  '/teacher/schedule': <TeacherSchedulePage />,
  '/teacher/students': <TeacherStudentsPage />,
  '/teacher/students/:studentId': <TeacherStudentPage />,
  '/teacher/homework': <TeacherHomeworkPage />,
  '/teacher/availability': <TeacherAvailabilityPage />,
  '/teacher/notifications': <NotificationsPage />,
  '/student': <StudentDashboard />,
  '/student/classes': <StudentClassesPage />,
  '/student/classes/:sessionId': <StudentClassPage />,
  '/student/homework': <StudentHomeworkPage />,
  '/student/progress': <StudentProgressPage />,
  '/student/payments': <StudentPaymentsPage />,
  '/student/notifications': <NotificationsPage />,
};

function portalRoute(role: Role): RouteObject {
  const home = ROLE_HOME[role];
  return {
    path: home,
    element: <RequireRole role={role} />,
    children: NAVIGATION[role].map((item) => {
      const element = SCREENS[item.path] ?? <PlannedScreen item={item} homePath={home} />;
      return item.path === home
        ? { index: true, element }
        : { path: item.path.slice(home.length + 1), element };
    }),
  };
}

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <WelcomePage /> },
      portalRoute('admin'),
      portalRoute('teacher'),
      portalRoute('student'),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
