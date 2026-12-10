import { ArrowRight, GraduationCap, LayoutDashboard, Presentation, Route } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ROLE_HOME, ROLE_LABEL } from '@/app/navigation';
import { ResetDemoDialog } from '@/components/common/ResetDemoDialog';
import { DemoBadge, Wordmark } from '@/components/layout/Brand';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label, NativeSelect } from '@/components/ui/input';
import { DEFAULT_PERSONAS } from '@/data/seed';
import { fullName } from '@/domain/names';
import { useCampusData, usePersona } from '@/store/hooks';
import { usePersonaIdentity } from '@/store/usePersonaIdentity';

function PersonaCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col p-5">
      <span className="mb-3 flex size-10 items-center justify-center rounded-lg bg-forest-soft text-forest">
        {icon}
      </span>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 flex-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-5 flex flex-col gap-3">{children}</div>
    </Card>
  );
}

/** Demo entry point: pick a persona. There is no login; this is a presentation device. */
export function WelcomePage() {
  const data = useCampusData();
  const identity = usePersonaIdentity();
  const teacherId = usePersona((s) => s.teacherId);
  const studentId = usePersona((s) => s.studentId);
  const setRole = usePersona((s) => s.setRole);
  const setTeacher = usePersona((s) => s.setTeacher);
  const setStudent = usePersona((s) => s.setStudent);
  const navigate = useNavigate();
  const teacherSelectId = useId();
  const studentSelectId = useId();

  const teachers = useMemo(
    () =>
      Object.values(data.teachers)
        .filter((t) => t.status === 'active')
        .sort((a, b) => fullName(a).localeCompare(fullName(b))),
    [data.teachers],
  );
  const students = useMemo(
    () => Object.values(data.students).sort((a, b) => fullName(a).localeCompare(fullName(b))),
    [data.students],
  );

  const [teacherChoice, setTeacherChoice] = useState(
    data.teachers[teacherId] ? teacherId : (teachers[0]?.id ?? ''),
  );
  const [studentChoice, setStudentChoice] = useState(
    data.students[studentId] ? studentId : (students[0]?.id ?? ''),
  );

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Wordmark />
          <DemoBadge />
        </div>
      </header>

      <main id="main" className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-gold-ink">Toronto Languages Academy</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight tracking-tight text-forest sm:text-[2.25rem]">
            One campus for admin, teachers and students
          </h1>
          <p className="mt-3 text-muted-foreground">
            Choose a demo persona to explore the portals. All three share the same data, so a change made in
            one view appears in the others. Everyone shown is fictional.
          </p>
        </div>

        {identity?.exists && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-card">
            <span className="text-sm text-muted-foreground">
              Last viewed as <span className="font-medium text-foreground">{identity.name}</span> (
              {ROLE_LABEL[identity.role].toLowerCase()})
            </span>
            <Button asChild size="sm" variant="secondary" className="ml-auto">
              <Link to={ROLE_HOME[identity.role]}>
                Continue
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <PersonaCard
            icon={<LayoutDashboard className="size-5" aria-hidden />}
            title="Admin"
            description="Run the academy: students, enrolments, teachers, the calendar, reschedule requests and payments."
          >
            <Button
              onClick={() => {
                setRole('admin');
                navigate(ROLE_HOME.admin);
              }}
            >
              Enter Admin Portal
              <ArrowRight aria-hidden />
            </Button>
          </PersonaCard>

          <PersonaCard
            icon={<Presentation className="size-5" aria-hidden />}
            title="Teacher"
            description="See today's classes, complete lessons, assign homework, track progress and manage availability."
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={teacherSelectId}>Teacher</Label>
              <NativeSelect
                id={teacherSelectId}
                value={teacherChoice}
                onChange={(e) => setTeacherChoice(e.target.value)}
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {fullName(t)}
                    {t.id === DEFAULT_PERSONAS.teacherId ? ' (demo journey)' : ''}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button
              disabled={!teacherChoice}
              onClick={() => {
                setTeacher(teacherChoice);
                navigate(ROLE_HOME.teacher);
              }}
            >
              Enter Teacher Portal
              <ArrowRight aria-hidden />
            </Button>
          </PersonaCard>

          <PersonaCard
            icon={<GraduationCap className="size-5" aria-hidden />}
            title="Student"
            description="Check upcoming classes, request a reschedule, submit homework, follow progress and view invoices."
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={studentSelectId}>Student</Label>
              <NativeSelect
                id={studentSelectId}
                value={studentChoice}
                onChange={(e) => setStudentChoice(e.target.value)}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {fullName(s)}
                    {s.status !== 'active' ? ` (${s.status})` : ''}
                    {s.id === DEFAULT_PERSONAS.studentId ? ' (demo journey)' : ''}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button
              disabled={!studentChoice}
              onClick={() => {
                setStudent(studentChoice);
                navigate(ROLE_HOME.student);
              }}
            >
              Enter Student Portal
              <ArrowRight aria-hidden />
            </Button>
          </PersonaCard>
        </div>

        <section
          aria-labelledby="demo-journey"
          className="mt-6 flex flex-col gap-4 rounded-lg border border-border bg-card px-5 py-4 shadow-card sm:flex-row sm:items-center"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-soft text-gold-ink">
            <Route className="size-4" aria-hidden />
          </span>
          <div className="flex-1 text-sm">
            <h2 id="demo-journey" className="font-medium">
              Suggested demo journey
            </h2>
            <p className="mt-0.5 text-muted-foreground">
              Start as the admin, then follow <span className="text-foreground">Emma Wilson</span> (student)
              and <span className="text-foreground">Sofia Martinez</span> (teacher) in Spanish Fluency A1.
              Switch persona at any time from the avatar menu at the top right.
            </p>
          </div>
          <ResetDemoDialog size="sm" />
        </section>

        <p className="mt-8 max-w-3xl text-sm text-muted-foreground">
          This is a demonstration, not a production system. There is no real sign-in: the persona choice only
          changes what you see. Data is stored in this browser only. No messages are sent and no money is
          moved.
        </p>
      </main>
    </div>
  );
}
