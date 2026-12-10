import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { DomainError } from '@/domain/result';
import type { ServiceResult } from '@/services/campusService';

/**
 * Runs a service command with a re-entrancy guard (no duplicate submissions
 * while one is pending), a success toast, and an inline error for failures.
 * Errors are never swallowed: they are returned and kept in `error`.
 */
export function useCommand() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<DomainError | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(
    async <T>(
      action: () => Promise<ServiceResult<T>>,
      options: { onSuccess?: (value: T) => void; successToast?: boolean } = {},
    ): Promise<ServiceResult<T> | null> => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setPending(true);
      setError(null);
      try {
        const result = await action();
        if (result.ok) {
          if (options.successToast !== false) toast.success(result.value.message);
          options.onSuccess?.(result.value.value);
        } else {
          setError(result.error);
          toast.error(result.error.message);
        }
        return result;
      } catch (thrown) {
        const failure: DomainError = {
          code: 'VALIDATION',
          message: thrown instanceof Error ? thrown.message : 'Unexpected error.',
        };
        setError(failure);
        toast.error(failure.message);
        return { ok: false, error: failure };
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [],
  );

  const clearError = useCallback(() => setError(null), []);
  return { run, pending, error, clearError };
}
