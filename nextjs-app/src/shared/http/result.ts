export type ActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly error: string;
      readonly status?: number;
      readonly fieldErrors?: Record<string, readonly string[]>;
    };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function err<T = never>(
  error: string,
  options?: { status?: number; fieldErrors?: Record<string, readonly string[]> }
): ActionResult<T> {
  return {
    ok: false,
    error,
    status: options?.status,
    fieldErrors: options?.fieldErrors,
  };
}
