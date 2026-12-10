import { useMemo } from 'react';
import { initials as initialsOf, fullName } from '@/domain/names';
import type { Role } from '@/domain/types';
import { useCampusData, usePersona } from './hooks';

export interface PersonaIdentity {
  role: Role;
  /** Teacher/student ID; null for admin. */
  id: string | null;
  name: string;
  initials: string;
  subtitle: string;
  /** False when the persisted persona points at a record that no longer exists. */
  exists: boolean;
}

/** Resolves the selected persona to a display identity from campus data. */
export function usePersonaIdentity(): PersonaIdentity | null {
  const data = useCampusData();
  const role = usePersona((s) => s.role);
  const teacherId = usePersona((s) => s.teacherId);
  const studentId = usePersona((s) => s.studentId);

  return useMemo(() => {
    if (role === 'admin') {
      return {
        role,
        id: null,
        name: 'Academy admin',
        initials: 'AD',
        subtitle: 'Toronto Languages Academy',
        exists: true,
      };
    }
    if (role === 'teacher') {
      const t = data.teachers[teacherId];
      return t
        ? { role, id: t.id, name: fullName(t), initials: initialsOf(t), subtitle: 'Teacher', exists: true }
        : { role, id: teacherId, name: 'Unknown teacher', initials: '?', subtitle: 'Teacher', exists: false };
    }
    if (role === 'student') {
      const s = data.students[studentId];
      return s
        ? { role, id: s.id, name: fullName(s), initials: initialsOf(s), subtitle: 'Student', exists: true }
        : { role, id: studentId, name: 'Unknown student', initials: '?', subtitle: 'Student', exists: false };
    }
    return null;
  }, [data, role, teacherId, studentId]);
}
