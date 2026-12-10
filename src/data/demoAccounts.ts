import type { Role } from '@/domain/types';
import { SEED_IDS } from './seed';

/**
 * Fictional demo sign-in accounts. This is a presentation device, NOT authentication:
 * the check runs in the browser, grants no real access and protects nothing. Entered
 * passwords are compared in memory only; they are never stored or sent anywhere.
 * Addresses use the reserved `.example` domain.
 */
export const DEMO_PASSWORD = 'TLA-demo-2026';

export interface DemoAccount {
  role: Role;
  email: string;
  /** Persona selected on sign-in (null for the admin). */
  personaId: string | null;
  label: string;
  personaName: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: 'admin',
    email: 'admin@tla-campus.example',
    personaId: null,
    label: 'Admin',
    personaName: 'Academy admin',
  },
  {
    role: 'teacher',
    email: 'sofia.martinez@tla-campus.example',
    personaId: SEED_IDS.sofia,
    label: 'Teacher',
    personaName: 'Sofia Martinez',
  },
  {
    role: 'student',
    email: 'emma.wilson@tla-campus.example',
    personaId: SEED_IDS.emma,
    label: 'Student',
    personaName: 'Emma Wilson',
  },
];

export interface DemoSignInErrors {
  email?: string;
  password?: string;
  /** Shown above the button when the fields are filled but match no account. */
  form?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates the fields and matches a demo account (e-mail is case-insensitive). */
export function checkDemoSignIn(
  email: string,
  password: string,
): { ok: true; account: DemoAccount } | { ok: false; errors: DemoSignInErrors } {
  const normalised = email.trim().toLowerCase();
  const errors: DemoSignInErrors = {};
  if (!normalised) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(normalised)) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  if (errors.email || errors.password) return { ok: false, errors };

  const account = DEMO_ACCOUNTS.find((a) => a.email === normalised);
  if (!account || password !== DEMO_PASSWORD) {
    return {
      ok: false,
      errors: {
        form: 'These details don’t match a demo account. Choose one of the demo accounts below.',
      },
    };
  }
  return { ok: true, account };
}
