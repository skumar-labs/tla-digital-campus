import { CheckCircle2, Database, Info, TriangleAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ResetDemoDialog } from '@/components/common/ResetDemoDialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { isSeedStale, seedAgeDays } from '@/domain/demo';
import { formatDateTime, formatIsoDate } from '@/lib/format';
import { CAMPUS_SCHEMA_VERSION, CAMPUS_STORAGE_KEY } from '@/store/campusStore';
import { useCampusData, useClock } from '@/store/hooks';

export function SettingsPage() {
  const data = useCampusData();
  const now = useClock().now();
  const { settings } = data;
  const stale = isSeedStale(settings, now);
  const age = seedAgeDays(settings, now);
  const counts: [string, number][] = [
    ['Students', Object.keys(data.students).length],
    ['Teachers', Object.keys(data.teachers).length],
    ['Courses', Object.keys(data.courses).length],
    ['Enrolments', Object.keys(data.enrolments).length],
    ['Classes', Object.keys(data.sessions).length],
    ['Reschedule requests', Object.keys(data.rescheduleRequests).length],
    ['Homework', Object.keys(data.homework).length],
    ['Progress entries', Object.keys(data.progressEntries).length],
    ['Invoices', Object.keys(data.invoices).length],
    ['Payments', Object.keys(data.payments).length],
    ['Notifications', Object.keys(data.notifications).length],
    ['Activity events', Object.keys(data.activity).length],
  ];

  return (
    <>
      <PageHeader
        title="Demo settings"
        description="Manage the fictional data that powers this demonstration."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Demo data</CardTitle>
            <CardDescription>
              Generated around a reference date so classes fall on today and this week.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Reference date</dt>
              <dd>{formatIsoDate(settings.seedReferenceDate)}</dd>
              <dt className="text-muted-foreground">Generated</dt>
              <dd>{formatDateTime(settings.seededAtUtc)}</dd>
              <dt className="text-muted-foreground">Freshness</dt>
              <dd>
                {stale ? (
                  <Badge tone="warning">
                    <TriangleAlert aria-hidden />
                    {age} days old · reset recommended
                  </Badge>
                ) : (
                  <Badge tone="success">
                    <CheckCircle2 aria-hidden />
                    Current{age > 0 ? ` (${age} day${age === 1 ? '' : 's'} old)` : ''}
                  </Badge>
                )}
              </dd>
            </dl>
            <div className="rounded-md border border-border bg-muted/50 p-4 text-sm">
              <p className="font-medium">Reset demo data</p>
              <p className="mt-1 text-muted-foreground">
                Clears every change made in this browser and regenerates the original fictional data around
                today’s date. Use it before a walkthrough.
              </p>
              <div className="mt-3">
                <ResetDemoDialog variant="destructive" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stored records</CardTitle>
            <CardDescription>
              Everything below is fictional and kept in this browser’s local storage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              {counts.map(([label, count]) => (
                <div
                  key={label}
                  className="flex justify-between gap-2 border-b border-border/60 pb-1.5 sm:block sm:border-0 sm:pb-0"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium tabular-nums">{count}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <Database className="size-3.5" aria-hidden />
              Storage key <code className="rounded bg-muted px-1">{CAMPUS_STORAGE_KEY}</code>, schema version{' '}
              {CAMPUS_SCHEMA_VERSION}
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="size-4 text-forest" aria-hidden />
              About this demonstration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid list-disc gap-x-12 gap-y-1.5 pl-5 text-sm text-muted-foreground sm:grid-cols-2">
              <li>No real sign-in: the persona switcher only changes what you see.</li>
              <li>Data lives only in this browser. Another browser or device has its own copy.</li>
              <li>No e-mails, text messages or payments are ever sent.</li>
              <li>
                Business rules (rescheduling, fees, availability) are assumptions awaiting academy validation.
              </li>
              <li>
                All people, classes and amounts are fictional. Only course names follow the public catalogue.
              </li>
              <li>Not a production system and not security-reviewed.</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
