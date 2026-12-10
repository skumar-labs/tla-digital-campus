import { useState } from 'react';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { useCommand } from '@/components/common/useCommand';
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
import { progressHistory } from '@/domain/teaching';
import type { SkillRatings } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { formatSessionRange } from '@/lib/format';
import { useCampusData, useCampusService, usePersona } from '@/store/hooks';
import { RUBRIC_NOTE } from '../copy';
import { RatingFields } from './ProgressComponents';

export function RecordProgressDialog({
  open,
  onOpenChange,
  studentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {open && <RecordProgressForm studentId={studentId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function RecordProgressForm({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const data = useCampusData();
  const service = useCampusService();
  const teacherId = usePersona((s) => s.teacherId);
  const student = data.students[studentId];
  const enrolments = Object.values(data.enrolments).filter(
    (e) => e.teacherId === teacherId && e.studentId === studentId && e.status !== 'cancelled',
  );
  const latest = progressHistory(data, studentId, teacherId).at(-1);
  const [enrolmentId, setEnrolmentId] = useState(enrolments[0]?.id ?? '');
  const linked = new Set(Object.values(data.progressEntries).map((p) => p.sessionId));
  const lessons = Object.values(data.sessions)
    .filter(
      (s) =>
        s.enrolmentId === enrolmentId &&
        s.status === 'completed' &&
        s.attendance === 'present' &&
        !linked.has(s.id),
    )
    .sort((a, b) => b.startsAtUtc.localeCompare(a.startsAtUtc));
  const [sessionId, setSessionId] = useState('');
  const [ratings, setRatings] = useState<SkillRatings>(
    latest?.ratings ?? { speaking: 3, listening: 3, reading: 3, writing: 3 },
  );
  const [note, setNote] = useState('');
  const [nextGoal, setNextGoal] = useState('');
  const [attempted, setAttempted] = useState(false);
  const noteProblem = note.trim().length < 3 ? 'Add a short observation (at least 3 characters).' : undefined;
  const noteError = attempted ? noteProblem : undefined;
  const { run, pending, error } = useCommand();

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setAttempted(true);
        if (noteProblem) return;
        void run(
          () =>
            service.recordProgress({ enrolmentId, sessionId: sessionId || null, ratings, note, nextGoal }),
          { onSuccess: onDone },
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>Record progress</DialogTitle>
        <DialogDescription>
          {student ? fullName(student) : 'Student'} · {RUBRIC_NOTE}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Enrolment" htmlFor="progress-enrolment" required>
          <NativeSelect
            {...fieldAria('progress-enrolment')}
            value={enrolmentId}
            onChange={(e) => {
              setEnrolmentId(e.target.value);
              setSessionId('');
            }}
          >
            {enrolments.map((e) => (
              <option key={e.id} value={e.id}>
                {data.courses[e.courseId]?.name ?? 'Course'}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Related lesson"
          htmlFor="progress-lesson"
          hint="Optional. Completed lessons without an entry."
        >
          <NativeSelect
            {...fieldAria('progress-lesson', undefined, true)}
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
          >
            <option value="">General check-in (no lesson)</option>
            {lessons.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSessionRange(s.startsAtUtc, s.endsAtUtc)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <RatingFields
        idPrefix="progress-rating"
        value={ratings}
        onChange={setRatings}
        previous={latest?.ratings}
      />
      <Field label="Observations" htmlFor="progress-note" required error={noteError}>
        <Textarea
          {...fieldAria('progress-note', noteError)}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Field label="Next goal" htmlFor="progress-goal">
        <Input
          {...fieldAria('progress-goal')}
          value={nextGoal}
          maxLength={200}
          onChange={(e) => setNextGoal(e.target.value)}
        />
      </Field>
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !enrolmentId}>
          {pending ? 'Saving…' : 'Save progress'}
        </Button>
      </DialogFooter>
    </form>
  );
}
