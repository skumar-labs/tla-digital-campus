import { createElement } from 'react';
import type { RouteObject } from 'react-router';
import type { Role } from '@/domain/types';
import { NotFoundPage } from '@/features/shared/NotFoundPage';
import { WelcomePage } from '@/features/welcome/WelcomePage';
import { NAVIGATION, ROLE_HOME } from './navigation';
import { RequireRole } from './RequireRole';
import { RouteError } from './RouteError';
import { SCREEN_BY_PATH } from './screens';

function portalRoute(role: Role): RouteObject {
  const home = ROLE_HOME[role];
  return {
    path: home,
    element: <RequireRole role={role} />,
    children: NAVIGATION[role].map((item) => {
      const screen = SCREEN_BY_PATH[item.path];
      if (!screen) throw new Error(`No screen registered for ${item.path}`);
      const element = createElement(screen);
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
