import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/** Fallback for unexpected rendering errors. The error is shown, never swallowed. */
export function RouteError() {
  const error = useRouteError();
  console.error(error);
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error';
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-lg items-center px-4">
      <Card className="w-full">
        <ErrorState
          title="This screen could not be displayed"
          titleAs="h1"
          description={
            <>
              The demo hit an unexpected error: <span className="font-mono text-xs">{detail}</span>. Your data
              is still saved in this browser.
            </>
          }
          action={
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => window.location.reload()}>
                Reload
              </Button>
              <Button asChild>
                <Link to="/">Back to start</Link>
              </Button>
            </div>
          }
        />
      </Card>
    </main>
  );
}
