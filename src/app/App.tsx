import { useEffect } from 'react';
import type { DataRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { CampusProvider } from '@/store/CampusProvider';
import { useCampusState, type CampusContextValue } from '@/store/hooks';

/** Surfaces a one-time notice when saved data could not be restored. */
function PersistenceNotice() {
  const notice = useCampusState((s) => s.persistenceNotice);
  const clear = useCampusState((s) => s.clearPersistenceNotice);
  useEffect(() => {
    if (notice) {
      toast.warning(notice, { id: 'persistence-notice', duration: 10_000 });
      clear();
    }
  }, [notice, clear]);
  return null;
}

export function App({ campus, router }: { campus: CampusContextValue; router: DataRouter }) {
  return (
    <CampusProvider value={campus}>
      <PersistenceNotice />
      <RouterProvider router={router} />
      <Toaster />
    </CampusProvider>
  );
}
