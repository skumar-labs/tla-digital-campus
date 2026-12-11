import { ArrowRight, Eye, EyeOff, GraduationCap, LayoutDashboard, Presentation } from 'lucide-react';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ROLE_HOME } from '@/app/navigation';
import logoUrl from '@/assets/tla-logo.webp';
import { ResetDemoDialog } from '@/components/common/ResetDemoDialog';
import { DemoBadge } from '@/components/layout/Brand';
import { AmbientCircles } from '@/features/welcome/AmbientCircles';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  checkDemoSignIn,
  type DemoAccount,
  type DemoSignInErrors,
} from '@/data/demoAccounts';
import type { Role } from '@/domain/types';
import { cn } from '@/lib/utils';
import { usePersona } from '@/store/hooks';
import { usePersonaIdentity } from '@/store/usePersonaIdentity';

const ROLE_ICON: Record<Role, ReactNode> = {
  admin: <LayoutDashboard aria-hidden />,
  teacher: <Presentation aria-hidden />,
  student: <GraduationCap aria-hidden />,
};

/** Fine gold linework drawn in SVG: concentric arcs and a few rules. Decorative only. */
function Linework({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      className={cn('pointer-events-none absolute text-gold', className)}
      viewBox="0 0 600 600"
      fill="none"
      stroke="currentColor"
    >
      {[120, 180, 240, 300, 360, 420].map((r, i) => (
        <circle
          key={r}
          cx="600"
          cy="600"
          r={r}
          strokeWidth="1"
          opacity={0.42 - i * 0.05}
          pathLength={1}
          className="login-draw"
          style={{ animationDelay: `${150 + i * 110}ms` }}
        />
      ))}
      <circle cx="600" cy="600" r="6" fill="currentColor" stroke="none" className="login-breathe" />
    </svg>
  );
}

/** Intrinsic size of src/assets/tla-logo.webp, so the layout does not shift while it loads. */
const LOGO_WIDTH = 1168;
const LOGO_HEIGHT = 804;

/** The owner-provided academy logo (transparent background). */
function AcademyLogo({ className }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt="Toronto Languages Academy"
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      decoding="async"
      className={cn('h-auto', className)}
    />
  );
}

