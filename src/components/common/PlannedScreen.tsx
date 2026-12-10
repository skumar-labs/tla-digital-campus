import { Construction } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { NavItem } from '@/app/navigation';
import { PageHeader } from './PageHeader';

/**
 * Placeholder for a screen that a later build phase delivers. It states
 * plainly that the screen is not built yet and contains no inactive controls.
 */
export function PlannedScreen({ item, homePath }: { item: NavItem; homePath: string }) {
  return (
    <>
      <PageHeader
        title={item.label}
        eyebrow={
          <Badge tone="gold">
            <Construction aria-hidden />
            Not built yet · planned for Phase {item.phase}
          </Badge>
        }
      />
      <Card className="max-w-2xl p-6">
        <h2 className="font-medium">What this screen will do</h2>
        <p className="mt-1 text-muted-foreground">{item.summary}</p>
        <p className="mt-4 text-sm text-muted-foreground">
          The demo data behind this screen already exists and is shared across all portals. Nothing on this
          page can change it yet.{' '}
          <Link to={homePath} className="font-medium text-forest underline underline-offset-4">
            Back to overview
          </Link>
        </p>
      </Card>
    </>
  );
}
