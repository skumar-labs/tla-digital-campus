import type { ReactNode } from 'react';
import { CampusContext, type CampusContextValue } from './hooks';

/** Injects stores, service and clock so screens never touch persistence directly. */
export function CampusProvider({ value, children }: { value: CampusContextValue; children: ReactNode }) {
  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}
