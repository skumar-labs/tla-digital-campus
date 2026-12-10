import { PersonAvatar } from '@/components/common/PersonAvatar';
import { Plus, Search, Users } from 'lucide-react';
import { useMemo } from 'react';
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
import { LANGUAGE_LABELS, LANGUAGES, type CampusData, type Student } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { torontoDateOf } from '@/domain/time';
import { useCampusData } from '@/store/hooks';

type Sort = 'name' | 'name-desc' | 'newest';

interface Row {
  student: Student;
  courses: string[];
  languages: string[];
  courseIds: string[];
}

function rowsFor(data: CampusData): Row[] {
  return Object.values(data.students).map((student) => {
    const current = Object.values(data.enrolments).filter(
      (e) => e.studentId === student.id && (e.status === 'active' || e.status === 'paused'),
    );
    const courses = current.map((e) => data.courses[e.courseId]).filter((c) => c !== undefined);
    return {
      student,
      courses: courses.map((c) => c.name),
      courseIds: courses.map((c) => c.id),
      languages: [...new Set(courses.map((c) => c.language))],
    };
  });
}

export function StudentsPage() {
  const data = useCampusData();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const language = params.get('language') ?? '';
  const course = params.get('course') ?? '';
  const sort = (params.get('sort') as Sort | null) ?? 'name';

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const all = useMemo(() => rowsFor(data), [data]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = all.filter(
      (r) =>
        (!needle ||
          fullName(r.student).toLowerCase().includes(needle) ||
          r.student.email.toLowerCase().includes(needle)) &&
        (!status || r.student.status === status) &&
        (!language || r.languages.includes(language)) &&
        (!course || r.courseIds.includes(course)),
    );
    return filtered.sort((a, b) => {
      if (sort === 'newest') return b.student.createdAtUtc.localeCompare(a.student.createdAtUtc);
      const cmp =
        a.student.lastName.localeCompare(b.student.lastName) ||
        a.student.firstName.localeCompare(b.student.firstName);
      return sort === 'name-desc' ? -cmp : cmp;
    });
  }, [all, q, status, language, course, sort]);
  const filtering = !!(q || status || language || course);
  const courses = Object.values(data.courses).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        title="Students"
        description="Every fictional student, their current courses and status."
        actions={
          <Button asChild>
            <Link to="/admin/students/new">
              <Plus aria-hidden />
              Register student
            </Link>
          </Button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="student-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="student-search"
                type="search"
                placeholder="Name or e-mail"
                className="pl-8"
                value={q}
                onChange={(e) => set('q', e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="student-language">Language</Label>
            <NativeSelect
              id="student-language"
              value={language}
              onChange={(e) => set('language', e.target.value)}
            >
              <option value="">All languages</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_LABELS[l]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="student-course">Course</Label>
            <NativeSelect id="student-course" value={course} onChange={(e) => set('course', e.target.value)}>
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="student-status">Status</Label>
            <NativeSelect id="student-status" value={status} onChange={(e) => set('status', e.target.value)}>
              <option value="">All statuses</option>
              {STUDENT_STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s[0]!.toUpperCase() + s.slice(1)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="student-sort">Sort by</Label>
            <NativeSelect
              id="student-sort"
              value={sort}
              onChange={(e) => set('sort', e.target.value === 'name' ? '' : e.target.value)}
            >
              <option value="name">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="newest">Newest first</option>
            </NativeSelect>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p role="status" aria-live="polite">
            Showing {rows.length} of {all.length} students
          </p>
          {filtering && (
            <Button
              variant="link"
              size="sm"
              onClick={() => setParams(new URLSearchParams(), { replace: true })}
            >
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students match"
            description="Try a different search or clear the filters."
            action={
              filtering ? (
                <Button
                  variant="secondary"
                  onClick={() => setParams(new URLSearchParams(), { replace: true })}
                >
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
                    <TableHead>Current courses</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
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
                              to={`/admin/students/${r.student.id}`}
                              className="font-medium text-forest underline-offset-4 hover:underline"
                            >
                              {fullName(r.student)}
                            </Link>
                            <div className="text-xs text-muted-foreground">{r.student.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {r.courses.length ? (
                          <div className="flex flex-wrap gap-1">
                            {r.courses.map((c) => (
                              <Badge key={c}>{c}</Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">None</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StudentStatusBadge status={r.student.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatIsoDate(torontoDateOf(r.student.createdAtUtc), 'MMM d, yyyy')}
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
                  className="relative flex items-start justify-between gap-3 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring"
                >
                  <PersonAvatar personId={r.student.id} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/students/${r.student.id}`}
                      className="font-medium text-forest after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {fullName(r.student)}
                    </Link>
                    <div className="truncate text-xs text-muted-foreground">{r.student.email}</div>
                    <div className="mt-1 text-sm">{r.courses.join(', ') || 'No current course'}</div>
                  </div>
                  <StudentStatusBadge status={r.student.status} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}
