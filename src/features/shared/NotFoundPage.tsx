import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { ROLE_HOME } from '@/app/navigation';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { usePersona } from '@/store/hooks';

export function NotFoundPage() {
  const role = usePersona((s) => s.role);
  const home = role ? ROLE_HOME[role] : '/';
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-lg items-center px-4">
      <Card className="w-full">
        <EmptyState
          icon={Compass}
          title="Page not found"
          titleAs="h1"
          description="This address doesn’t match any screen in the demo."
          action={
            <Button asChild>
              <Link to={home}>{role ? 'Go to your overview' : 'Choose a persona'}</Link>
            </Button>
          }
        />
      </Card>
    </main>
  );
}
