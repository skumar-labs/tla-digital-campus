import {
  BarChart3,
  BellRing,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Clock,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  type LucideIcon,
  NotebookPen,
  Repeat,
  Settings,
  UserRound,
  Users,
} from 'lucide-react';
import { matchPath } from 'react-router';
import type { Role } from '@/domain/types';

/**
 * Single source of truth for portal navigation, page titles and build
 * status. `phase` marks screens that are placeholders until that build phase;
 * placeholders say so explicitly and contain no inactive controls.
 */
export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Phase that delivers the full screen; undefined = available now. */
  phase?: 2 | 3 | 4;
  summary: string;
  /** Hidden from the sidebar (detail screens, or reached from the top bar). */
  hidden?: boolean;
  /** Parent list path, for breadcrumbs on detail screens. */
  parent?: string;
}

export const ROLE_HOME: Record<Role, string> = {
  admin: '/admin',
  teacher: '/teacher',
  student: '/student',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
};

export const PORTAL_LABEL: Record<Role, string> = {
  admin: 'Admin Portal',
  teacher: 'Teacher Portal',
  student: 'Student Portal',
};

export const NAVIGATION: Record<Role, NavItem[]> = {
  admin: [
    {
      path: '/admin',
      label: 'Overview',
      icon: LayoutDashboard,
      summary: 'Academy-wide snapshot derived from live demo data.',
    },
    {
      path: '/admin/students',
      label: 'Students',
      icon: Users,
      phase: 2,
      summary:
        'Search, filter, add and edit students; open a student profile with enrolments, timetable, homework, progress and invoices.',
    },
    {
      path: '/admin/students/new',
      label: 'Add student',
      icon: Users,
      phase: 2,
      hidden: true,
      parent: '/admin/students',
      summary: 'Add a fictional student with validated details.',
    },
    {
      path: '/admin/students/:studentId',
      label: 'Student profile',
      icon: Users,
      phase: 2,
      hidden: true,
      parent: '/admin/students',
      summary: 'Profile, enrolments, timetable, homework, progress and invoices for one student.',
    },
    {
      path: '/admin/enrol',
      label: 'New enrolment',
      icon: GraduationCap,
      phase: 2,
      summary:
        'Enrol a student with a qualified teacher, preview one-off or weekly classes, and commit them atomically.',
    },
    {
      path: '/admin/teachers',
      label: 'Teachers',
      icon: UserRound,
      phase: 2,
      summary: 'Manage fictional teachers, their languages and weekly availability.',
    },
    {
      path: '/admin/teachers/:teacherId',
      label: 'Teacher profile',
      icon: UserRound,
      phase: 2,
      hidden: true,
      parent: '/admin/teachers',
      summary: 'Teacher details, languages, availability and schedule.',
    },
    {
      path: '/admin/courses',
      label: 'Courses',
      icon: BookOpen,
      phase: 2,
      summary: 'Course catalogue with languages, formats and durations; archive instead of delete.',
    },
    {
      path: '/admin/calendar',
      label: 'Calendar',
      icon: CalendarDays,
      phase: 2,
      summary: 'Week and list views with teacher/student filters; create and cancel classes.',
    },
    {
      path: '/admin/requests',
      label: 'Reschedules',
      icon: Repeat,
      phase: 2,
      summary: 'Review, approve or decline student reschedule requests with conflict re-checks.',
    },
    {
      path: '/admin/payments',
      label: 'Payments',
      icon: CreditCard,
      phase: 2,
      summary: 'Invoices, balances, partial and full payment recording, and simulated reminders.',
    },
    {
      path: '/admin/notifications',
      label: 'Notifications',
      icon: BellRing,
      summary: 'Messages for the academy admin.',
      hidden: true,
    },
    {
      path: '/admin/settings',
      label: 'Demo settings',
      icon: Settings,
      summary: 'Seed date, stale-data check and demo reset.',
    },
  ],
  teacher: [
    { path: '/teacher', label: 'Overview', icon: LayoutDashboard, summary: 'Your day at a glance.' },
    {
      path: '/teacher/schedule',
      label: 'My schedule',
      icon: CalendarClock,
      phase: 3,
      summary: 'Your classes, plus lesson completion with attendance, notes, homework and progress.',
    },
    {
      path: '/teacher/students',
      label: 'My students',
      icon: Users,
      phase: 3,
      summary: 'Students assigned to you, with their progress and homework.',
    },
    {
      path: '/teacher/students/:studentId',
      label: 'Student detail',
      icon: Users,
      phase: 3,
      hidden: true,
      parent: '/teacher/students',
      summary: 'One assigned student: classes, homework and progress entries.',
    },
    {
      path: '/teacher/homework',
      label: 'Homework',
      icon: ClipboardCheck,
      phase: 3,
      summary: 'Review submitted homework and give feedback.',
    },
    {
      path: '/teacher/availability',
      label: 'Availability',
      icon: Clock,
      phase: 3,
      summary: 'Edit your weekly working windows with conflict checks.',
    },
    {
      path: '/teacher/notifications',
      label: 'Notifications',
      icon: BellRing,
      summary: 'Messages for you.',
      hidden: true,
    },
  ],
  student: [
    { path: '/student', label: 'Overview', icon: LayoutDashboard, summary: 'Your learning at a glance.' },
    {
      path: '/student/classes',
      label: 'My classes',
      icon: CalendarClock,
      phase: 4,
      summary: 'Upcoming and past classes, session details, join simulation and reschedule requests.',
    },
    {
      path: '/student/classes/:sessionId',
      label: 'Class details',
      icon: CalendarClock,
      phase: 4,
      hidden: true,
      parent: '/student/classes',
      summary: 'Class time, teacher, location or simulated online join, lesson notes and reschedule status.',
    },
    {
      path: '/student/homework',
      label: 'Homework',
      icon: NotebookPen,
      phase: 4,
      summary: 'Submit text responses and read teacher feedback.',
    },
    {
      path: '/student/progress',
      label: 'Progress',
      icon: BarChart3,
      phase: 4,
      summary: 'Coaching rubric timeline and next goals (not exam scores).',
    },
    {
      path: '/student/payments',
      label: 'Payments',
      icon: CreditCard,
      phase: 4,
      summary: 'Invoice history and balances. Payments are recorded by the academy.',
    },
    {
      path: '/student/notifications',
      label: 'Notifications',
      icon: BellRing,
      summary: 'Messages for you.',
      hidden: true,
    },
  ],
};

/** Finds the nav entry for a URL. Static paths win over parameterised ones (e.g. /students/new). */
export function findNavItem(pathname: string): { role: Role; item: NavItem } | null {
  let fallback: { role: Role; item: NavItem } | null = null;
  for (const role of Object.keys(NAVIGATION) as Role[]) {
    for (const item of NAVIGATION[role]) {
      if (!matchPath({ path: item.path, end: true }, pathname)) continue;
      if (!item.path.includes(':')) return { role, item };
      fallback ??= { role, item };
    }
  }
  return fallback;
}

export function navItemByPath(path: string): NavItem | undefined {
  for (const items of Object.values(NAVIGATION)) {
    const item = items.find((i) => i.path === path);
    if (item) return item;
  }
  return undefined;
}
