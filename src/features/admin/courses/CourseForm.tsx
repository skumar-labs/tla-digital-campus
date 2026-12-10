import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import {
  COURSE_CATEGORIES,
  COURSE_CATEGORY_LABELS,
  COURSE_FORMATS,
  COURSE_FORMAT_LABELS,
  DURATION_OPTIONS,
} from '@/domain/courses';
import { LANGUAGE_LABELS, LANGUAGES, type Course } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { useCampusData, useCampusService } from '@/store/hooks';

const courseSchema = z.object({
  name: z.string().trim().min(3, 'Use 3–80 characters.').max(80, 'Use 3–80 characters.'),
  language: z.enum(['spanish', 'english', 'french']),
  category: z.enum(['fluency', 'examPrep', 'coaching']),
  format: z.enum(['online', 'inPerson', 'hybrid']),
  level: z.string().trim().max(20, 'Use 20 characters or fewer.'),
  durationMinutes: z.coerce.number<string>().int().min(15).max(240),
  description: z.string().trim().max(300, 'Use 300 characters or fewer.'),
});
type CourseFormInput = z.input<typeof courseSchema>;
type CourseFormOutput = z.output<typeof courseSchema>;

export function CourseForm({
  course,
  onSaved,
  onCancel,
}: {
  course?: Course;
  onSaved: (course: Course) => void;
  onCancel: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const { run, pending, error } = useCommand();
  const form = useForm<CourseFormInput, unknown, CourseFormOutput>({
    resolver: zodResolver(
      courseSchema.refine(
        (v) =>
          !Object.values(data.courses).some(
            (c) => c.id !== course?.id && c.name.toLowerCase() === v.name.trim().toLowerCase(),
          ),
        { path: ['name'], message: 'A course with this name already exists.' },
      ),
    ),
    defaultValues: course
      ? {
          name: course.name,
          language: course.language,
          category: course.category,
          format: course.format,
          level: course.level ?? '',
          durationMinutes: String(course.durationMinutes),
          description: course.description,
        }
      : {
          name: '',
          language: 'spanish',
          category: 'fluency',
          format: 'hybrid',
          level: '',
          durationMinutes: '60',
          description: '',
        },
  });
  const errors = form.formState.errors;
  const onSubmit = form.handleSubmit((v) => {
    const input = { ...v, level: v.level || null };
    return run(() => (course ? service.updateCourse(course.id, input) : service.createCourse(input)), {
      onSuccess: onSaved,
    });
  });

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
      <Field label="Course name" htmlFor="course-name" required error={errors.name?.message}>
        <Input {...fieldAria('course-name', errors.name?.message)} {...form.register('name')} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Language"
          htmlFor="course-language"
          hint={course ? 'Fixed once students have enrolled.' : undefined}
        >
          <NativeSelect {...fieldAria('course-language', undefined, !!course)} {...form.register('language')}>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {LANGUAGE_LABELS[l]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Category" htmlFor="course-category">
          <NativeSelect {...fieldAria('course-category')} {...form.register('category')}>
            {COURSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {COURSE_CATEGORY_LABELS[c]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Level or exam"
          htmlFor="course-level"
          error={errors.level?.message}
          hint="e.g. A1, B2 or leave blank for exam courses"
        >
          <Input {...fieldAria('course-level', errors.level?.message, true)} {...form.register('level')} />
        </Field>
        <Field label="Format" htmlFor="course-format">
          <NativeSelect {...fieldAria('course-format')} {...form.register('format')}>
            {COURSE_FORMATS.map((f) => (
              <option key={f} value={f}>
                {COURSE_FORMAT_LABELS[f]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Class length"
          htmlFor="course-duration"
          error={errors.durationMinutes?.message}
          hint={course ? 'Cannot change while classes are scheduled.' : undefined}
        >
          <NativeSelect
            {...fieldAria('course-duration', errors.durationMinutes?.message, !!course)}
            {...form.register('durationMinutes')}
          >
            {DURATION_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d} minutes
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Description" htmlFor="course-description" error={errors.description?.message}>
        <Textarea
          {...fieldAria('course-description', errors.description?.message)}
          {...form.register('description')}
        />
      </Field>
      <DomainErrorAlert error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : course ? 'Save changes' : 'Add course'}
        </Button>
      </div>
    </form>
  );
}
