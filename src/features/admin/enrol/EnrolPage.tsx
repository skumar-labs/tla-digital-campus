import { Check, ChevronLeft, ChevronRight, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { PageHeader } from '@/components/common/PageHeader';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { applyChangeSet } from '@/domain/changes';
import { COURSE_CATEGORY_LABELS, COURSE_FORMAT_LABELS } from '@/domain/courses';
import { createEnrolment, validateEnrolmentChoice, type EnrolmentInput } from '@/domain/enrolment';
import { formatCad, parseCadToCents } from '@/domain/money';
import { fullName } from '@/domain/names';
import { planSessions } from '@/domain/sessions';
import { addDaysToIsoDate, isIsoDate, torontoDateOf } from '@/domain/time';
import { LANGUAGE_LABELS, LANGUAGES } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';
import { SESSION_MODE_LABELS, modesFor, previewContext } from '../labels';
import {
  OverrideCheckbox,
  SchedulePreview,
  ScheduleFields,
  type ScheduleDraft,
} from '../sessions/ScheduleFields';

const STEPS = ['Student', 'Course', 'Teacher', 'Terms', 'Schedule', 'Review'] as const;
type Step = (typeof STEPS)[number];

/**
 * Guided enrolment. Nothing is saved until the final confirmation, which
 * creates the enrolment, its classes and the optional invoice atomically.
 */
export function EnrolPage() {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const today = torontoDateOf(now);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { run, pending, error } = useCommand();

  const [step, setStep] = useState<Step>(params.get('studentId') ? 'Course' : 'Student');
  const [studentId, setStudentId] = useState(params.get('studentId') ?? '');
  const [courseId, setCourseId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [fee, setFee] = useState('');
  const [withInvoice, setWithInvoice] = useState(true);
  const [dueDate, setDueDate] = useState(addDaysToIsoDate(today, 14));
  const [withSchedule, setWithSchedule] = useState(true);
  const [draft, setDraft] = useState<ScheduleDraft>({
    startDate: addDaysToIsoDate(today, 1),
    time: '10:00',
    count: 4,
    mode: 'online',
  });
  const [override, setOverride] = useState(false);
  const [touched, setTouched] = useState(false);

  const students = Object.values(data.students)
    .filter((s) => s.status === 'active')
    .sort((a, b) => a.lastName.localeCompare(b.lastName));
  const courses = Object.values(data.courses).filter((c) => c.status === 'active');
  const student = data.students[studentId];
  const course = data.courses[courseId];
  const teacher = data.teachers[teacherId];
  const qualified = course
    ? Object.values(data.teachers).filter(
        (t) => t.status === 'active' && t.languages.includes(course.language),
      )
    : [];
  const mode = modesFor(course?.format).includes(draft.mode) ? draft.mode : modesFor(course?.format)[0]!;
  const feeCents = parseCadToCents(fee || '0');

  const input: EnrolmentInput = {
    studentId,
    courseId,
    teacherId,
    startDate,
    agreedFeeCents: feeCents.ok ? feeCents.value : -1,
    schedule: withSchedule ? { ...draft, mode, allowOutsideAvailability: override } : null,
    invoice:
      withInvoice && feeCents.ok && feeCents.value > 0
        ? { dueDate, description: `${course?.name ?? 'Course'} — first block` }
        : null,
  };

  const choice = studentId && courseId && teacherId ? validateEnrolmentChoice(data, input) : null;
  const plan = useMemo(() => {
    if (!withSchedule || !student || !course || !teacher) return null;
    const temp = {
      id: 'enr-preview',
      studentId,
      courseId,
      teacherId,
      startDate,
      status: 'active' as const,
      agreedFeeCents: 0,
      createdAtUtc: now.toISOString(),
    };
    return planSessions(
      applyChangeSet(data, { enrolments: [temp] }),
      { ...draft, mode, enrolmentId: temp.id, allowOutsideAvailability: true },
      now,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- derived from the listed values
  }, [data, withSchedule, studentId, courseId, teacherId, startDate, draft, mode, now]);
  const planned = plan?.ok ? plan.value : null;
  const needsOverride = planned?.some((p) => p.status === 'needsOverride') ?? false;
  const blocked = planned?.some((p) => p.status === 'blocked') ?? false;
  const dryRun = step === 'Review' ? createEnrolment(data, previewContext(now), input) : null;

  const stepError: Partial<Record<Step, string | null>> = {
    Student: !student ? 'Choose a student.' : null,
    Course: !course ? 'Choose a course.' : null,
    Teacher: !teacher ? 'Choose a teacher.' : choice && !choice.ok ? choice.error.message : null,
    Terms: !isIsoDate(startDate)
      ? 'Choose a start date.'
      : !fee.trim()
        ? 'Enter the agreed fee (0 is allowed).'
        : !feeCents.ok
          ? feeCents.error.message
          : withInvoice && feeCents.value > 0 && (!isIsoDate(dueDate) || dueDate < today)
            ? 'Choose an invoice due date from today onwards.'
            : null,
    Schedule: !withSchedule
      ? null
      : plan && !plan.ok
        ? plan.error.message
        : blocked
          ? 'Some classes conflict. Change the date or time.'
          : needsOverride && !override
            ? 'Confirm the availability override or choose another time.'
            : null,
  };
  const index = STEPS.indexOf(step);
  const currentError = stepError[step] ?? null;

  const next = () => {
    setTouched(true);
    if (currentError) return;
    setTouched(false);
    // The first class cannot precede the enrolment start date.
    if (step === 'Terms' && draft.startDate < startDate) setDraft({ ...draft, startDate });
    setStep(STEPS[index + 1]!);
  };

  return (
    <>
      <PageHeader
        title="New enrolment"
        description="Enrol a student with a qualified teacher. Nothing is saved until you confirm."
      />
      <ol className="mb-6 flex flex-wrap gap-2" aria-label="Enrolment steps">
        {STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={s === step ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 py-1 text-sm',
              s === step
                ? 'border-forest bg-forest text-primary-foreground'
                : i < index
                  ? 'border-forest/30 bg-forest-soft text-forest'
                  : 'border-border text-muted-foreground',
            )}
          >
            <span className="tabular-nums">
              {i < index ? <Check className="size-3.5" aria-label="done" /> : i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>

      <Card className="max-w-3xl">
        <CardContent className="flex flex-col gap-5">
          {step === 'Student' && (
            <>
              <Field label="Student" htmlFor="enrol-student" required hint="Only active students can enrol.">
                <NativeSelect
                  id="enrol-student"
                  value={studentId}
                  aria-describedby="enrol-student-hint"
                  onChange={(e) => setStudentId(e.target.value)}
                >
                  <option value="">Choose a student…</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {fullName(s)} ({s.email})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <p className="text-sm text-muted-foreground">
                New to the academy?{' '}
                <Link
                  to="/admin/students/new?returnTo=enrol"
                  className="inline-flex items-center gap-1 font-medium text-forest underline-offset-4 hover:underline"
                >
                  <UserPlus className="size-4" aria-hidden />
                  Register a student first
                </Link>
              </p>
            </>
          )}

          {step === 'Course' && (
            <>
              <Field label="Course" htmlFor="enrol-course" required hint="Archived courses are not offered.">
                <NativeSelect
                  id="enrol-course"
                  value={courseId}
                  aria-describedby="enrol-course-hint"
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    setTeacherId('');
                    setOverride(false);
                  }}
                >
                  <option value="">Choose a course…</option>
                  {LANGUAGES.map((l) => (
                    <optgroup key={l} label={LANGUAGE_LABELS[l]}>
                      {courses
                        .filter((c) => c.language === l)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </NativeSelect>
              </Field>
              {course && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 rounded-md bg-muted/50 p-4 text-sm">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd>
                    {COURSE_CATEGORY_LABELS[course.category]}
                    {course.level ? ` · ${course.level}` : ''}
                  </dd>
                  <dt className="text-muted-foreground">Format</dt>
                  <dd>{COURSE_FORMAT_LABELS[course.format]}</dd>
                  <dt className="text-muted-foreground">Class length</dt>
                  <dd>{course.durationMinutes} minutes</dd>
                  <dt className="text-muted-foreground">About</dt>
                  <dd>{course.description}</dd>
                </dl>
              )}
            </>
          )}

          {step === 'Teacher' && (
            <>
              {qualified.length === 0 ? (
                <p className="rounded-md border border-border bg-muted/50 p-3 text-sm">
                  No active teacher is qualified for {course?.name}. Add or update a teacher first.
                </p>
              ) : (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-medium">
                    Qualified active teachers for {course?.name}
                  </legend>
                  {qualified.map((t) => (
                    <div
                      key={t.id}
                      className={cn(
                        'flex items-start gap-3 rounded-md border p-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                        teacherId === t.id ? 'border-forest bg-forest-soft' : 'border-border',
                      )}
                    >
                      <input
                        id={`enrol-teacher-${t.id}`}
                        type="radio"
                        name="enrol-teacher"
                        value={t.id}
                        checked={teacherId === t.id}
                        onChange={() => setTeacherId(t.id)}
                        aria-describedby={`enrol-teacher-${t.id}-bio`}
                        className="mt-0.5 size-4 accent-forest"
                      />
                      <div>
                        <label htmlFor={`enrol-teacher-${t.id}`} className="cursor-pointer font-medium">
                          {fullName(t)}
                        </label>
                        <p id={`enrol-teacher-${t.id}-bio`} className="text-muted-foreground">
                          {t.bio}
                        </p>
                      </div>
                    </div>
                  ))}
                </fieldset>
              )}
            </>
          )}

          {step === 'Terms' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Enrolment start date" htmlFor="enrol-start" required>
                  <Input
                    id="enrol-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </Field>
                <Field
                  label="Agreed fee (CAD)"
                  htmlFor="enrol-fee"
                  required
                  hint="Set per enrolment; the spec has no course price list."
                >
                  <Input
                    id="enrol-fee"
                    inputMode="decimal"
                    placeholder="480.00"
                    value={fee}
                    aria-describedby="enrol-fee-hint"
                    onChange={(e) => setFee(e.target.value)}
                  />
                </Field>
              </div>
              <div className="flex flex-col gap-3 rounded-md border border-border p-3">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="size-4 accent-forest"
                    checked={withInvoice}
                    onChange={(e) => setWithInvoice(e.target.checked)}
                  />
                  Create an invoice for the agreed fee
                </label>
                {withInvoice && (
                  <Field label="Invoice due date" htmlFor="enrol-due">
                    <Input
                      id="enrol-due"
                      type="date"
                      min={today}
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="sm:max-w-56"
                    />
                  </Field>
                )}
                {withInvoice && feeCents.ok && feeCents.value === 0 && fee.trim() && (
                  <p className="text-xs text-muted-foreground">No invoice is created for a zero fee.</p>
                )}
              </div>
            </>
          )}

          {step === 'Schedule' && (
            <>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">Initial classes</legend>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="enrol-schedule"
                    className="size-4 accent-forest"
                    checked={withSchedule}
                    onChange={() => setWithSchedule(true)}
                  />
                  Schedule classes now
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="enrol-schedule"
                    className="size-4 accent-forest"
                    checked={!withSchedule}
                    onChange={() => setWithSchedule(false)}
                  />
                  No classes yet (schedule later from the calendar)
                </label>
              </fieldset>
              {withSchedule && (
                <>
                  <ScheduleFields
                    idPrefix="enrol-schedule"
                    draft={{ ...draft, mode }}
                    onChange={(d) => {
                      setDraft(d);
                      setOverride(false);
                    }}
                    format={course?.format}
                    minDate={startDate > today ? startDate : today}
                  />
                  <SchedulePreview plan={planned} error={plan && !plan.ok ? plan.error.message : null} />
                  {needsOverride && !blocked && (
                    <OverrideCheckbox id="enrol-override" checked={override} onChange={setOverride} />
                  )}
                </>
              )}
            </>
          )}

          {step === 'Review' && student && course && teacher && (
            <>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="text-muted-foreground">Student</dt>
                <dd className="font-medium">{fullName(student)}</dd>
                <dt className="text-muted-foreground">Course</dt>
                <dd>{course.name}</dd>
                <dt className="text-muted-foreground">Teacher</dt>
                <dd>{fullName(teacher)}</dd>
                <dt className="text-muted-foreground">Starts</dt>
                <dd>{formatIsoDate(startDate)}</dd>
                <dt className="text-muted-foreground">Agreed fee</dt>
                <dd>{feeCents.ok ? formatCad(feeCents.value) : '—'}</dd>
                <dt className="text-muted-foreground">Classes</dt>
                <dd>
                  {withSchedule && planned
                    ? `${planned.length} × ${SESSION_MODE_LABELS[mode].toLowerCase()} from ${formatIsoDate(planned[0]!.date)} at ${draft.time} (Toronto)`
                    : 'None yet'}
                </dd>
                <dt className="text-muted-foreground">Invoice</dt>
                <dd>
                  {input.invoice
                    ? `${feeCents.ok ? formatCad(feeCents.value) : ''}, due ${formatIsoDate(dueDate)}`
                    : 'None'}
                </dd>
              </dl>
              <p className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                Confirming saves everything together, or nothing if any check fails. The student and teacher
                receive in-app notifications only.
              </p>
              {dryRun && !dryRun.ok && <DomainErrorAlert error={dryRun.error} />}
              <DomainErrorAlert error={error} />
            </>
          )}

          {touched && currentError && (
            <p role="alert" className="text-sm font-medium text-danger">
              {currentError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
            {index > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setTouched(false);
                  setStep(STEPS[index - 1]!);
                }}
              >
                <ChevronLeft aria-hidden />
                Back
              </Button>
            ) : (
              <Button variant="secondary" asChild>
                <Link to="/admin/students">Cancel</Link>
              </Button>
            )}
            {step === 'Review' ? (
              <Button
                disabled={pending || (dryRun !== null && !dryRun.ok)}
                onClick={() =>
                  void run(() => service.createEnrolment(input), {
                    onSuccess: () => void navigate(`/admin/students/${studentId}`),
                  })
                }
              >
                {pending ? 'Enrolling…' : 'Confirm enrolment'}
              </Button>
            ) : (
              <Button onClick={next}>
                Continue
                <ChevronRight aria-hidden />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
