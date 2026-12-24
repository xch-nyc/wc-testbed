// Optional build-time defaults (VITE_* variables, see .env.example), plus each visitor's own Reown key
// (entered under Connect a wallet) and relay override, kept in localStorage.

const OVERRIDE_KEY = 'wc-testbed:config';
export const DEFAULT_RELAY_URL = 'wss://relay.walletconnect.com';

export interface Config {
  projectId: string;
  relayUrl: string;
}

const trim = (s: string | undefined): string => (s ?? '').trim();

export function buildConfig(): Config {
  return {
    projectId: trim(import.meta.env.VITE_WC_PROJECT_ID),
    relayUrl: trim(import.meta.env.VITE_WC_RELAY_URL) || DEFAULT_RELAY_URL,
  };
}

function readOverride(): Partial<Config> {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const o = parsed as Record<string, unknown>;
    const out: Partial<Config> = {};
    if (typeof o['projectId'] === 'string' && o['projectId'].trim()) out.projectId = o['projectId'].trim();
    if (typeof o['relayUrl'] === 'string' && o['relayUrl'].trim()) out.relayUrl = o['relayUrl'].trim();
    return out;
  } catch {
    return {};
  }
}

/** The configuration in effect: the per-browser override, else the build's. */
export function getConfig(): Config {
  return { ...buildConfig(), ...readOverride() };
}

/** Save a per-browser override. Empty fields fall back to the build's values. */
export function saveOverride(next: Partial<Config>): void {
  const clean: Partial<Config> = {};
  if (next.projectId?.trim()) clean.projectId = next.projectId.trim();
  if (next.relayUrl?.trim()) clean.relayUrl = next.relayUrl.trim();
  if (Object.keys(clean).length === 0) localStorage.removeItem(OVERRIDE_KEY);
  else localStorage.setItem(OVERRIDE_KEY, JSON.stringify(clean));
}
