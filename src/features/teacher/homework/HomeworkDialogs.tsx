import { useState } from 'react';
import { Link } from 'react-router';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { HomeworkStatusBadge } from '@/components/common/StatusBadges';
import { useCommand } from '@/components/common/useCommand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { fullName } from '@/domain/names';
import { isHomeworkOverdue, SCORE_MAX, SCORE_MIN, teacherStudentSummaries } from '@/domain/teaching';
import { addDaysToIsoDate, torontoDateOf } from '@/domain/time';
import type { Homework } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { formatDateTime, formatIsoDate, formatSessionRange } from '@/lib/format';
import { useCampusData, useCampusService, useNow, usePersona } from '@/store/hooks';

/** Lessons (not cancelled) between this teacher and a student, newest first. */
function lessonsFor(data: ReturnType<typeof useCampusData>, teacherId: string, studentId: string) {
  return Object.values(data.sessions)
    .filter((s) => s.teacherId === teacherId && s.studentId === studentId && s.status !== 'cancelled')
    .sort((a, b) => b.startsAtUtc.localeCompare(a.startsAtUtc));
}

export function AssignHomeworkDialog({
  open,
  onOpenChange,
  studentId,
  sessionId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId?: string;
  sessionId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {open && (
          <AssignHomeworkForm
            initialStudentId={studentId}
            initialSessionId={sessionId}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AssignHomeworkForm({
  initialStudentId,
  initialSessionId,
  onDone,
}: {
  initialStudentId?: string;
  initialSessionId?: string;
  onDone: () => void;
}) {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const teacherId = usePersona((s) => s.teacherId);
  const today = torontoDateOf(now);
  const students = teacherStudentSummaries(data, teacherId, now).map((s) => s.student);
  const preset = initialSessionId ? data.sessions[initialSessionId] : undefined;
  const [studentId, setStudentId] = useState(preset?.studentId ?? initialStudentId ?? students[0]?.id ?? '');
  const lessons = studentId ? lessonsFor(data, teacherId, studentId) : [];
  const defaultLesson = (list: typeof lessons) =>
    list.find((s) => s.status === 'completed')?.id ?? list[0]?.id ?? '';
  const [lessonId, setLessonId] = useState(preset?.id ?? defaultLesson(lessons));
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(addDaysToIsoDate(today, 7));
  // Errors appear after the first submit attempt, then update live as fields are fixed.
  const [attempted, setAttempted] = useState(false);
  const validate = () => {
    const found: Partial<Record<'student' | 'lesson' | 'title' | 'instructions' | 'due', string>> = {};
    if (!studentId) found.student = 'Choose a student.';
    if (!lessonId) found.lesson = 'Choose the lesson this homework belongs to.';
    if (title.trim().length < 3) found.title = 'Use 3–100 characters.';
    if (instructions.trim().length < 5) found.instructions = 'Add instructions (at least 5 characters).';
    if (!dueDate) found.due = 'Choose a due date.';
    else if (dueDate < today) found.due = 'The due date cannot be in the past.';
    return found;
  };
  const errors = attempted ? validate() : {};
  const { run, pending, error } = useCommand();

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setAttempted(true);
        if (Object.keys(validate()).length > 0) return;
        void run(() => service.assignHomework({ sessionId: lessonId, title, instructions, dueDate }), {
          onSuccess: onDone,
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Assign homework</DialogTitle>
        <DialogDescription>
          Text-based work only; students reply in writing. No files are uploaded.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Student" htmlFor="hw-student" required error={errors.student}>
          <NativeSelect
            {...fieldAria('hw-student', errors.student)}
            value={studentId}
            disabled={!!preset}
            onChange={(e) => {
              setStudentId(e.target.value);
              setLessonId(defaultLesson(lessonsFor(data, teacherId, e.target.value)));
            }}
          >
            {students.length === 0 && <option value="">No students</option>}
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {fullName(s)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Lesson" htmlFor="hw-lesson" required error={errors.lesson}>
          <NativeSelect
            {...fieldAria('hw-lesson', errors.lesson)}
            value={lessonId}
            disabled={!!preset}
            onChange={(e) => setLessonId(e.target.value)}
          >
            {lessons.length === 0 && <option value="">No lessons yet</option>}
            {lessons.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSessionRange(s.startsAtUtc, s.endsAtUtc)}
                {s.status === 'completed' ? ' · completed' : ''}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Title" htmlFor="hw-title" required error={errors.title}>
        <Input
          {...fieldAria('hw-title', errors.title)}
          value={title}
          maxLength={100}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field label="Instructions" htmlFor="hw-instructions" required error={errors.instructions}>
        <Textarea
          {...fieldAria('hw-instructions', errors.instructions)}
          value={instructions}
          maxLength={1000}
          rows={4}
          onChange={(e) => setInstructions(e.target.value)}
        />
      </Field>
      <Field label="Due date" htmlFor="hw-due" required error={errors.due}>
        <Input
          {...fieldAria('hw-due', errors.due)}
          type="date"
          min={today}
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </Field>
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || students.length === 0}>
          {pending ? 'Assigning…' : 'Assign homework'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Assignment detail; submitted work can be reviewed with feedback and an optional score. */
export function HomeworkDetailDialog({
  homeworkId,
  onOpenChange,
}: {
  homeworkId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const data = useCampusData();
  const teacherId = usePersona((s) => s.teacherId);
  const homework = homeworkId ? data.homework[homeworkId] : undefined;
  return (
    <Dialog open={!!homeworkId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {homework && homework.teacherId === teacherId ? (
          <HomeworkDetail key={homework.id} homework={homework} onClose={() => onOpenChange(false)} />
        ) : (
          <DialogHeader>
            <DialogTitle>Homework not available</DialogTitle>
            <DialogDescription>
              This homework does not exist or was assigned by another teacher.
            </DialogDescription>
          </DialogHeader>
        )}
      </DialogContent>
    </Dialog>
  );
}

function HomeworkDetail({ homework, onClose }: { homework: Homework; onClose: () => void }) {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const student = data.students[homework.studentId];
  const overdue = isHomeworkOverdue(homework, torontoDateOf(now));
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState('');
  const [attempted, setAttempted] = useState(false);
  const parsed = score.trim() === '' ? null : Number(score);
  const validate = () => {
    const found: { feedback?: string; score?: string } = {};
    if (feedback.trim().length < 3)
      found.feedback = 'Write feedback for the student (at least 3 characters).';
    if (parsed !== null && (!Number.isInteger(parsed) || parsed < SCORE_MIN || parsed > SCORE_MAX))
      found.score = `Use a whole number from ${SCORE_MIN} to ${SCORE_MAX}, or leave it blank.`;
    return found;
  };
  const errors = attempted ? validate() : {};
  const { run, pending, error } = useCommand();

  return (
    <>
      <DialogHeader>
        <DialogTitle>{homework.title}</DialogTitle>
        <DialogDescription>
          {student ? (
            <Link
              className="text-forest underline-offset-4 hover:underline"
              to={`/teacher/students/${student.id}`}
            >
              {fullName(student)}
            </Link>
          ) : (
            'Unknown student'
          )}{' '}
          · due {formatIsoDate(homework.dueDate)}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-2">
        <HomeworkStatusBadge status={homework.status} />
        {overdue && <Badge tone="danger">Overdue</Badge>}
      </div>
      <section aria-label="Instructions" className="text-sm">
        <h3 className="mb-1 font-medium">Instructions</h3>
        <p className="whitespace-pre-line text-muted-foreground">{homework.instructions}</p>
      </section>
      <section aria-label="Student response" className="text-sm">
        <h3 className="mb-1 font-medium">Student response</h3>
        {homework.studentResponse ? (
          <>
            <blockquote className="whitespace-pre-line border-l-2 border-gold pl-3">
              {homework.studentResponse}
            </blockquote>
            {homework.submittedAtUtc && (
              <p className="mt-1 text-xs text-muted-foreground">
                Submitted {formatDateTime(homework.submittedAtUtc)}
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            Not submitted yet. Students submit text responses in the Student Portal.
          </p>
        )}
      </section>

      {homework.status === 'reviewed' && (
        <section
          aria-label="Your feedback"
          className="rounded-md border border-border bg-muted/40 p-3 text-sm"
        >
          <h3 className="mb-1 font-medium">Your feedback</h3>
          <p className="whitespace-pre-line">{homework.teacherFeedback}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {homework.score !== null ? `Internal score ${homework.score}/100 · ` : ''}
            {homework.reviewedAtUtc ? `Reviewed ${formatDateTime(homework.reviewedAtUtc)}` : ''}
          </p>
        </section>
      )}

      {homework.status === 'submitted' ? (
        <form
          noValidate
          className="flex flex-col gap-4 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            setAttempted(true);
            if (Object.keys(validate()).length > 0) return;
            void run(() => service.reviewHomework({ homeworkId: homework.id, feedback, score: parsed }), {
              onSuccess: onClose,
            });
          }}
        >
          <h3 className="text-sm font-semibold">Review submission</h3>
          <Field
            label="Feedback"
            htmlFor="review-feedback"
            required
            error={errors.feedback}
            hint="The student sees this."
          >
            <Textarea
              {...fieldAria('review-feedback', errors.feedback, true)}
              value={feedback}
              maxLength={1000}
              rows={4}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </Field>
          <Field
            label="Score (optional)"
            htmlFor="review-score"
            error={errors.score}
            hint="Internal 0–100 assessment, not an official exam score."
          >
            <Input
              {...fieldAria('review-score', errors.score, true)}
              inputMode="numeric"
              value={score}
              maxLength={3}
              onChange={(e) => setScore(e.target.value)}
              className="sm:max-w-32"
            />
          </Field>
          <DomainErrorAlert error={error} />
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save review'}
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      )}
    </>
  );
}
