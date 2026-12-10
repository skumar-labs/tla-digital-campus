import { useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { StudentForm } from './StudentForm';

/** Registration. `?returnTo=enrol` continues into the enrolment wizard with the new student selected. */
export function NewStudentPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toEnrol = params.get('returnTo') === 'enrol';
  return (
    <>
      <PageHeader
        title="Register student"
        description={
          toEnrol
            ? 'Add the student, then continue with their enrolment.'
            : 'Add a fictional student. You can enrol them in a course afterwards.'
        }
      />
      <Card className="max-w-2xl">
        <CardContent>
          <StudentForm
            submitLabel={toEnrol ? 'Register and continue' : 'Register student'}
            onCancel={() => void navigate(toEnrol ? '/admin/enrol' : '/admin/students')}
            onSaved={(student) =>
              void navigate(
                toEnrol ? `/admin/enrol?studentId=${student.id}` : `/admin/students/${student.id}`,
              )
            }
          />
        </CardContent>
      </Card>
    </>
  );
}
