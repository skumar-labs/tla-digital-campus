import { NotebookPen } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { PageHeader } from '@/components/common/PageHeader';
import { HomeworkStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { useCommand } from '@/components/common/useCommand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { RESPONSE_MAX, RESPONSE_MIN } from '@/domain/learning';
import { fullName } from '@/domain/names';
import { isHomeworkOverdue } from '@/domain/teaching';
import { diffIsoDates, torontoDateOf } from '@/domain/time';
import type { CampusData, Homework } from '@/domain/types';
import { fieldAria } from '@/lib/fieldAria';
import { formatDateTime, formatIsoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useCampusService, useNow, usePersona } from '@/store/hooks';

const FILTERS = { todo: 'To do', submitted: 'Submitted', reviewed: 'Reviewed', all: 'All' } as const;
type Filter = keyof typeof FILTERS;
const STATUS_OF: Record<Exclude<Filter, 'all'>, Homework['status']> = {
  todo: 'assigned',
  submitted: 'submitted',
  reviewed: 'reviewed',
};

function dueLabel(h: Homework, today: string): string {
  // Days from today until the due date (negative once it has passed).
  const days = diffIsoDates(today, h.dueDate);
  if (h.status !== 'assigned') return `Due ${formatIsoDate(h.dueDate, 'MMM d')}`;
  if (days < 0) return `Was due ${formatIsoDate(h.dueDate, 'MMM d')}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due ${formatIsoDate(h.dueDate, 'EEE MMM d')} (in ${days} days)`;
}

function context(data: CampusData, h: Homework): string {
  const session = data.sessions[h.sessionId];
  const course = session ? data.courses[session.courseId]?.name : undefined;
  const teacher = data.teachers[h.teacherId];
  return [course, teacher ? fullName(teacher) : undefined].filter(Boolean).join(' · ');
}

/** The student's own homework: open it, submit a text response, read feedback. */
export function StudentHomeworkPage() {
  const data = useCampusData();
  const now = useNow();
  const studentId = usePersona((s) => s.studentId);
  const today = torontoDateOf(now);
  const [params, setParams] = useSearchParams();
  const raw = params.get('show') ?? 'todo';
  const filter: Filter = raw in FILTERS ? (raw as Filter) : 'todo';
  const openId = params.get('homework');

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const mine = Object.values(data.homework).filter((h) => h.studentId === studentId);
  const counts = Object.fromEntries(
    (Object.keys(FILTERS) as Filter[]).map((f) => [
      f,
      f === 'all' ? mine.length : mine.filter((h) => h.status === STATUS_OF[f]).length,
    ]),
  ) as Record<Filter, number>;
  const shown = mine
    .filter((h) => filter === 'all' || h.status === STATUS_OF[filter])
    .sort((a, b) =>
      filter === 'todo' ? a.dueDate.localeCompare(b.dueDate) : b.assignedAtUtc.localeCompare(a.assignedAtUtc),
    );
  const overdue = mine.filter((h) => isHomeworkOverdue(h, today)).length;

  return (
    <>
      <PageHeader
        title="Homework"
        description={
          counts.todo === 0
            ? 'Nothing to do right now. Feedback from your teacher appears here once they review your work.'
            : `${counts.todo} to do${overdue ? `, ${overdue} past the due date` : ''}. Submit a written response; your teacher reviews it and leaves feedback.`
        }
      />

      <div
        role="group"
        aria-label="Show homework"
        className="mb-4 inline-flex flex-wrap rounded-md border border-border bg-card p-0.5 shadow-card"
      >
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => update({ show: f === 'todo' ? null : f })}
            className={cn(
              'min-h-9 rounded px-3 py-1.5 text-sm transition-colors',
              filter === f ? 'bg-forest text-white' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {FILTERS[f]} ({counts[f]})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={NotebookPen}
            title={filter === 'todo' ? 'All done' : `No ${FILTERS[filter].toLowerCase()} homework`}
            description={filter === 'todo' ? 'New homework from your teacher will appear here.' : undefined}
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {shown.map((h) => {
            const late = isHomeworkOverdue(h, today);
            return (
              <li key={h.id}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-semibold">{h.title}</h2>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {late && <Badge tone="danger">Overdue</Badge>}
                      <HomeworkStatusBadge status={h.status} />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{context(data, h)}</p>
                  <p className={cn('text-sm', late && 'font-medium text-danger')}>{dueLabel(h, today)}</p>
                  {h.status === 'reviewed' && h.teacherFeedback && (
                    <p className="line-clamp-2 border-l-2 border-gold pl-3 text-sm">{h.teacherFeedback}</p>
                  )}
                  <div className="mt-auto pt-1">
                    <Button
                      variant={h.status === 'assigned' ? 'default' : 'secondary'}
                      onClick={() => update({ homework: h.id })}
                      aria-label={`${h.status === 'assigned' ? 'Open and submit' : 'View'} ${h.title}`}
                    >
                      {h.status === 'assigned'
                        ? 'Open and submit'
                        : h.status === 'reviewed'
                          ? 'View feedback'
                          : 'View'}
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <HomeworkDialog homeworkId={openId} onClose={() => update({ homework: null })} />
    </>
  );
}

function HomeworkDialog({ homeworkId, onClose }: { homeworkId: string | null; onClose: () => void }) {
  const data = useCampusData();
  const studentId = usePersona((s) => s.studentId);
  const homework = homeworkId ? data.homework[homeworkId] : undefined;
  const visible = homework && homework.studentId === studentId;
  return (
    <Dialog open={!!homeworkId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        {visible ? (
          <HomeworkBody key={homework.id} homework={homework} onClose={onClose} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Homework not available</DialogTitle>
              <DialogDescription>
                This homework does not exist or belongs to another student.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={onClose}>Close</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function HomeworkBody({ homework, onClose }: { homework: Homework; onClose: () => void }) {
  const data = useCampusData();
  const now = useNow();
  const service = useCampusService();
  const today = torontoDateOf(now);
  const late = isHomeworkOverdue(homework, today);
  const [response, setResponse] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { run, pending, error } = useCommand();
  const responseError =
    response.trim().length < RESPONSE_MIN
      ? `Write your response (at least ${RESPONSE_MIN} characters).`
      : undefined;
  const shownError = attempted ? responseError : undefined;
  const session = data.sessions[homework.sessionId];

  return (
    <>
      <DialogHeader>
        <DialogTitle>{homework.title}</DialogTitle>
        <DialogDescription>
          {context(data, homework)} · {dueLabel(homework, today)}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-2">
        <HomeworkStatusBadge status={homework.status} />
        {late && <Badge tone="danger">Overdue</Badge>}
      </div>
      <section aria-label="Instructions" className="text-sm">
        <h3 className="mb-1 font-medium">Instructions</h3>
        <p className="whitespace-pre-line">{homework.instructions}</p>
        {session && (
          <Link
            to={`/student/classes/${session.id}`}
            className="mt-1 inline-block text-xs font-medium text-forest underline-offset-4 hover:underline"
          >
            From the lesson on {formatIsoDate(torontoDateOf(session.startsAtUtc), 'MMM d')}
          </Link>
        )}
      </section>

      {homework.status === 'assigned' ? (
        confirming ? (
          <div className="flex flex-col gap-3" role="group" aria-label="Confirm submission">
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
              <p className="font-medium">Submit this response?</p>
              <p className="mt-1 text-muted-foreground">
                You cannot edit it after submitting.
                {late ? ' It is past the due date and will be marked late.' : ''}
              </p>
              <blockquote className="mt-2 whitespace-pre-line border-l-2 border-gold pl-3">
                {response.trim()}
              </blockquote>
            </div>
            <DomainErrorAlert error={error} />
            <DialogFooter>
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
                Keep editing
              </Button>
              <Button
                disabled={pending}
                onClick={() =>
                  void run(() => service.submitHomework({ homeworkId: homework.id, response }), {
                    onSuccess: onClose,
                  })
                }
              >
                {pending ? 'Submitting…' : 'Confirm and submit'}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setAttempted(true);
              if (!responseError) setConfirming(true);
            }}
          >
            <Field
              label="Your response"
              htmlFor="hw-response"
              required
              error={shownError}
              hint={`Text only. ${response.length}/${RESPONSE_MAX} characters.`}
            >
              <Textarea
                {...fieldAria('hw-response', shownError, true)}
                value={response}
                maxLength={RESPONSE_MAX}
                rows={6}
                onChange={(e) => setResponse(e.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onClose}>
                Close
              </Button>
              <Button type="submit">Submit homework</Button>
            </DialogFooter>
          </form>
        )
      ) : (
        <>
          <section aria-label="Your response" className="text-sm">
            <h3 className="mb-1 font-medium">Your response</h3>
            <blockquote className="whitespace-pre-line border-l-2 border-gold pl-3">
              {homework.studentResponse}
            </blockquote>
            {homework.submittedAtUtc && (
              <p className="mt-1 text-xs text-muted-foreground">
                Submitted {formatDateTime(homework.submittedAtUtc)}
                {torontoDateOf(homework.submittedAtUtc) > homework.dueDate ? ' (after the due date)' : ''}
              </p>
            )}
          </section>
          {homework.status === 'reviewed' ? (
            <section
              aria-label="Teacher feedback"
              className="rounded-md border border-border bg-forest-soft/40 p-3 text-sm"
            >
              <h3 className="mb-1 font-medium">Teacher feedback</h3>
              <p className="whitespace-pre-line">{homework.teacherFeedback}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {homework.score !== null
                  ? `Score ${homework.score}/100 (your teacher’s internal mark) · `
                  : ''}
                {homework.reviewedAtUtc ? `Reviewed ${formatDateTime(homework.reviewedAtUtc)}` : ''}
              </p>
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">Waiting for your teacher’s review.</p>
          )}
          <DialogFooter>
            <Button onClick={onClose}>Close</Button>
          </DialogFooter>
        </>
      )}
    </>
  );
}
