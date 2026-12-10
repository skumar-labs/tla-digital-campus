import { Badge } from '@/components/ui/badge';
import type { ClassSession } from '@/domain/types';

/** Class status in student terms (no teacher workflow wording). */
export function StudentSessionBadge({ session, now }: { session: ClassSession; now: Date }) {
  if (session.status === 'cancelled') return <Badge tone="danger">Cancelled</Badge>;
  if (session.status === 'completed')
    return session.attendance === 'absent' ? (
      <Badge tone="warning">Missed</Badge>
    ) : (
      <Badge tone="success">Attended</Badge>
    );
  const start = new Date(session.startsAtUtc).getTime();
  const end = new Date(session.endsAtUtc).getTime();
  if (now.getTime() >= start && now.getTime() < end) return <Badge tone="info">In progress</Badge>;
  if (now.getTime() >= end) return <Badge tone="neutral">Notes pending</Badge>;
  return <Badge tone="forest">Upcoming</Badge>;
}
