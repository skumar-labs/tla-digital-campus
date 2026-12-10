import { Bell, ChevronRight, Menu } from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { findNavItem, navItemByPath, PORTAL_LABEL, ROLE_HOME } from '@/app/navigation';
import { preloadPortal } from '@/app/screens';
import { LoadingState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { notificationsFor } from '@/domain/access';
import type { Role } from '@/domain/types';
import { useActor, useCampusData } from '@/store/hooks';
import { DemoBadge } from './Brand';
import { PersonaSwitcher } from './PersonaSwitcher';
import { SidebarPanel } from './Sidebar';
import { StaleDataBanner } from './StaleDataBanner';

function Breadcrumbs({ role }: { role: Role }) {
  const { pathname } = useLocation();
  const match = findNavItem(pathname);
  const parent = match?.item.parent ? navItemByPath(match.item.parent) : undefined;
  const home = ROLE_HOME[role];
  const isHome = pathname === home;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1 text-sm text-muted-foreground">
        <li className="hidden truncate sm:block">
          {isHome ? (
            <span aria-current="page" className="font-medium text-foreground">
              {PORTAL_LABEL[role]}
            </span>
          ) : (
            <Link to={home} className="hover:text-foreground hover:underline">
              {PORTAL_LABEL[role]}
            </Link>
          )}
        </li>
        {!isHome && parent && (
          <>
            <ChevronRight className="hidden size-3.5 shrink-0 sm:block" aria-hidden />
            <li className="truncate">
              <Link to={parent.path} className="hover:text-foreground hover:underline">
                {parent.label}
              </Link>
            </li>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden />
          </>
        )}
        {!isHome && match && (
          <>
            {!parent && <ChevronRight className="hidden size-3.5 shrink-0 sm:block" aria-hidden />}
            <li aria-current="page" className="truncate font-medium text-foreground">
              {match.item.label}
            </li>
          </>
        )}
        {isHome && <li className="truncate font-medium text-foreground sm:hidden">{PORTAL_LABEL[role]}</li>}
      </ol>
    </nav>
  );
}

function NotificationBell({ role }: { role: Role }) {
  const data = useCampusData();
  const actor = useActor();
  const unread = useMemo(
    () => (actor ? notificationsFor(data, actor).filter((n) => n.readAtUtc === null).length : 0),
    [data, actor],
  );
  const label = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
  return (
    <Button asChild variant="ghost" size="icon" className="relative rounded-full">
      <Link to={`${ROLE_HOME[role]}/notifications`} aria-label={label} title={label}>
        <Bell aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.625rem] font-semibold leading-4 text-white"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}

/** Shared portal layout: desktop sidebar, mobile drawer, top bar and page outlet. */
export function AppShell({ role }: { role: Role }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Fetch the rest of this portal's screens once the current page has rendered,
  // so moving between sections does not wait on the network.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      preloadPortal(role).catch(() => {
        // A failed prefetch is harmless: the screen is requested again when opened,
        // and a real load failure is reported by the route error page.
      });
    }, 1_000);
    return () => window.clearTimeout(timer);
  }, [role]);

  return (
    <div className="min-h-dvh lg:pl-64">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm font-medium shadow-raised focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarPanel role={role} />
      </aside>

      <header className="sticky top-0 z-30 border-b border-border bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85">
        <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-ml-2 lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="border-0 p-0" closeClassName="text-sidebar-foreground">
              <SheetTitle className="sr-only">{PORTAL_LABEL[role]} navigation</SheetTitle>
              <SheetDescription className="sr-only">
                Navigate between sections of the portal.
              </SheetDescription>
              <SidebarPanel role={role} onNavigate={() => setDrawerOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <Breadcrumbs role={role} />
          </div>

          <DemoBadge className="hidden md:inline-flex" />
          <NotificationBell role={role} />
          <PersonaSwitcher />
        </div>
        <div className="flex justify-center border-t border-border/70 bg-gold-soft/60 py-1 md:hidden">
          <DemoBadge className="border-0 bg-transparent px-0" />
        </div>
      </header>

      <StaleDataBanner role={role} />

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl px-4 py-6 outline-none sm:px-6 lg:py-8"
      >
        <Suspense fallback={<LoadingState rows={4} label="Loading page" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
