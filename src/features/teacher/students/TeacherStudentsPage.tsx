import { PersonAvatar } from '@/components/common/PersonAvatar';
import { Search, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { StudentStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, NativeSelect } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { fullName } from '@/domain/names';
import { STUDENT_STATUSES } from '@/domain/students';
import { teacherStudentSummaries, type TeacherStudentSummary } from '@/domain/teaching';
import { formatToronto } from '@/domain/time';
import { LANGUAGE_LABELS, type CampusData } from '@/domain/types';
import { useCampusData, useNow, usePersona } from '@/store/hooks';

function courseNames(data: CampusData, row: TeacherStudentSummary): string[] {
  return row.enrolments
    .filter((e) => e.status === 'active' || e.status === 'paused')
    .map((e) => data.courses[e.courseId]?.name)
    .filter((n) => n !== undefined);
}

function NextLesson({ row }: { row: TeacherStudentSummary }) {
  return row.nextSession ? (
    <>{formatToronto(row.nextSession.startsAtUtc, 'EEE MMM d, h:mm a')}</>
  ) : (
    <span className="text-muted-foreground">None scheduled</span>
  );
}

function HomeworkSummary({ row }: { row: TeacherStudentSummary }) {
  const { submitted, assigned, overdue } = row.homework;
  if (!submitted && !assigned) return <span className="text-muted-foreground">Nothing open</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {submitted > 0 && <Badge tone="info">{submitted} to review</Badge>}
      {assigned > 0 && <Badge>{assigned} assigned</Badge>}
      {overdue > 0 && <Badge tone="danger">{overdue} overdue</Badge>}
    </div>
  );
}

/** Students the selected teacher teaches (any enrolment with them), never the whole academy. */
export function TeacherStudentsPage() {
  const data = useCampusData();
  const now = useNow();
  const teacherId = usePersona((s) => s.teacherId);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const language = params.get('language') ?? '';
  const course = params.get('course') ?? '';

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const all = teacherStudentSummaries(data, teacherId, now);
  const needle = q.trim().toLowerCase();
  const rows = all.filter((r) => {
    const courses = r.enrolments.map((e) => data.courses[e.courseId]).filter((c) => c !== undefined);
    return (
      (!needle ||
        fullName(r.student).toLowerCase().includes(needle) ||
        r.student.email.toLowerCase().includes(needle)) &&
      (!status || r.student.status === status) &&
      (!language || courses.some((c) => c.language === language)) &&
      (!course || courses.some((c) => c.id === course))
    );
  });
  const myCourses = [
    ...new Map(
      all
        .flatMap((r) => r.enrolments.map((e) => data.courses[e.courseId]))
        .filter((c) => c !== undefined)
        .map((c) => [c.id, c]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const myLanguages = [...new Set(myCourses.map((c) => c.language))];
  const filtering = !!(q || status || language || course);
  const clear = () => setParams(new URLSearchParams(), { replace: true });

  return (
    <>
      <PageHeader
        title="My students"
        description="Students enrolled with you. Open a student to see their lessons, homework and progress."
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ts-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="ts-search"
                type="search"
                placeholder="Name or e-mail"
                className="pl-8"
                value={q}
                onChange={(e) => set('q', e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ts-course">Course</Label>
            <NativeSelect id="ts-course" value={course} onChange={(e) => set('course', e.target.value)}>
              <option value="">All my courses</option>
              {myCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ts-language">Language</Label>
            <NativeSelect id="ts-language" value={language} onChange={(e) => set('language', e.target.value)}>
              <option value="">All languages</option>
              {myLanguages.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_LABELS[l]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ts-status">Student status</Label>
            <NativeSelect id="ts-status" value={status} onChange={(e) => set('status', e.target.value)}>
              <option value="">All statuses</option>
              {STUDENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0]!.toUpperCase() + s.slice(1)}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p role="status" aria-live="polite">
            Showing {rows.length} of {all.length} students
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
            icon={Users}
            title={all.length === 0 ? 'No students yet' : 'No students match'}
            description={
              all.length === 0
                ? 'Students appear here once the academy enrols them with you.'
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
                    <TableHead>Student</TableHead>
                    <TableHead>Courses with you</TableHead>
                    <TableHead>Next lesson</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead>Homework</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.student.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <PersonAvatar personId={r.student.id} className="size-9" />
                          <div className="min-w-0">
                            <Link
                              to={`/teacher/students/${r.student.id}`}
                              className="font-medium text-forest underline-offset-4 hover:underline"
                            >
                              {fullName(r.student)}
                            </Link>
                            <div className="mt-0.5">
                              <StudentStatusBadge status={r.student.status} />
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {courseNames(data, r).join(', ') || (
                          <span className="text-muted-foreground">No current course</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <NextLesson row={r} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {r.attendance.present} present · {r.attendance.absent} absent
                      </TableCell>
                      <TableCell>
                        <HomeworkSummary row={r} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {rows.map((r) => (
                <li
                  key={r.student.id}
                  className="relative flex flex-col gap-1 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring"
                >
                  <div className="flex items-center gap-3">
                    <PersonAvatar personId={r.student.id} className="size-9" />
                    <Link
                      to={`/teacher/students/${r.student.id}`}
                      className="min-w-0 flex-1 font-medium text-forest after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {fullName(r.student)}
                    </Link>
                    <StudentStatusBadge status={r.student.status} />
                  </div>
                  <div className="text-sm">{courseNames(data, r).join(', ') || 'No current course'}</div>
                  <div className="text-sm text-muted-foreground">
                    Next: <NextLesson row={r} />
                  </div>
                  <HomeworkSummary row={r} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}
