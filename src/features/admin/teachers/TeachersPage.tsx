import { PersonAvatar } from '@/components/common/PersonAvatar';
import { Plus, Search, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { TeacherStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Label, NativeSelect } from '@/components/ui/input';
import { fullName } from '@/domain/names';
import { futureScheduledSessionsForTeacher } from '@/domain/teachers';
import { LANGUAGE_LABELS, LANGUAGES } from '@/domain/types';
import { useCampusData, useNow } from '@/store/hooks';
import { TeacherForm } from './TeacherForm';

export function TeachersPage() {
  const data = useCampusData();
  const now = useNow();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [language, setLanguage] = useState('');
  const [status, setStatus] = useState('');
  const [adding, setAdding] = useState(false);

  const all = useMemo(
    () =>
      Object.values(data.teachers)
        .map((t) => ({
          teacher: t,
          students: new Set(
            Object.values(data.enrolments)
              .filter((e) => e.teacherId === t.id && e.status === 'active')
              .map((e) => e.studentId),
          ).size,
          upcoming: futureScheduledSessionsForTeacher(data, t.id, now).length,
        }))
        .sort((a, b) => a.teacher.lastName.localeCompare(b.teacher.lastName)),
    [data, now],
  );
  const rows = all.filter(
    (r) =>
      (!q ||
        fullName(r.teacher).toLowerCase().includes(q.trim().toLowerCase()) ||
        r.teacher.email.toLowerCase().includes(q.trim().toLowerCase())) &&
      (!language || r.teacher.languages.includes(language as (typeof LANGUAGES)[number])) &&
      (!status || r.teacher.status === status),
  );

  return (
    <>
      <PageHeader
        title="Teachers"
        description="Fictional teaching staff, their languages, students and weekly availability."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden />
            Add teacher
          </Button>
        }
      />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="teacher-search">Search</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="teacher-search"
                type="search"
                className="pl-8"
                placeholder="Name or e-mail"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="teacher-language">Language</Label>
            <NativeSelect
              id="teacher-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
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
            <Label htmlFor="teacher-status-filter">Status</Label>
            <NativeSelect
              id="teacher-status-filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </NativeSelect>
          </div>
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-sm text-muted-foreground">
          Showing {rows.length} of {all.length} teachers
        </p>
      </Card>

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={UserRound}
            title="No teachers match"
            description="Try a different search or filter."
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ teacher, students, upcoming }) => (
            <li key={teacher.id}>
              <Card className="relative flex h-full flex-col gap-3 p-5 transition-[border-color,box-shadow] hover:border-forest/30 hover:shadow-raised has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                <div className="flex items-center gap-3">
                  <PersonAvatar personId={teacher.id} className="size-12" />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/teachers/${teacher.id}`}
                      className="font-semibold text-forest after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {fullName(teacher)}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">{teacher.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {teacher.languages.map((l) => (
                    <Badge key={l} tone="forest">
                      {LANGUAGE_LABELS[l]}
                    </Badge>
                  ))}
                  <span className="ml-auto">
                    <TeacherStatusBadge status={teacher.status} />
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground">{teacher.bio}</p>
                <p className="mt-auto text-sm">
                  <span className="font-medium tabular-nums">{students}</span> active students ·{' '}
                  <span className="font-medium tabular-nums">{upcoming}</span> upcoming classes
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Add teacher</DialogTitle>
            <DialogDescription>The teacher appears in the persona switcher straight away.</DialogDescription>
          </DialogHeader>
          {adding && (
            <TeacherForm
              onCancel={() => setAdding(false)}
              onSaved={(t) => {
                setAdding(false);
                void navigate(`/admin/teachers/${t.id}`);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
