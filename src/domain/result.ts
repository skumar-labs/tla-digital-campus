export type DomainErrorCode =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'INVALID_TRANSITION'
  | 'OUTSIDE_AVAILABILITY'
  | 'IN_PAST'
  | 'NONEXISTENT_TIME'
  | 'AMBIGUOUS_TIME'
  | 'DUPLICATE'
  | 'AMOUNT_INVALID';

export interface DomainError {
  code: DomainErrorCode;
  message: string;
  details?: string[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const fail = <T = never>(code: DomainErrorCode, message: string, details?: string[]): Result<T> => ({
  ok: false,
  error: details && details.length > 0 ? { code, message, details } : { code, message },
});
