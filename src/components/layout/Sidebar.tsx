import { NavLink } from 'react-router';
import { NAVIGATION, PORTAL_LABEL } from '@/app/navigation';
import type { Role } from '@/domain/types';
import { cn } from '@/lib/utils';
import { Wordmark } from './Brand';

/** Role-specific navigation, shared by the desktop sidebar and the mobile drawer. */
export function SidebarNav({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const items = NAVIGATION[role].filter((i) => !i.hidden);
  return (
    <nav aria-label={`${PORTAL_LABEL[role]} navigation`} className="flex flex-col gap-0.5">
      {items.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/85 transition-colors duration-150 hover:bg-sidebar-accent hover:text-white focus-visible:outline-gold',
              isActive && 'bg-sidebar-accent font-medium text-white',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                aria-hidden
                className={cn(
                  'absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gold transition-opacity',
                  isActive ? 'opacity-100' : 'opacity-0',
                )}
              />
              <item.icon className="size-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{item.label}</span>
              {item.phase && (
                <span
                  className="rounded px-1.5 text-[0.6875rem] text-sidebar-muted"
                  title={`Planned for Phase ${item.phase}`}
                >
                  Soon
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function SidebarPanel({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center px-5">
        <Wordmark inverted />
      </div>
      <div className="px-5 pb-3 text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-sidebar-muted">
        {PORTAL_LABEL[role]}
      </div>
      <div className="flex-1 overflow-y-auto px-3">
        <SidebarNav role={role} onNavigate={onNavigate} />
      </div>
      <div className="border-t border-white/10 px-5 py-4 text-xs leading-relaxed text-sidebar-muted">
        Demonstration only. All people, classes and fees are fictional and stored in this browser.
      </div>
    </div>
  );
}
