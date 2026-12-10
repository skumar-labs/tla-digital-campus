import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { App } from '@/app/App';
import { routes } from '@/app/routes';
import { preloadAllScreens } from '@/app/screens';
import type { Role } from '@/domain/types';
import { createCampusService } from '@/services/campusService';
import { createCampusStore } from '@/store/campusStore';
import { createPersonaStore } from '@/store/personaStore';
import { fixedClock, memoryStorage } from '../helpers';

export interface RenderOptions {
  path?: string;
  role?: Role | null;
  teacherId?: string;
  studentId?: string;
  storage?: ReturnType<typeof memoryStorage>;
  now?: string;
}

// Screens are code-split in the app. Loading them once up front keeps these
// tests about behaviour rather than chunk timing; a separate test covers the
// lazy-loading fallback.
await preloadAllScreens();

/** Renders the real route tree with isolated stores, a fixed clock and in-memory storage. */
export function renderApp({
  path = '/',
  role = null,
  teacherId,
  studentId,
  storage = memoryStorage(),
  now,
}: RenderOptions = {}) {
  const clock = fixedClock(now);
  const campusStore = createCampusStore({ clock, storage });
  const personaStore = createPersonaStore(storage);
  if (role === 'admin') personaStore.getState().setRole('admin');
  if (role === 'teacher') personaStore.getState().setTeacher(teacherId ?? 'tch-sofia-martinez');
  if (role === 'student') personaStore.getState().setStudent(studentId ?? 'stu-emma-wilson');
  const service = createCampusService({ campusStore, personaStore, clock });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  const view = render(<App campus={{ campusStore, personaStore, service, clock }} router={router} />);
  return { ...view, user, router, campusStore, personaStore, service, storage };
}