/** "Hello. Bonjour. Hola." with a slow highlight that moves from word to word. */
function Greeting({ className }: { className?: string }) {
  const words = [
    { text: 'Hello.', lang: undefined },
    { text: 'Bonjour.', lang: 'fr' },
    { text: 'Hola.', lang: 'es' },
  ];
  return (
    <p className={cn('tracking-wide text-gold', className)}>
      {words.map((w, i) => (
        <span key={w.text} lang={w.lang} className="login-greet" style={{ animationDelay: `${i * 2}s` }}>
          {w.text}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

/** Staggered entrance delay for the sign-in column. */
const rise = (step: number) => ({ animationDelay: `${step * 60}ms` });

function BrandLockup() {
  return (
    <div className="login-fade relative flex items-center gap-3">
      <span className="font-serif text-[1.75rem] font-semibold tracking-tight text-white">TLA</span>
      <span aria-hidden className="h-8 w-px bg-gold/60" />
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-medium text-white">Toronto Languages Academy</span>
        <span className="text-[0.6875rem] uppercase tracking-[0.18em] text-sidebar-muted">
          Digital Campus
        </span>
      </span>
    </div>
  );
}

/**
 * Demo sign-in. A presentation device, not authentication: fictional accounts are
 * checked in the browser and select an existing persona. Passwords stay in memory.
 */
export function LoginPage() {
  const role = usePersona((s) => s.role);
  const identity = usePersonaIdentity();
  const setRole = usePersona((s) => s.setRole);
  const setTeacher = usePersona((s) => s.setTeacher);
  const setStudent = usePersona((s) => s.setStudent);
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<DemoSignInErrors>({});
  const [selected, setSelected] = useState<Role | null>(null);
  // Counts failed attempts so the form message replays its shake each time.
  const [attempt, setAttempt] = useState(0);
  const submitRef = useRef<HTMLButtonElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const ids = { email: useId(), password: useId(), emailError: useId(), passwordError: useId() };

  // Session restoration: an active demo persona goes straight to its overview.
  if (role !== null && identity?.exists) return <Navigate to={ROLE_HOME[role]} replace />;

  function fill(account: DemoAccount) {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    setErrors({});
    setSelected(account.role);
    submitRef.current?.focus();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = checkDemoSignIn(email, password);
    if (!result.ok) {
      setErrors(result.errors);
      setAttempt((n) => n + 1);
      // Move focus to the first field that needs attention.
      if (result.errors.email) emailRef.current?.focus();
      else if (result.errors.password) passwordRef.current?.focus();
      return;
    }
    const { account } = result;
    if (account.role === 'admin') setRole('admin');
    else if (account.role === 'teacher') setTeacher(account.personaId!);
    else setStudent(account.personaId!);
    setPassword('');
    // No toast here: the overview's greeting confirms the sign-in, and on phones a toast
    // would sit over the persona menu button.
    navigate(ROLE_HOME[account.role]);
  }

  return (
    <div className="min-h-dvh bg-ivory lg:grid lg:grid-cols-[46fr_54fr]">
      {/* Desktop branding panel */}
      <aside className="relative hidden overflow-hidden bg-forest text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <AmbientCircles />
        <Linework className="-bottom-6 -right-6 size-[34rem] xl:size-[40rem]" />
        <BrandLockup />
        <div className="relative max-w-md">
          <span aria-hidden className="login-rule mb-6 block h-px w-12 bg-gold" />
          <Greeting className="login-rise mb-6 text-sm" />
          <p
            className="login-rise font-serif text-[2.75rem] font-semibold leading-[1.1] tracking-tight xl:text-5xl"
            style={rise(2)}
          >
            Your language journey starts here.
          </p>
          <p
            className="login-rise mt-5 max-w-sm text-base leading-relaxed text-sidebar-foreground/85"
            style={rise(4)}
          >
            One connected space for students, educators and academy excellence.
          </p>
        </div>
        <p className="relative text-xs text-sidebar-muted">
          Demonstration environment · all people and records are fictional
        </p>
      </aside>

      <div className="relative flex min-h-dvh flex-col">
        {/* Mobile and tablet: compact branded introduction */}
        <header className="relative overflow-hidden bg-forest px-6 pb-6 pt-5 text-white lg:hidden">
          <Linework className="-bottom-24 -right-20 size-72 opacity-80" />
          <div className="relative flex items-center justify-between gap-3">
            <Greeting className="text-xs" />
            <DemoBadge className="shrink-0" />
          </div>
          <p className="relative mt-1.5 max-w-xs font-serif text-2xl font-semibold leading-snug">
            Your language journey starts here.
          </p>
        </header>

        <DemoBadge className="absolute right-10 top-6 hidden lg:inline-flex" />

        <main id="main" className="flex flex-1 items-center justify-center px-6 py-9 sm:px-10 lg:py-8">
          <div className="w-full max-w-[400px]">
            <AcademyLogo className="login-fade mb-6 w-44 sm:w-52" />
            <p className="login-rise text-xs font-medium uppercase tracking-[0.16em] text-gold-ink">
              Welcome to your campus
            </p>
            <h1
              style={rise(1)}
              className="login-rise mt-3 font-serif text-[2rem] font-semibold leading-tight tracking-tight text-forest"
            >
              Welcome back
            </h1>
            <p style={rise(2)} className="login-rise mt-2 text-muted-foreground">
              Sign in to continue your journey.
            </p>

            <form
              noValidate
              onSubmit={onSubmit}
              style={rise(3)}
              className="login-rise mt-8 flex flex-col gap-5"
              aria-label="Sign in"
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={ids.email}>Email address</Label>
                <Input
                  ref={emailRef}
                  id={ids.email}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="name@tla-campus.example"
                  className="h-11 text-[0.9375rem]"
                  value={email}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={errors.email ? ids.emailError : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSelected(null);
                    setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
                  }}
                />
                {errors.email && (
                  <p id={ids.emailError} className="login-fade text-[0.8125rem] text-danger">
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={ids.password}>Password</Label>
                <div className="relative">
                  <Input
                    ref={passwordRef}
                    id={ids.password}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="off"
                    className="h-11 pr-12 text-[0.9375rem]"
                    value={password}
                    aria-invalid={errors.password ? true : undefined}
                    aria-describedby={errors.password ? ids.passwordError : undefined}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setSelected(null);
                      setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="size-[18px]" aria-hidden />
                    ) : (
                      <Eye className="size-[18px]" aria-hidden />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p id={ids.passwordError} className="login-fade text-[0.8125rem] text-danger">
                    {errors.password}
                  </p>
                )}
              </div>

              {errors.form && (
                <p
                  key={attempt}
                  role="alert"
                  className="login-shake rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-[0.8125rem] text-danger"
                >
                  {errors.form}
                </p>
              )}

              <Button ref={submitRef} type="submit" className="group mt-1 h-11 text-[0.9375rem]">
                Sign in
                <ArrowRight
                  aria-hidden
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Button>
            </form>

            <section aria-labelledby="explore-demo" style={rise(5)} className="login-rise mt-9">
              <div className="relative flex items-center gap-3">
                <span aria-hidden className="h-px flex-1 bg-border" />
                <h2
                  id="explore-demo"
                  className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Explore the demo
                </h2>
                <span aria-hidden className="h-px flex-1 bg-border" />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fill(account)}
                    aria-pressed={selected === account.role}
                    className={cn(
                      'flex min-h-11 flex-col items-center gap-1 rounded-md border bg-card px-2 py-2.5 text-center transition-[color,background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 hover:border-forest/40 hover:bg-forest-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_svg]:size-4',
                      selected === account.role
                        ? 'border-forest bg-forest-soft text-forest'
                        : 'border-border text-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'text-forest transition-transform duration-200',
                        selected === account.role && 'scale-125',
                      )}
                    >
                      {ROLE_ICON[account.role]}
                    </span>
                    <span className="text-sm font-medium">{account.label}</span>
                    <span className="text-[0.6875rem] leading-tight text-muted-foreground">
                      {account.personaName}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[0.8125rem] leading-relaxed text-muted-foreground">
                Choosing an account fills in its fictional details. Never enter a real password here. More
                personas are available from the persona menu after signing in.
              </p>
            </section>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-6 py-4 text-xs text-muted-foreground sm:px-10">
          <span>
            Powered by <span className="font-medium text-foreground">Beyond100x</span>
          </span>
          <ResetDemoDialog variant="link" className="h-auto px-0 text-xs text-forest" />
        </footer>
      </div>
    </div>
  );
}
