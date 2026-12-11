import { useEffect } from 'react';
import { Navigate } from 'react-router';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import type { Role } from '@/domain/types';
import { usePersona } from '@/store/hooks';
import { usePersonaIdentity } from '@/store/usePersonaIdentity';
import { PORTAL_LABEL, ROLE_HOME } from './navigation';

/**
 * Demo route guard: keeps each portal consistent with the selected persona.
 * It is a navigation aid, not access control.
 */
export function RequireRole({ role }: { role: Role }) {
  const current = usePersona((s) => s.role);
  const identity = usePersonaIdentity();
  const missingPersona = current === null || (identity !== null && !identity.exists);
  const mismatch = !missingPersona && current !== role;

  useEffect(() => {
    if (missingPersona) {
      toast.info('Sign in with a demo account to continue.', { id: 'route-guard' });
    } else if (mismatch && current) {
      toast.info(`That page is in the ${PORTAL_LABEL[role]}.`, {
        id: 'route-guard',
        description: `You are viewing as ${identity?.name ?? 'another persona'}. Use the persona switcher to change.`,
      });
    }
  }, [missingPersona, mismatch, current, role, identity?.name]);

  if (missingPersona) return <Navigate to="/" replace />;
  if (mismatch && current) return <Navigate to={ROLE_HOME[current]} replace />;
  return <AppShell role={role} />;
}
