import { REFERENCE_PROFILE } from './reference';
import { SAGE_PROFILE } from './sage';
import type { WalletProfile } from './types';

export const PROFILES: WalletProfile[] = [SAGE_PROFILE, REFERENCE_PROFILE];

export function profileById(id: string): WalletProfile {
  return PROFILES.find((p) => p.id === id) ?? SAGE_PROFILE;
}

export type { MethodKind, MethodSpec, WalletProfile } from './types';
