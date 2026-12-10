import { Archive, ArchiveRestore, BookOpen, Pencil, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { CourseStatusBadge } from '@/components/common/StatusBadges';
import { useCommand } from '@/components/common/useCommand';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label, NativeSelect } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { COURSE_CATEGORY_LABELS, COURSE_FORMAT_LABELS, activeEnrolmentCount } from '@/domain/courses';
import { LANGUAGE_LABELS, LANGUAGES, type Course } from '@/domain/types';
import { useCampusData, useCampusService } from '@/store/hooks';
import { CourseForm } from './CourseForm';

export function CoursesPage() {
  const data = useCampusData();
  const service = useCampusService();
  const [language, setLanguage] = useState('');
  const [status, setStatus] = useState('active');
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const [archiving, setArchiving] = useState<Course | null>(null);
  const { run, pending } = useCommand();

  const all = useMemo(
    () =>
      Object.values(data.courses)
        .map((c) => ({ course: c, active: activeEnrolmentCount(data, c.id) }))
        .sort(
          (a, b) =>
            a.course.language.localeCompare(b.course.language) || a.course.name.localeCompare(b.course.name),
        ),
    [data],
  );
  const rows = all.filter(
    (r) => (!language || r.course.language === language) && (!status || r.course.status === status),
  );

  const actions = (course: Course) => (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="sm" aria-label={`Edit ${course.name}`} onClick={() => setEditing(course)}>
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${course.status === 'active' ? 'Archive' : 'Restore'} ${course.name}`}
        onClick={() => setArchiving(course)}
      >
        {course.status === 'active' ? <Archive aria-hidden /> : <ArchiveRestore aria-hidden />}
        {course.status === 'active' ? 'Archive' : 'Restore'}
      </Button>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Courses"
        description="The catalogue students can enrol in. Course names follow the academy’s public categories."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden />
            Add course
          </Button>
        }
      />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_2fr] sm:items-end">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="course-filter-language">Language</Label>
            <NativeSelect
              id="course-filter-language"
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
            <Label htmlFor="course-filter-status">Status</Label>
            <NativeSelect
              id="course-filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </NativeSelect>
          </div>
          <p className="text-xs text-muted-foreground">
            Pricing: the product specification defines no course price list, so each enrolment carries its own
            agreed fee (CAD).
          </p>
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-sm text-muted-foreground">
          Showing {rows.length} of {all.length} courses
        </p>
      </Card>

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses match"
            description="Change the language or status filter."
          />
        ) : (
          <>
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead className="text-right">Length</TableHead>
                    <TableHead className="text-right">Active enrolments</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ course, active }) => (
                    <TableRow key={course.id}>
                      <TableCell className="max-w-xs">
                        <p className="font-medium">{course.name}</p>
                        <p className="line-clamp-1 text-xs text-muted-foreground">{course.description}</p>
                      </TableCell>
                      <TableCell>{LANGUAGE_LABELS[course.language]}</TableCell>
                      <TableCell>
                        {COURSE_CATEGORY_LABELS[course.category]}
                        {course.level ? ` · ${course.level}` : ''}
                      </TableCell>
                      <TableCell>
                        {COURSE_FORMAT_LABELS[course.format].replace(' (online or in person)', '')}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{course.durationMinutes} min</TableCell>
                      <TableCell className="text-right tabular-nums">{active}</TableCell>
                      <TableCell>
                        <CourseStatusBadge status={course.status} />
                      </TableCell>
                      <TableCell>{actions(course)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y divide-border lg:hidden">
              {rows.map(({ course, active }) => (
                <li key={course.id} className="flex flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{course.name}</p>
                    <CourseStatusBadge status={course.status} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge tone="forest">{LANGUAGE_LABELS[course.language]}</Badge>
                    <Badge>
                      {COURSE_CATEGORY_LABELS[course.category]}
                      {course.level ? ` · ${course.level}` : ''}
                    </Badge>
                    <Badge>{COURSE_FORMAT_LABELS[course.format].replace(' (online or in person)', '')}</Badge>
                    <Badge>{course.durationMinutes} min</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{active} active enrolments</p>
                  {actions(course)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add course' : 'Edit course'}</DialogTitle>
            <DialogDescription>
              Existing classes are never changed silently; risky edits are refused with an explanation.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <CourseForm
              course={editing === 'new' ? undefined : editing}
              onCancel={() => setEditing(null)}
              onSaved={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!archiving} onOpenChange={(o) => !o && setArchiving(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {archiving?.status === 'active' ? `Archive ${archiving.name}?` : `Restore ${archiving?.name}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {archiving?.status === 'active'
              ? 'The course will no longer be offered for new enrolments. Existing enrolments, classes and invoices are kept unchanged.'
              : 'The course becomes available for new enrolments again.'}
          </AlertDialogDescription>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogCancel>Keep as is</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                if (!archiving) return;
                void run(() => service.setCourseArchived(archiving.id, archiving.status === 'active'), {
                  onSuccess: () => setArchiving(null),
                });
              }}
            >
              {archiving?.status === 'active' ? 'Archive course' : 'Restore course'}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
