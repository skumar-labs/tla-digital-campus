import { useState } from 'react';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { useCommand } from '@/components/common/useCommand';
import { Button } from '@/components/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { fullName } from '@/domain/names';
import { progressHistory } from '@/domain/teaching';
import { addDaysToIsoDate, torontoDateOf } from '@/domain/time';
import type { Attendance, ClassSession, SkillRatings } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { formatSessionRange } from '@/lib/format';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';
import { RUBRIC_NOTE } from '../copy';
import { RatingFields } from '../progress/ProgressComponents';

type Errors = Partial<
  Record<'attendance' | 'notes' | 'hwTitle' | 'hwInstructions' | 'hwDue' | 'progressNote', string>
>;

/**
 * Lesson completion: attendance, student-visible notes and optional homework
 * and progress, submitted as one atomic command.
 */
export function CompleteLessonForm({
  session,
  onBack,
  onDone,
}: {
  session: ClassSession;
  onBack: () => void;
  onDone: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const today = torontoDateOf(now);
  const student = data.students[session.studentId];
  const course = data.courses[session.courseId];
  const latest = progressHistory(data, session.studentId, session.teacherId).at(-1);

  const [attendance, setAttendance] = useState<Attendance | ''>('');
  const [topics, setTopics] = useState('');
  const [notes, setNotes] = useState('');
  const [addHomework, setAddHomework] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwInstructions, setHwInstructions] = useState('');
  const [hwDue, setHwDue] = useState(addDaysToIsoDate(today, 7));
  const [addProgress, setAddProgress] = useState(false);
  const [ratings, setRatings] = useState<SkillRatings>(
    latest?.ratings ?? { speaking: 3, listening: 3, reading: 3, writing: 3 },
  );
  const [observation, setObservation] = useState('');
  const [nextGoal, setNextGoal] = useState('');
  // Errors appear after the first submit attempt, then update live as fields are fixed.
  const [attempted, setAttempted] = useState(false);
  const { run, pending, error } = useCommand();
  const progressAllowed = attendance !== 'absent';

  const validate = (): Errors => {
    const e: Errors = {};
    if (!attendance) e.attendance = 'Choose present or absent.';
    if (notes.trim().length < 3) e.notes = 'Write a short note for the student (at least 3 characters).';
    if (addHomework) {
      if (hwTitle.trim().length < 3) e.hwTitle = 'Give the homework a title (3–100 characters).';
      if (hwInstructions.trim().length < 5) e.hwInstructions = 'Add instructions (at least 5 characters).';
      if (!hwDue) e.hwDue = 'Choose a due date.';
      else if (hwDue < today) e.hwDue = 'The due date cannot be in the past.';
    }
    if (addProgress && progressAllowed && observation.trim().length < 3)
      e.progressNote = 'Add a short observation (at least 3 characters).';
    return e;
  };
  const errors: Errors = attempted ? validate() : {};

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const found = validate();
        setAttempted(true);
        if (Object.keys(found).length > 0 || !attendance) return;
        void run(
          () =>
            service.completeLesson({
              sessionId: session.id,
              attendance,
              topicsCovered: topics,
              lessonNotes: notes,
              homework: addHomework ? { title: hwTitle, instructions: hwInstructions, dueDate: hwDue } : null,
              progress: addProgress && progressAllowed ? { ratings, note: observation, nextGoal } : null,
            }),
          { onSuccess: onDone },
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>Complete lesson</DialogTitle>
        <DialogDescription>
          {course?.name} with {student ? fullName(student) : 'the student'},{' '}
          {formatSessionRange(session.startsAtUtc, session.endsAtUtc)} (Toronto time). Everything below is
          saved together.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">
          Attendance
          <span className="text-danger" aria-hidden>
            {' '}
            *
          </span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {(['present', 'absent'] as const).map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm has-[:checked]:border-forest has-[:checked]:bg-forest-soft"
            >
              <input
                type="radio"
                name="attendance"
                value={value}
                checked={attendance === value}
                onChange={() => setAttendance(value)}
                className="accent-forest"
              />
              {value === 'present' ? 'Present' : 'Absent'}
            </label>
          ))}
        </div>
        {errors.attendance && (
          <p id="attendance-error" className="text-xs font-medium text-danger">
            {errors.attendance}
          </p>
        )}
      </fieldset>

      <section aria-labelledby="lesson-section" className="flex flex-col gap-4">
        <h3 id="lesson-section" className="text-sm font-semibold">
          Lesson record
        </h3>
        <Field
          label="Topics covered"
          htmlFor="complete-topics"
          hint="Optional. Shown at the top of the notes."
        >
          <Input
            {...fieldAria('complete-topics', undefined, true)}
            value={topics}
            maxLength={300}
            onChange={(e) => setTopics(e.target.value)}
          />
        </Field>
        <Field
          label="Lesson notes"
          htmlFor="complete-notes"
          required
          error={errors.notes}
          hint="Visible to the student and the academy."
        >
          <Textarea
            {...fieldAria('complete-notes', errors.notes, true)}
            value={notes}
            maxLength={2000}
            rows={4}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </section>

      <section
        aria-labelledby="hw-section"
        className="flex flex-col gap-3 rounded-md border border-border p-4"
      >
        <label className="flex items-center gap-2 text-sm font-semibold" id="hw-section">
          <input
            type="checkbox"
            checked={addHomework}
            onChange={(e) => setAddHomework(e.target.checked)}
            className="size-4 accent-forest"
          />
          Assign homework
        </label>
        {addHomework && (
          <div className="flex flex-col gap-3">
            <Field label="Homework title" htmlFor="complete-hw-title" required error={errors.hwTitle}>
              <Input
                {...fieldAria('complete-hw-title', errors.hwTitle)}
                value={hwTitle}
                maxLength={100}
                onChange={(e) => setHwTitle(e.target.value)}
              />
            </Field>
            <Field
              label="Instructions"
              htmlFor="complete-hw-instructions"
              required
              error={errors.hwInstructions}
            >
              <Textarea
                {...fieldAria('complete-hw-instructions', errors.hwInstructions)}
                value={hwInstructions}
                maxLength={1000}
                onChange={(e) => setHwInstructions(e.target.value)}
              />
            </Field>
            <Field label="Due date" htmlFor="complete-hw-due" required error={errors.hwDue}>
              <Input
                {...fieldAria('complete-hw-due', errors.hwDue)}
                type="date"
                min={today}
                value={hwDue}
                onChange={(e) => setHwDue(e.target.value)}
              />
            </Field>
          </div>
        )}
      </section>

      <section
        aria-labelledby="progress-section"
        className="flex flex-col gap-3 rounded-md border border-border p-4"
      >
        <label className="flex items-center gap-2 text-sm font-semibold" id="progress-section">
          <input
            type="checkbox"
            checked={addProgress && progressAllowed}
            disabled={!progressAllowed}
            onChange={(e) => setAddProgress(e.target.checked)}
            className="size-4 accent-forest"
          />
          Record progress and observations
        </label>
        {!progressAllowed && (
          <p className="text-xs text-muted-foreground">
            Progress is recorded only for lessons the student attended.
          </p>
        )}
        {addProgress && progressAllowed && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">{RUBRIC_NOTE}</p>
            <RatingFields
              idPrefix="complete-rating"
              value={ratings}
              onChange={setRatings}
              previous={latest?.ratings}
            />
            <Field
              label="Performance observations"
              htmlFor="complete-observation"
              required
              error={errors.progressNote}
            >
              <Textarea
                {...fieldAria('complete-observation', errors.progressNote)}
                value={observation}
                maxLength={500}
                onChange={(e) => setObservation(e.target.value)}
              />
            </Field>
            <Field label="Next goal" htmlFor="complete-goal">
              <Input
                {...fieldAria('complete-goal')}
                value={nextGoal}
                maxLength={200}
                onChange={(e) => setNextGoal(e.target.value)}
              />
            </Field>
          </div>
        )}
      </section>

      {Object.values(errors).some(Boolean) && (
        <p role="alert" className="text-sm font-medium text-danger">
          Check the highlighted fields.
        </p>
      )}
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Complete lesson'}
        </Button>
      </DialogFooter>
    </form>
  );
}
