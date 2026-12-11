import { ChevronDown, LogOut, Settings, UserCog } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ROLE_HOME, ROLE_LABEL } from '@/app/navigation';
import { PersonAvatar } from '@/components/common/PersonAvatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DEFAULT_PERSONAS } from '@/data/seed';
import { fullName } from '@/domain/names';
import { ADMIN_PORTRAIT_ID } from '@/lib/portraits';
import type { Role } from '@/domain/types';
import { useCampusData, usePersona } from '@/store/hooks';
import { usePersonaIdentity } from '@/store/usePersonaIdentity';

/** Marks the personas used by the main demo walkthrough (Emma and Sofia). */
function DemoJourneyTag() {
  return (
    <span className="ml-auto rounded-full bg-gold-soft px-2 py-0.5 text-[0.6875rem] font-medium text-gold-ink">
      demo journey
    </span>
  );
}

/** Value encoding for the radio group: "admin", "teacher:<id>", "student:<id>". */
function encode(role: Role | null, id: string | null): string {
  return role === 'admin' || !id ? (role ?? '') : `${role}:${id}`;
}

/**
 * Demo persona switcher + profile menu. Switching keeps all demo data and
 * moves to the chosen persona's overview. This is not authentication.
 */
export function PersonaSwitcher() {
  const data = useCampusData();
  const identity = usePersonaIdentity();
  const setRole = usePersona((s) => s.setRole);
  const setTeacher = usePersona((s) => s.setTeacher);
  const setStudent = usePersona((s) => s.setStudent);
  const signOut = usePersona((s) => s.signOut);
  const navigate = useNavigate();

  const teachers = useMemo(
    () => Object.values(data.teachers).sort((a, b) => fullName(a).localeCompare(fullName(b))),
    [data.teachers],
  );
  const students = useMemo(
    () => Object.values(data.students).sort((a, b) => fullName(a).localeCompare(fullName(b))),
    [data.students],
  );

  if (!identity) return null;

  function choose(value: string) {
    const [role, id] = value.split(':') as [Role, string | undefined];
    if (value === encode(identity!.role, identity!.id)) return;
    let name = 'Academy admin';
    if (role === 'admin') setRole('admin');
    else if (role === 'teacher' && id) {
      setTeacher(id);
      name = fullName(data.teachers[id]!);
    } else if (role === 'student' && id) {
      setStudent(id);
      name = fullName(data.students[id]!);
    }
    navigate(ROLE_HOME[role]);
    toast.success(`Now viewing as ${name}`, {
      description: `${ROLE_LABEL[role]} portal · demo data unchanged`,
      id: 'persona-switch',
    });
  }

  return (
    <DropdownMenu>
      {/*
        The accessible name comes from the content (no aria-label), so it always contains the
        visible text (WCAG 2.5.3 Label in Name). The portrait is decorative and hidden; on
        small screens the name and role stay available to screen readers via sr-only.
      */}
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2.5 text-left shadow-card transition-colors hover:bg-muted data-[state=open]:bg-muted">
        <PersonAvatar personId={identity.id ?? ADMIN_PORTRAIT_ID} />
        {/* The {' '} text nodes keep words apart in the computed name; flex layout ignores them. */}
        <span className="sr-only">Demo persona:</span>{' '}
        <span className="sr-only leading-tight sm:not-sr-only sm:flex sm:min-w-0 sm:flex-col">
          <span className="max-w-40 truncate text-sm font-medium">{identity.name}</span>{' '}
          <span className="text-xs text-muted-foreground">
            Viewing as {ROLE_LABEL[identity.role].toLowerCase()}
          </span>
        </span>{' '}
        <span className="sr-only">Switch persona</span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <div className="flex items-center gap-2 px-2 py-2">
          <UserCog className="size-4 text-forest" aria-hidden />
          <div className="text-sm">
            <div className="font-medium">Switch demo persona</div>
            <div className="text-xs text-muted-foreground">Data stays the same across personas.</div>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={encode(identity.role, identity.id)} onValueChange={choose}>
          <DropdownMenuLabel>Admin</DropdownMenuLabel>
          <DropdownMenuRadioItem value="admin">
            <PersonAvatar personId={ADMIN_PORTRAIT_ID} className="size-6" />
            Academy admin
          </DropdownMenuRadioItem>
          <DropdownMenuLabel>Teachers</DropdownMenuLabel>
          {teachers.map((t) => (
            <DropdownMenuRadioItem key={t.id} value={encode('teacher', t.id)}>
              <PersonAvatar personId={t.id} className="size-6" />
              {fullName(t)}
              {t.status !== 'active' ? (
                <span className="ml-auto text-xs text-muted-foreground">inactive</span>
              ) : (
                t.id === DEFAULT_PERSONAS.teacherId && <DemoJourneyTag />
              )}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuLabel>Students</DropdownMenuLabel>
          {students.map((s) => (
            <DropdownMenuRadioItem key={s.id} value={encode('student', s.id)}>
              <PersonAvatar personId={s.id} className="size-6" />
              {fullName(s)}
              {s.status !== 'active' ? (
                <span className="ml-auto text-xs text-muted-foreground">{s.status}</span>
              ) : (
                s.id === DEFAULT_PERSONAS.studentId && <DemoJourneyTag />
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        {identity.role === 'admin' && (
          <DropdownMenuItem onSelect={() => navigate('/admin/settings')}>
            <Settings aria-hidden />
            Demo settings
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            navigate('/', { replace: true });
            toast.success('Signed out', { description: 'Demo data is unchanged.', id: 'persona-switch' });
          }}
        >
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
