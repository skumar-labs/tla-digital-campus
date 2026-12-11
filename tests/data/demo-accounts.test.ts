import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, checkDemoSignIn } from '@/data/demoAccounts';
import { createSeed, SEED_IDS } from '@/data/seed';
import { createCampusStore } from '@/store/campusStore';
import { createPersonaStore, PERSONA_STORAGE_KEY } from '@/store/personaStore';
import { fixedClock, memoryStorage } from '../helpers';

describe('demo sign-in accounts (fictional, not authentication)', () => {
  it('has one fictional account per portal on the reserved .example domain', () => {
    expect(DEMO_ACCOUNTS.map((a) => a.role)).toEqual(['admin', 'teacher', 'student']);
    for (const account of DEMO_ACCOUNTS) expect(account.email).toMatch(/@[a-z-]+\.example$/);
  });

  it('maps the teacher and student accounts to existing seeded personas', () => {
    const seed = createSeed(fixedClock());
    const teacher = DEMO_ACCOUNTS.find((a) => a.role === 'teacher')!;
    const student = DEMO_ACCOUNTS.find((a) => a.role === 'student')!;
    expect(teacher.personaId).toBe(SEED_IDS.sofia);
    expect(student.personaId).toBe(SEED_IDS.emma);
    expect(seed.teachers[teacher.personaId!]).toBeDefined();
    expect(seed.students[student.personaId!]).toBeDefined();
  });

  it.each(DEMO_ACCOUNTS.map((a) => [a.role, a.email] as const))(
    'accepts the %s account with the demo password',
    (role, email) => {
      const result = checkDemoSignIn(email, DEMO_PASSWORD);
      expect(result.ok && result.account.role).toBe(role);
    },
  );

  it('ignores e-mail case and surrounding spaces, but not password case', () => {
    expect(checkDemoSignIn('  Emma.Wilson@TLA-Campus.example ', DEMO_PASSWORD).ok).toBe(true);
    expect(checkDemoSignIn('emma.wilson@tla-campus.example', DEMO_PASSWORD.toLowerCase()).ok).toBe(false);
  });

  it('reports empty and malformed fields inline', () => {
    expect(checkDemoSignIn('', '')).toEqual({
      ok: false,
      errors: { email: 'Enter your email address.', password: 'Enter your password.' },
    });
    expect(checkDemoSignIn('not-an-email', DEMO_PASSWORD)).toEqual({
      ok: false,
      errors: { email: 'Enter a valid email address.' },
    });
  });

  it('refuses unknown accounts and wrong passwords with one form-level message', () => {
    const unknown = checkDemoSignIn('someone@tla-campus.example', DEMO_PASSWORD);
    const wrong = checkDemoSignIn('admin@tla-campus.example', 'nope');
    for (const result of [unknown, wrong]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.form).toMatch(/don’t match a demo account/);
    }
  });
});

describe('demo sign-out', () => {
  it('clears the selected persona without touching business data', () => {
    const storage = memoryStorage();
    const clock = fixedClock();
    const campus = createCampusStore({ clock, storage });
    const personas = createPersonaStore(storage);
    personas.getState().setTeacher('tch-daniel-okafor');
    const before = campus.getState().data;

    personas.getState().signOut();

    expect(personas.getState().role).toBeNull();
    expect(personas.getState().teacherId).toBe(SEED_IDS.sofia);
    expect(campus.getState().data).toBe(before);
    expect(JSON.parse(storage.dump()[PERSONA_STORAGE_KEY]!).state.role).toBeNull();
  });
});
