import { AlertTriangle, ArrowRight, CheckCircle2, Repeat, XCircle } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DomainErrorAlert } from '@/components/common/DomainErrorAlert';
import { Field } from '@/components/common/Field';
import { PageHeader } from '@/components/common/PageHeader';
import { RequestStatusBadge } from '@/components/common/StatusBadges';
import { useCommand } from '@/components/common/useCommand';
import { EmptyState } from '@/components/common/states';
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
import { fullName } from '@/domain/names';
import { checkRescheduleProposal } from '@/domain/reschedule';
import type { RescheduleRequest, RescheduleStatus } from '@/domain/types';
import { formatRelativeTime, formatSessionRange } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCampusData, useCampusService, useNow } from '@/store/hooks';
import { OverrideCheckbox } from '../sessions/ScheduleFields';

const TABS: { key: RescheduleStatus; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'declined', label: 'Declined' },
];

export function RequestsPage() {
  const data = useCampusData();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: RescheduleStatus = tabParam === 'approved' || tabParam === 'declined' ? tabParam : 'pending';
  const [approving, setApproving] = useState<RescheduleRequest | null>(null);
  const [declining, setDeclining] = useState<RescheduleRequest | null>(null);

  const all = Object.values(data.rescheduleRequests);
  const counts = Object.fromEntries(
    TABS.map((t) => [t.key, all.filter((r) => r.status === t.key).length]),
  ) as Record<RescheduleStatus, number>;
  const list = all
    .filter((r) => r.status === tab)
    .sort((a, b) =>
      tab === 'pending'
        ? a.createdAtUtc.localeCompare(b.createdAtUtc)
        : (b.resolvedAtUtc ?? '').localeCompare(a.resolvedAtUtc ?? ''),
    );

  const selectTab = (key: RescheduleStatus) =>
    setParams(key === 'pending' ? {} : { tab: key }, { replace: true });
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.findIndex((t) => t.key === tab);
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = TABS[(i + delta + TABS.length) % TABS.length]!;
    selectTab(next.key);
    document.getElementById(`req-tab-${next.key}`)?.focus();
  };

  return (
    <>
      <PageHeader
        title="Reschedule requests"
        description="Approving moves the original class (same class record) after re-checking the latest schedule."
      />
      <div role="tablist" aria-label="Request status" className="mb-4 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            id={`req-tab-${t.key}`}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            aria-controls="req-panel"
            tabIndex={tab === t.key ? 0 : -1}
            onClick={() => selectTab(t.key)}
            onKeyDown={onTabKey}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring',
              tab === t.key
                ? 'border-forest text-forest'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}{' '}
            <span
              className={cn(
                'rounded-full px-1.5 text-xs tabular-nums',
                t.key === 'pending' && counts.pending > 0 ? 'bg-warning-soft text-warning' : 'bg-muted',
              )}
            >
              {counts[t.key]}
            </span>
          </button>
        ))}
      </div>

      <div id="req-panel" role="tabpanel" aria-labelledby={`req-tab-${tab}`}>
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={Repeat}
              title={`No ${tab} requests`}
              description={
                tab === 'pending'
                  ? 'Students request new times from their portal. Requests appear here for a decision.'
                  : undefined
              }
            />
          </Card>
        ) : (
          <ul className="flex flex-col gap-4">
            {list.map((r) => {
              const session = data.sessions[r.sessionId];
              const student = data.students[r.requestedByStudentId];
              const teacher = session ? data.teachers[session.teacherId] : undefined;
              const course = session ? data.courses[session.courseId] : undefined;
              const check = r.status === 'pending' ? checkRescheduleProposal(data, r, now) : null;
              return (
                <li key={r.id}>
                  <Card className="flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {student ? (
                            <Link
                              className="text-forest underline decoration-forest/40 underline-offset-4 hover:decoration-forest"
                              to={`/admin/students/${student.id}`}
                            >
                              {fullName(student)}
                            </Link>
                          ) : (
                            'Unknown student'
                          )}{' '}
                          · {course?.name ?? 'Class'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          with {teacher ? fullName(teacher) : 'unknown teacher'} · requested{' '}
                          {formatRelativeTime(r.createdAtUtc, now)}
                        </p>
                      </div>
                      <RequestStatusBadge status={r.status} />
                    </div>
                    <div className="grid grid-cols-1 items-center gap-2 rounded-md bg-muted/50 p-3 text-sm sm:grid-cols-[1fr_auto_1fr]">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Original</p>
                        <p className={cn(r.status === 'approved' && 'line-through opacity-70')}>
                          {formatSessionRange(r.originalStartsAtUtc, r.originalEndsAtUtc)}
                        </p>
                      </div>
                      <ArrowRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
                      <div>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Proposed</p>
                        <p
                          className={cn('font-medium', r.status === 'declined' && 'line-through opacity-70')}
                        >
                          {formatSessionRange(r.proposedStartsAtUtc, r.proposedEndsAtUtc)}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm">
                      <span className="text-muted-foreground">Reason: </span>
                      {r.reason}
                    </p>
                    {check && (
                      <p
                        className={cn(
                          'flex items-start gap-2 text-sm',
                          check.ok && check.value.warnings.length === 0 && 'text-success',
                          check.ok && check.value.warnings.length > 0 && 'text-warning',
                          !check.ok && 'text-danger',
                        )}
                      >
                        {check.ok ? (
                          check.value.warnings.length === 0 ? (
                            <>
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> Proposed time is
                              free for teacher and student.
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> Free, but
                              outside the teacher’s working hours (override needed).
                            </>
                          )
                        ) : (
                          <>
                            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {check.error.message}{' '}
                            {(check.error.details ?? []).join(' ')}
                          </>
                        )}
                      </p>
                    )}
                    {r.status !== 'pending' && (
                      <p className="text-sm text-muted-foreground">
                        {r.status === 'approved' ? 'Approved' : 'Declined'}{' '}
                        {r.resolvedAtUtc ? formatRelativeTime(r.resolvedAtUtc, now) : ''}
                        {r.decisionNote ? ` · “${r.decisionNote}”` : ''}
                      </p>
                    )}
                    {r.status === 'pending' && (
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                          variant="secondary"
                          onClick={() => setDeclining(r)}
                          aria-label={`Decline ${student ? fullName(student) : 'the student'}’s request`}
                        >
                          Decline
                        </Button>
                        <Button
                          onClick={() => setApproving(r)}
                          aria-label={`Approve ${student ? fullName(student) : 'the student'}’s request`}
                        >
                          Approve
                        </Button>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Dialog open={!!approving} onOpenChange={(o) => !o && setApproving(null)}>
        <DialogContent>
          {approving && <ApproveForm request={approving} onDone={() => setApproving(null)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={!!declining} onOpenChange={(o) => !o && setDeclining(null)}>
        <DialogContent>
          {declining && <DeclineForm request={declining} onDone={() => setDeclining(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ApproveForm({ request, onDone }: { request: RescheduleRequest; onDone: () => void }) {
  const data = useCampusData();
  const service = useCampusService();
  const now = useNow();
  const [note, setNote] = useState('');
  const [override, setOverride] = useState(false);
  const { run, pending, error } = useCommand();
  const check = checkRescheduleProposal(data, request, now);
  const needsOverride = check.ok && check.value.warnings.length > 0;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          () => service.approveRequest({ requestId: request.id, note, allowOutsideAvailability: override }),
          { onSuccess: onDone },
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>Approve reschedule?</DialogTitle>
        <DialogDescription>
          The class moves to {formatSessionRange(request.proposedStartsAtUtc, request.proposedEndsAtUtc)}. The
          student and teacher get in-app notifications.
        </DialogDescription>
      </DialogHeader>
      {!check.ok && <DomainErrorAlert error={check.error} />}
      {needsOverride && <OverrideCheckbox id="approve-override" checked={override} onChange={setOverride} />}
      <Field label="Note to the student (optional)" htmlFor="approve-note">
        <Textarea id="approve-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !check.ok || (needsOverride && !override)}>
          {pending ? 'Approving…' : 'Approve request'}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DeclineForm({ request, onDone }: { request: RescheduleRequest; onDone: () => void }) {
  const service = useCampusService();
  const [reason, setReason] = useState('');
  const { run, pending, error } = useCommand();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => service.declineRequest(request.id, reason), { onSuccess: onDone });
      }}
    >
      <DialogHeader>
        <DialogTitle>Decline reschedule?</DialogTitle>
        <DialogDescription>
          The class stays at {formatSessionRange(request.originalStartsAtUtc, request.originalEndsAtUtc)}. The
          student sees your reason in their notifications.
        </DialogDescription>
      </DialogHeader>
      <Field label="Reason" htmlFor="decline-reason" required>
        <Textarea
          id="decline-reason"
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <DomainErrorAlert error={error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={pending || reason.trim().length < 3}>
          {pending ? 'Declining…' : 'Decline request'}
        </Button>
      </DialogFooter>
    </form>
  );
}
