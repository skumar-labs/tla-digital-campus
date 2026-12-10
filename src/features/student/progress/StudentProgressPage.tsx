import { LineChart as LineChartIcon } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { SessionList } from '@/components/common/SessionList';
import { EmptyState, LoadingState } from '@/components/common/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, NativeSelect } from '@/components/ui/input';
import { studentLearningSummary } from '@/domain/learning';
import { fullName } from '@/domain/names';
import { progressHistory, RATING_LABELS, SKILL_LABELS } from '@/domain/teaching';
import { SKILLS } from '@/domain/types';
import { formatIsoDate } from '@/lib/format';
import { ProgressHistory } from '@/features/teacher/progress/ProgressComponents';
import { useCampusData, useNow, usePersona } from '@/store/hooks';
import { STUDENT_RUBRIC_NOTE } from '../copy';

// The charting library is large; load it only when there is a trend to draw.
const SkillTrendCharts = lazy(() =>
  import('./SkillTrendCharts').then((m) => ({ default: m.SkillTrendCharts })),
);

/** The student's own teacher assessments, courses, goals and attendance. Nothing is estimated. */
export function StudentProgressPage() {
  const data = useCampusData();
  const now = useNow();
  const navigate = useNavigate();
  const studentId = usePersona((s) => s.studentId);
  const [params, setParams] = useSearchParams();
  const student = data.students[studentId];
  if (!student) return null;

  const enrolments = Object.values(data.enrolments)
    .filter((e) => e.studentId === studentId && e.status !== 'cancelled')
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const all = progressHistory(data, studentId);
  const assessed = enrolments.filter((e) => all.some((p) => p.enrolmentId === e.id));
  const requested = params.get('course');
  // Trends only compare entries from the same course and teacher.
  const enrolmentId = assessed.find((e) => e.id === requested)?.id ?? assessed[0]?.id ?? null;
  const entries = all.filter((p) => p.enrolmentId === enrolmentId);
  const latest = entries.at(-1);
  const summary = studentLearningSummary(data, studentId, now);
  const completed = Object.values(data.sessions)
    .filter((s) => s.studentId === studentId && s.status === 'completed')
    .sort((a, b) => b.startsAtUtc.localeCompare(a.startsAtUtc));
  const courseName = (id: string | null) => {
    const e = id ? data.enrolments[id] : undefined;
    return e ? (data.courses[e.courseId]?.name ?? 'Course') : 'Course';
  };

  return (
    <>
      <PageHeader title="My progress" description={STUDENT_RUBRIC_NOTE} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Courses and goals</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Your learning goal</p>
              <p className="mt-0.5">{student.goals || 'No goal recorded yet. Share one with the academy.'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Current courses</p>
              {enrolments.length === 0 ? (
                <p className="mt-0.5">No courses yet.</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1">
                  {enrolments.map((e) => {
                    const teacher = data.teachers[e.teacherId];
                    return (
                      <li key={e.id}>
                        <span className="font-medium">{data.courses[e.courseId]?.name ?? 'Course'}</span>
                        <span className="text-muted-foreground">
                          {teacher ? ` · ${fullName(teacher)}` : ''} · {e.status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div>
              <p className="text-muted-foreground">Attendance</p>
              <p className="mt-0.5">
                {summary.completedLessons} lessons completed · {summary.present} attended
                {summary.absent > 0 ? ` · ${summary.absent} missed` : ''}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Latest assessment</CardTitle>
            {latest && (
              <CardDescription>
                {formatIsoDate(latest.date)} · {courseName(latest.enrolmentId)}
                {data.teachers[latest.teacherId] ? ` · ${fullName(data.teachers[latest.teacherId]!)}` : ''}
              </CardDescription>
            )}
          </CardHeader>
          {latest ? (
            <CardContent className="flex flex-col gap-4">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SKILLS.map((skill) => {
                  const value = latest.ratings[skill];
                  return (
                    <div key={skill} className="grid grid-cols-[1fr_auto] items-baseline text-sm">
                      <dt className="font-medium">{SKILL_LABELS[skill]}</dt>
                      <dd className="tabular-nums text-muted-foreground">
                        {RATING_LABELS[value] ?? `${value}`}
                      </dd>
                      <dd className="col-span-2 mt-1">
                        <div
                          className="flex gap-1"
                          role="img"
                          aria-label={`${SKILL_LABELS[skill]}: ${value} out of 5`}
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span
                              key={n}
                              className={`h-2 flex-1 rounded-full ${n <= value ? 'bg-forest' : 'bg-muted'}`}
                            />
                          ))}
                        </div>
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <div className="text-sm">
                <p className="font-medium">Teacher’s observation</p>
                <p className="mt-0.5">{latest.note}</p>
              </div>
              {latest.nextGoal && (
                <div className="rounded-md border border-gold/50 bg-gold-soft p-3 text-sm">
                  <p className="font-medium">Next goal</p>
                  <p className="mt-0.5">{latest.nextGoal}</p>
                </div>
              )}
            </CardContent>
          ) : (
            <EmptyState
              icon={LineChartIcon}
              title="No assessments yet"
              description="Your teacher records a progress check after some lessons. It will appear here."
            />
          )}
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <CardTitle>Skills over time</CardTitle>
                <CardDescription>
                  Each point is one recorded assessment. Nothing is estimated between them.
                </CardDescription>
              </div>
              {assessed.length > 1 && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="progress-course">Course</Label>
                  <NativeSelect
                    id="progress-course"
                    value={enrolmentId ?? ''}
                    onChange={(e) => setParams({ course: e.target.value }, { replace: true })}
                  >
                    {assessed.map((e) => (
                      <option key={e.id} value={e.id}>
                        {courseName(e.id)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {entries.length < 2 ? (
              <p className="text-sm text-muted-foreground">
                {entries.length === 0
                  ? 'Trends appear once your teacher has recorded at least two assessments.'
                  : 'One assessment so far. A trend appears after the next one.'}
              </p>
            ) : (
              <>
                <Suspense fallback={<LoadingState rows={2} label="Loading skill charts" />}>
                  <SkillTrendCharts entries={entries} />
                </Suspense>
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium text-forest">
                    Show the data as a table
                  </summary>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[28rem] text-left tabular-nums">
                      <caption className="sr-only">Skill ratings by assessment date, 1 to 5</caption>
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th scope="col" className="py-1.5 pr-3 font-medium">
                            Date
                          </th>
                          {SKILLS.map((s) => (
                            <th key={s} scope="col" className="py-1.5 pr-3 font-medium">
                              {SKILL_LABELS[s]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {entries.map((p) => (
                          <tr key={p.id} className="border-b border-border last:border-0">
                            <th scope="row" className="py-1.5 pr-3 font-normal">
                              {formatIsoDate(p.date, 'MMM d, yyyy')}
                            </th>
                            {SKILLS.map((s) => (
                              <td key={s} className="py-1.5 pr-3">
                                {p.ratings[s]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Assessment history</CardTitle>
            <CardDescription>Newest first, with the change since the previous check.</CardDescription>
          </CardHeader>
          <ProgressHistory
            entries={entries}
            emptyDescription="Your teacher’s progress checks will be listed here."
          />
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Completed lessons</CardTitle>
          </CardHeader>
          <SessionList
            sessions={completed.slice(0, 8)}
            data={data}
            now={now}
            show="teacher"
            onSelect={(s) => void navigate(`/student/classes/${s.id}`)}
            emptyTitle="No completed lessons yet"
          />
        </Card>
      </div>
    </>
  );
}
