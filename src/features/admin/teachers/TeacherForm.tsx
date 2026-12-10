import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { normalizeEmail } from '@/domain/students';
import { teacherToInput, type AvailabilityWindowInput } from '@/domain/teachers';
import { LANGUAGE_LABELS, LANGUAGES, type Language, type Teacher, type Weekday } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { useCampusData, useCampusService } from '@/store/hooks';

const teacherSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name.').max(60, 'Use 60 characters or fewer.'),
  lastName: z.string().trim().min(1, 'Enter a last name.').max(60, 'Use 60 characters or fewer.'),
  email: z.string().trim().min(1, 'Enter an e-mail address.').pipe(z.email('Enter a valid e-mail address.')),
  languages: z.array(z.enum(['spanish', 'english', 'french'])).min(1, 'Choose at least one language.'),
  bio: z.string().max(500, 'Use 500 characters or fewer.'),
  status: z.enum(['active', 'inactive']),
});
type TeacherValues = z.infer<typeof teacherSchema>;

const DEFAULT_WINDOWS: AvailabilityWindowInput[] = ([1, 2, 3, 4, 5] as Weekday[]).map((weekday) => ({
  weekday,
  start: '09:00',
  end: '17:00',
}));

/** Add or edit a teacher's profile, languages and status. Availability has its own editor. */
export function TeacherForm({
  teacher,
  onSaved,
  onCancel,
}: {
  teacher?: Teacher;
  onSaved: (teacher: Teacher) => void;
  onCancel: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const { run, pending, error } = useCommand();
  const form = useForm<TeacherValues>({
    resolver: zodResolver(
      teacherSchema.refine(
        (v) =>
          !Object.values(data.teachers).some(
            (t) => t.id !== teacher?.id && normalizeEmail(t.email) === normalizeEmail(v.email),
          ),
        { path: ['email'], message: 'Another teacher already uses this e-mail address.' },
      ),
    ),
    defaultValues: teacher
      ? {
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          email: teacher.email,
          languages: [...teacher.languages],
          bio: teacher.bio,
          status: teacher.status,
        }
      : { firstName: '', lastName: '', email: '', languages: [], bio: '', status: 'active' },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((v) => {
    const input = {
      ...v,
      languages: v.languages as Language[],
      availability: teacher ? teacherToInput(teacher).availability : DEFAULT_WINDOWS,
    };
    return run(() => (teacher ? service.updateTeacher(teacher.id, input) : service.createTeacher(input)), {
      onSuccess: onSaved,
    });
  });

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="teacher-first" required error={errors.firstName?.message}>
          <Input
            autoComplete="off"
            {...fieldAria('teacher-first', errors.firstName?.message)}
            {...form.register('firstName')}
          />
        </Field>
        <Field label="Last name" htmlFor="teacher-last" required error={errors.lastName?.message}>
          <Input
            autoComplete="off"
            {...fieldAria('teacher-last', errors.lastName?.message)}
            {...form.register('lastName')}
          />
        </Field>
      </div>
      <Field
        label="E-mail"
        htmlFor="teacher-email"
        required
        error={errors.email?.message}
        hint="Fictional addresses only."
      >
        <Input
          type="email"
          autoComplete="off"
          {...fieldAria('teacher-email', errors.email?.message, true)}
          {...form.register('email')}
        />
      </Field>
      <fieldset
        className="flex flex-col gap-1.5"
        aria-describedby={errors.languages ? 'teacher-languages-error' : undefined}
      >
        <legend className="text-sm font-medium">
          Qualified languages
          <span className="text-danger" aria-hidden>
            {' '}
            *
          </span>
        </legend>
        <div className="flex flex-wrap gap-4">
          {LANGUAGES.map((l) => (
            <label key={l} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                value={l}
                className="size-4 accent-forest"
                {...form.register('languages')}
              />
              {LANGUAGE_LABELS[l]}
            </label>
          ))}
        </div>
        {errors.languages && (
          <p id="teacher-languages-error" className="text-xs font-medium text-danger">
            {errors.languages.message}
          </p>
        )}
      </fieldset>
      <Field
        label="Status"
        htmlFor="teacher-status"
        hint="Teachers with upcoming classes cannot be deactivated."
      >
        <NativeSelect {...fieldAria('teacher-status', undefined, true)} {...form.register('status')}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </NativeSelect>
      </Field>
      <Field label="Qualifications and bio" htmlFor="teacher-bio" error={errors.bio?.message}>
        <Textarea {...fieldAria('teacher-bio', errors.bio?.message)} {...form.register('bio')} />
      </Field>
      {!teacher && (
        <p className="text-xs text-muted-foreground">
          New teachers start with weekday availability, 9:00 AM–5:00 PM Toronto time. Adjust it on their
          profile.
        </p>
      )}
      <DomainErrorAlert error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : teacher ? 'Save changes' : 'Add teacher'}
        </Button>
      </div>
    </form>
  );
}
