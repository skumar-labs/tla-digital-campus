import { ClipboardCheck, ClipboardPlus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { HomeworkStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, NativeSelect } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { fullName } from '@/domain/names';
import { isHomeworkOverdue } from '@/domain/teaching';
import { torontoDateOf } from '@/domain/time';
import type { Homework } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { AssignHomeworkDialog, HomeworkDetailDialog } from './HomeworkDialogs';

const STATUS_FILTERS = {
  submitted: 'To review',
  assigned: 'Assigned',
  overdue: 'Overdue',
  reviewed: 'Reviewed',
} as const;

/** Status order: work waiting on the teacher first. */
const ORDER: Record<Homework['status'], number> = { submitted: 0, assigned: 1, reviewed: 2 };

/** The selected teacher's homework only: review submissions, assign new work. */
export function TeacherHomeworkPage() {
  const data = useCampusData();
  const now = useNow();
  const teacherId = usePersona((s) => s.teacherId);
  const today = torontoDateOf(now);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const rawStatus = params.get('status') ?? '';
  const status = rawStatus in STATUS_FILTERS ? rawStatus : '';
  const studentId = params.get('student') ?? '';
  const openId = params.get('homework');
  const assignSession = params.get('assign');
  const assignOpen = assignSession !== null;

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const mine = Object.values(data.homework).filter((h) => h.teacherId === teacherId);
  const needle = q.trim().toLowerCase();
  const rows = mine
    .filter((h) => {
      const student = data.students[h.studentId];
      const matchesStatus =
        !status || (status === 'overdue' ? isHomeworkOverdue(h, today) : h.status === status);
      return (
        matchesStatus &&
        (!studentId || h.studentId === studentId) &&
        (!needle ||
          h.title.toLowerCase().includes(needle) ||
          (student !== undefined && fullName(student).toLowerCase().includes(needle)))
      );
    })
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.dueDate.localeCompare(b.dueDate));
  const students = [...new Set(mine.map((h) => h.studentId))]
    .map((id) => data.students[id])
    .filter((s) => s !== undefined)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  const filtering = !!(q || status || studentId);
  const clear = () => update({ q: null, status: null, student: null });
  const toReview = mine.filter((h) => h.status === 'submitted').length;

  return (
    <>
      <PageHeader
        title="Homework"
        description={`Homework you have set. ${toReview} submission${toReview === 1 ? '' : 's'} waiting for your review.`}
        actions={
          <Button onClick={() => update({ assign: 'new', homework: null })}>
            <ClipboardPlus aria-hidden /> Assign homework
          </Button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hw-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="hw-search"
                type="search"
                placeholder="Title or student"
                className="pl-8"
                value={q}
                onChange={(e) => update({ q: e.target.value })}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hw-filter-student">Student</Label>
            <NativeSelect
              id="hw-filter-student"
              value={studentId}
              onChange={(e) => update({ student: e.target.value })}
            >
              <option value="">All my students</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {fullName(s)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hw-filter-status">Status</Label>
            <NativeSelect
              id="hw-filter-status"
              value={status}
              onChange={(e) => update({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {Object.entries(STATUS_FILTERS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p role="status" aria-live="polite">
            Showing {rows.length} of {mine.length} assignments
          </p>
          {filtering && (
            <Button variant="link" size="sm" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title={mine.length === 0 ? 'No homework yet' : 'No homework matches'}
            description={
              mine.length === 0
                ? 'Assign homework after a lesson or from a student’s page.'
                : 'Try a different search or clear the filters.'
            }
            action={
              filtering ? (
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Homework</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((h) => {
                    const student = data.students[h.studentId];
                    return (
                      <TableRow key={h.id}>
                        <TableCell className="font-medium">{h.title}</TableCell>
                        <TableCell>
                          {student ? (
                            <Link
                              to={`/teacher/students/${student.id}`}
                              className="text-forest underline-offset-4 hover:underline"
                            >
                              {fullName(student)}
                            </Link>
                          ) : (
                            'Student'
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatIsoDate(h.dueDate, 'MMM d, yyyy')}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <HomeworkStatusBadge status={h.status} />
                            {isHomeworkOverdue(h, today) && <Badge tone="danger">Overdue</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant={h.status === 'submitted' ? 'default' : 'secondary'}
                            onClick={() => update({ homework: h.id })}
                            aria-label={`${h.status === 'submitted' ? 'Review' : 'View'} ${h.title}`}
                          >
                            {h.status === 'submitted' ? 'Review' : 'View'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {rows.map((h) => {
                const student = data.students[h.studentId];
                return (
                  <li key={h.id} className="flex flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{h.title}</p>
                      <HomeworkStatusBadge status={h.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {student ? fullName(student) : 'Student'} · due {formatIsoDate(h.dueDate, 'MMM d')}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      {isHomeworkOverdue(h, today) ? <Badge tone="danger">Overdue</Badge> : <span />}
                      <Button
                        size="sm"
                        variant={h.status === 'submitted' ? 'default' : 'secondary'}
                        onClick={() => update({ homework: h.id })}
                        aria-label={`${h.status === 'submitted' ? 'Review' : 'View'} ${h.title}`}
                      >
                        {h.status === 'submitted' ? 'Review' : 'View'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <HomeworkDetailDialog homeworkId={openId} onOpenChange={(o) => !o && update({ homework: null })} />
      <AssignHomeworkDialog
        open={assignOpen}
        onOpenChange={(o) => !o && update({ assign: null })}
        sessionId={assignSession && assignSession !== 'new' ? assignSession : undefined}
        studentId={
          assignSession && assignSession !== 'new'
            ? data.sessions[assignSession]?.studentId
            : studentId || undefined
        }
      />
    </>
  );
}
