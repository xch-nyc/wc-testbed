// Turning a wallet's answer into a test outcome.
import type { z } from 'zod';

export type Outcome = 'pass' | 'fail' | 'rejected' | 'error';

/** JSON-RPC / WalletConnect error codes that mean the user (or wallet policy) said no. */
const REJECTION_CODES = new Set([4001, 5000, 5001, 5002]);

export interface RpcError {
  code?: number;
  message: string;
  data?: unknown;
}

export function toRpcError(e: unknown): RpcError {
  if (e instanceof Error) return { message: e.message };
  if (typeof e === 'object' && e !== null) {
    const o = e as Record<string, unknown>;
    const out: RpcError = { message: typeof o['message'] === 'string' ? o['message'] : JSON.stringify(e) };
    if (typeof o['code'] === 'number') out.code = o['code'];
    if ('data' in o) out.data = o['data'];
    return out;
  }
  return { message: String(e) };
}

export function isRejection(err: RpcError): boolean {
  if (err.code !== undefined && REJECTION_CODES.has(err.code)) return true;
  return /reject|denied|declined|cancell?ed by user/i.test(err.message);
}

/** Unwrap a `{ data }` / `{ error }` answer (the reference wallet's convention). */
export function unwrap(result: unknown): { value: unknown } | { error: RpcError } {
  if (typeof result === 'object' && result !== null) {
    const o = result as Record<string, unknown>;
    if ('error' in o && o['error'] != null) return { error: toRpcError(o['error']) };
    if ('data' in o) return { value: o['data'] };
  }
  return { error: { message: 'Expected a { data } or { error } wrapper' } };
}

/** Problems with a result against its schema, as "path: message" lines. Empty when it matches. */
export function schemaProblems(schema: z.ZodType | undefined, value: unknown): string[] {
  if (!schema) return [];
  const res = schema.safeParse(value);
  if (res.success) return [];
  return res.error.issues.map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`);
}
