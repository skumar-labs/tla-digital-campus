import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { PlannedScreen } from '@/components/common/PlannedScreen';
import type { Role } from '@/domain/types';
import { AdminDashboard } from '@/features/admin/AdminDashboard';
import { SettingsPage } from '@/features/admin/SettingsPage';
import { NotFoundPage } from '@/features/shared/NotFoundPage';
import { NotificationsPage } from '@/features/shared/NotificationsPage';
import { StudentDashboard } from '@/features/student/StudentDashboard';
import { TeacherDashboard } from '@/features/teacher/TeacherDashboard';
import { WelcomePage } from '@/features/welcome/WelcomePage';
import { NAVIGATION, ROLE_HOME } from './navigation';
import { RequireRole } from './RequireRole';
import { RouteError } from './RouteError';

/** Screens built so far. Every other navigation entry renders a labelled placeholder. */
const SCREENS: Record<string, ReactNode> = {
  '/admin': <AdminDashboard />,
  '/admin/settings': <SettingsPage />,
  '/admin/notifications': <NotificationsPage />,
  '/teacher': <TeacherDashboard />,
  '/teacher/notifications': <NotificationsPage />,
  '/student': <StudentDashboard />,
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
