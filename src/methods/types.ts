import type { z } from 'zod';

/**
 * - `read`: answered without asking the user (per the wallet's own docs).
 * - `prompt`: the wallet should ask the user first, but nothing is spent or broadcast.
 * - `spend`: asks the user, and on approval may sign, lock or move funds.
 */
export type MethodKind = 'read' | 'prompt' | 'spend';

export interface MethodSpec {
  method: string;
  group: string;
  kind: MethodKind;
  summary: string;
  /** Default params. Strings may hold `{{var}}` placeholders, filled from the Variables panel. */
  params: unknown;
  /** The expected shape of a successful result (after unwrapping, for wallets that wrap). */
  result?: z.ZodType;
  /** Variables to remember from a successful result, for later requests. */
  capture?: (result: unknown) => Record<string, string>;
}

export interface WalletProfile {
  id: string;
  name: string;
  description: string;
  chains: string[];
  methods: MethodSpec[];
  /** Whether the wallet wraps results as `{ data }` / `{ error }` (the Chia reference wallet does). */
  wrapsResults: boolean;
  /** Whether to add the session's fingerprint to every request's params (the reference wallet needs it). */
  injectFingerprint: boolean;
}
