import { PersonAvatar } from '@/components/common/PersonAvatar';
import { ArrowLeft, ClipboardPlus, LineChart } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { HomeworkStatusBadge, StudentStatusBadge } from '@/components/common/StatusBadges';
import { EmptyState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { canViewStudent } from '@/domain/access';
import { fullName } from '@/domain/names';
import { isHomeworkOverdue, progressHistory } from '@/domain/teaching';
import { torontoDateOf } from '@/domain/time';
import { LANGUAGE_LABELS } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { RUBRIC_NOTE } from '../copy';
import { AssignHomeworkDialog, HomeworkDetailDialog } from '../homework/HomeworkDialogs';
import { ProgressHistory } from '../progress/ProgressComponents';
import { RecordProgressDialog } from '../progress/RecordProgressDialog';
import { TeacherSessionDialog } from '../sessions/TeacherSessionDialog';

/** One student's workspace for the selected teacher: only that teacher's lessons, homework and progress. */
export function TeacherStudentPage() {
  const { studentId = '' } = useParams();
  const data = useCampusData();
  const now = useNow();
  const teacherId = usePersona((s) => s.teacherId);
  const [assignOpen, setAssignOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [homeworkId, setHomeworkId] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);

  const student = data.students[studentId];
  if (!student || !canViewStudent(data, { role: 'teacher', id: teacherId }, studentId)) {
    return (
      <Card>
        <EmptyState
          title="Student not available"
          description="This student is not enrolled with the selected teacher."
          action={
            <Button asChild variant="secondary">
              <Link to="/teacher/students">Back to my students</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const today = torontoDateOf(now);
  const enrolments = Object.values(data.enrolments).filter(
    (e) => e.studentId === studentId && e.teacherId === teacherId,
  );
  const sessions = Object.values(data.sessions).filter(
    (s) => s.studentId === studentId && s.teacherId === teacherId,
  );
  const upcoming = sessions
    .filter((s) => s.status === 'scheduled')
    .sort((a, b) => a.startsAtUtc.localeCompare(b.startsAtUtc));
  const history = sessions
    .filter((s) => s.status !== 'scheduled')
    .sort((a, b) => b.startsAtUtc.localeCompare(a.startsAtUtc));
  const completed = sessions.filter((s) => s.status === 'completed');
  const present = completed.filter((s) => s.attendance === 'present').length;
  const absent = completed.filter((s) => s.attendance === 'absent').length;
  const homework = Object.values(data.homework)
    .filter((h) => h.studentId === studentId && h.teacherId === teacherId)
    .sort((a, b) => b.assignedAtUtc.localeCompare(a.assignedAtUtc));
  const progress = progressHistory(data, studentId, teacherId);
  const canRecord = enrolments.some((e) => e.status !== 'cancelled');
  const canAssign = sessions.some((s) => s.status !== 'cancelled');

  return (
    <>
      <Link
        to="/teacher/students"
        className="mb-3 inline-flex items-center gap-1 text-sm text-forest underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> My students
      </Link>
      <PageHeader
        leading={<PersonAvatar personId={student.id} className="size-12 sm:size-14" />}
        title={fullName(student)}
        description={student.email}
        actions={
          <>
            <Button variant="secondary" onClick={() => setProgressOpen(true)} disabled={!canRecord}>
              <LineChart aria-hidden /> Record progress
            </Button>
            <Button onClick={() => setAssignOpen(true)} disabled={!canAssign}>
              <ClipboardPlus aria-hidden /> Assign homework
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Overview</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Status</span>
              <StudentStatusBadge status={student.status} />
            </div>
            <div>
              <p className="text-muted-foreground">Courses with you</p>
              <ul className="mt-1 flex flex-col gap-1">
                {enrolments.map((e) => {
                  const c = data.courses[e.courseId];
                  return (
                    <li key={e.id}>
                      {c?.name ?? 'Course'}{' '}
                      <span className="text-muted-foreground">
                        · {c ? `${LANGUAGE_LABELS[c.language]} ${c.level}` : ''} · {e.status}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <p className="text-muted-foreground">Attendance with you</p>
              <p>
                {present} present · {absent} absent
                {present + absent > 0 && ` (${Math.round((present / (present + absent)) * 100)}%)`}
              </p>
            </div>
            {student.goals && (
              <div>
                <p className="text-muted-foreground">Learning goals</p>
                <p className="whitespace-pre-line">{student.goals}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Upcoming lessons</CardTitle>
            <CardDescription>Lessons that are scheduled, including any awaiting completion.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={upcoming}
            data={data}
            now={now}
            show="student"
            onSelect={(s) => setLessonId(s.id)}
            emptyTitle="No lessons scheduled"
          />
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Homework</CardTitle>
            <CardDescription>Assignments you set and their feedback.</CardDescription>
          </CardHeader>
          {homework.length === 0 ? (
            <EmptyState title="No homework yet" description="Assign homework from a lesson." />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {homework.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{h.title}</p>
                    <p className="text-sm text-muted-foreground">
                      Due {formatIsoDate(h.dueDate, 'MMM d')}
                      {h.score !== null && ` · Score ${h.score}/100`}
                    </p>
                    {h.teacherFeedback && (
                      <p className="mt-1 line-clamp-2 text-sm">Feedback: {h.teacherFeedback}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isHomeworkOverdue(h, today) && <Badge tone="danger">Overdue</Badge>}
                    <HomeworkStatusBadge status={h.status} />
                    <Button
                      size="sm"
                      variant={h.status === 'submitted' ? 'default' : 'secondary'}
                      onClick={() => setHomeworkId(h.id)}
                    >
                      {h.status === 'submitted' ? 'Review' : 'View'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Lesson history</CardTitle>
            <CardDescription>Completed and cancelled lessons with you.</CardDescription>
          </CardHeader>
          <SessionList
            sessions={history}
            data={data}
            now={now}
            show="student"
            onSelect={(s) => setLessonId(s.id)}
            emptyTitle="No past lessons"
          />
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle>Progress</CardTitle>
            <CardDescription>{RUBRIC_NOTE}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProgressHistory entries={progress} />
          </CardContent>
        </Card>
      </div>

      <AssignHomeworkDialog open={assignOpen} onOpenChange={setAssignOpen} studentId={studentId} />
      <RecordProgressDialog open={progressOpen} onOpenChange={setProgressOpen} studentId={studentId} />
      <HomeworkDetailDialog homeworkId={homeworkId} onOpenChange={(o) => !o && setHomeworkId(null)} />
      <TeacherSessionDialog sessionId={lessonId} onOpenChange={(o) => !o && setLessonId(null)} />
    </>
  );
}
