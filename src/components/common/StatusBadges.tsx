import { Badge } from '@/components/ui/badge';
import { INVOICE_STATUS_LABELS } from '@/lib/statusLabels';
import type {
  CourseStatus,
  EnrolmentStatus,
  HomeworkStatus,
  InvoiceStatus,
  RescheduleStatus,
  StudentStatus,
  TeacherStatus,
} from '@/domain/types';

const STUDENT: Record<StudentStatus, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  completed: { label: 'Completed', tone: 'neutral' },
};

export function StudentStatusBadge({ status }: { status: StudentStatus }) {
  return <Badge tone={STUDENT[status].tone}>{STUDENT[status].label}</Badge>;
}

export function TeacherStatusBadge({ status }: { status: TeacherStatus }) {
  return status === 'active' ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>;
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return status === 'active' ? <Badge tone="success">Active</Badge> : <Badge>Archived</Badge>;
}

const ENROLMENT: Record<
  EnrolmentStatus,
  { label: string; tone: 'success' | 'warning' | 'neutral' | 'danger' }
> = {
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export function EnrolmentStatusBadge({ status }: { status: EnrolmentStatus }) {
  return <Badge tone={ENROLMENT[status].tone}>{ENROLMENT[status].label}</Badge>;
}

const INVOICE_TONE: Record<InvoiceStatus, 'success' | 'danger' | 'warning' | 'info'> = {
  paid: 'success',
  overdue: 'danger',
  partial: 'warning',
  open: 'info',
};

/** Overdue invoices that are part-paid also carry a secondary "Part-paid" tag. */
export function InvoiceStatusBadge({
  status,
  partiallyPaid,
}: {
  status: InvoiceStatus;
  partiallyPaid?: boolean;
}) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Badge tone={INVOICE_TONE[status]}>{INVOICE_STATUS_LABELS[status]}</Badge>
      {status === 'overdue' && partiallyPaid && <Badge tone="warning">Part-paid</Badge>}
    </span>
  );
}

export function RequestStatusBadge({ status }: { status: RescheduleStatus }) {
  if (status === 'pending') return <Badge tone="warning">Pending</Badge>;
  if (status === 'approved') return <Badge tone="success">Approved</Badge>;
  return <Badge tone="danger">Declined</Badge>;
}

export function HomeworkStatusBadge({ status }: { status: HomeworkStatus }) {
  if (status === 'assigned') return <Badge tone="info">Assigned</Badge>;
  if (status === 'submitted') return <Badge tone="warning">Submitted</Badge>;
  return <Badge tone="success">Reviewed</Badge>;
}
