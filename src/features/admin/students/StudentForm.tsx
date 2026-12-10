import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { fieldAria } from '@/lib/fieldAria';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { STUDENT_STATUSES, normalizeEmail } from '@/domain/students';
import type { Student, StudentStatus } from '@/domain/types';
import { useCampusData, useCampusService } from '@/store/hooks';

const STATUS_LABELS: Record<StudentStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
};

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name.').max(60, 'Use 60 characters or fewer.'),
  lastName: z.string().trim().min(1, 'Enter a last name.').max(60, 'Use 60 characters or fewer.'),
  email: z.string().trim().min(1, 'Enter an e-mail address.').pipe(z.email('Enter a valid e-mail address.')),
  goals: z.string().max(500, 'Use 500 characters or fewer.'),
  status: z.enum(['active', 'paused', 'completed']),
});

type StudentFormValues = z.infer<typeof studentSchema>;

/** Register or edit a student. Duplicate e-mails are checked live and again by the domain command. */
export function StudentForm({
  student,
  onSaved,
  onCancel,
  submitLabel,
}: {
  student?: Student;
  onSaved: (student: Student) => void;
  onCancel: () => void;
  submitLabel: string;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const { run, pending, error } = useCommand();
  const form = useForm<StudentFormValues>({
    resolver: zodResolver(
      studentSchema.refine(
        (v) =>
          !Object.values(data.students).some(
            (s) => s.id !== student?.id && normalizeEmail(s.email) === normalizeEmail(v.email),
          ),
        { path: ['email'], message: 'Another student already uses this e-mail address.' },
      ),
    ),
    defaultValues: student
      ? {
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          goals: student.goals,
          status: student.status,
        }
      : { firstName: '', lastName: '', email: '', goals: '', status: 'active' },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await run(
      () => (student ? service.updateStudent(student.id, values) : service.createStudent(values)),
      {
        onSuccess: onSaved,
      },
    );
    if (result && !result.ok && result.error.code === 'DUPLICATE') {
      form.setError('email', { message: result.error.message });
    }
  });

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="student-first" required error={errors.firstName?.message}>
          <Input
            autoComplete="off"
            {...fieldAria('student-first', errors.firstName?.message)}
            {...form.register('firstName')}
          />
        </Field>
        <Field label="Last name" htmlFor="student-last" required error={errors.lastName?.message}>
          <Input
            autoComplete="off"
            {...fieldAria('student-last', errors.lastName?.message)}
            {...form.register('lastName')}
          />
        </Field>
      </div>
      <Field
        label="E-mail"
        htmlFor="student-email"
        required
        error={errors.email?.message}
        hint="Fictional addresses only, e.g. name@example.com."
      >
        <Input
          type="email"
          autoComplete="off"
          {...fieldAria('student-email', errors.email?.message, true)}
          {...form.register('email')}
        />
      </Field>
      <Field
        label="Status"
        htmlFor="student-status"
        error={errors.status?.message}
        hint={student ? 'A student with upcoming classes must stay active.' : undefined}
      >
        <NativeSelect
          {...fieldAria('student-status', errors.status?.message, !!student)}
          {...form.register('status')}
        >
          {STUDENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Learning goals" htmlFor="student-goals" error={errors.goals?.message}>
        <Textarea {...fieldAria('student-goals', errors.goals?.message)} {...form.register('goals')} />
      </Field>
      {error && error.code !== 'DUPLICATE' && <DomainErrorAlert error={error} />}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
