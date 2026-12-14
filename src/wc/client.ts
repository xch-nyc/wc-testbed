// The WalletConnect sign client, adapted from TimberSwap's Sage integration
// (judeallred/graph-swap frontend/src/wallet/sage.ts).
import type SignClient from '@walletconnect/sign-client';
import type { ICore, ProposalTypes, SessionTypes } from '@walletconnect/types';
import { getConfig } from '../config';

export type { SessionTypes };

export class WcError extends Error {
  override name = 'WcError';
}

let clientPromise: Promise<SignClient> | null = null;

// A relay refusal is fatal: WalletConnect closes the socket for good and only logs it, so a
// pairing would wait forever. Keep the first one so callers can fail with it instead.
let relayFatal: WcError | null = null;
const relayFatalListeners = new Set<(e: WcError) => void>();

export function projectConfigured(): boolean {
  return getConfig().projectId.length > 0;
}

/** The message to show for a relay error. The relay closes with code 3000 for a bad project or origin. */
export function relayError(e: unknown, origin: string, projectId: string): WcError {
  const msg = (e as { message?: string } | null)?.message ?? String(e);
  if (/origin not allowed/i.test(msg)) {
    return new WcError(
      `WalletConnect refused this site (${origin}): it is not on the allowed domains of the Reown project ` +
        `${projectId}. Add it at dashboard.reown.com, then reload the page.`,
      { cause: e },
    );
  }
  if (/project not found|invalid project|unauthorized/i.test(msg)) {
    return new WcError(`WalletConnect refused the project id ${projectId}: ${msg}`, { cause: e });
  }
  return new WcError(`WalletConnect relay error: ${msg}`, { cause: e });
}

export function onRelayFatal(cb: (e: WcError) => void): () => void {
  if (relayFatal) cb(relayFatal);
  relayFatalListeners.add(cb);
  return () => relayFatalListeners.delete(cb);
}

export function getSignClient(): Promise<SignClient> {
  const { projectId, relayUrl } = getConfig();
  if (!projectId) {
    return Promise.reject(
      new WcError('No Reown project id: set VITE_WC_PROJECT_ID, or enter one in Settings.'),
    );
  }
  clientPromise ??= Promise.all([import('@walletconnect/core'), import('@walletconnect/sign-client')])
    .then(([{ Core }, mod]) => {
      // The Core is built here, not inside SignClient.init, so the relay's refusal can be
      // heard from the first connection attempt.
      const core = new Core({ projectId, relayUrl, customStoragePrefix: 'wc-testbed' });
      core.relayer.on('relayer_error', (e: unknown) => {
        if (relayFatal) return;
        relayFatal = relayError(e, window.location.origin, projectId);
        for (const cb of relayFatalListeners) cb(relayFatal);
      });
      return mod.default.init({
        // Core's relayUrl is `string | undefined` where ICore says `string`: only a mismatch
        // under exactOptionalPropertyTypes.
        core: core as unknown as ICore,
        metadata: {
          name: 'WalletConnect Testbed',
          description: 'Test a Chia wallet’s WalletConnect methods',
          url: window.location.origin,
          icons: [`${window.location.origin}/icon.svg`],
        },
      });
    })
    .catch((e: unknown) => {
      clientPromise = null;
      throw e;
    });
  return clientPromise;
}

/** How long to wait for the relay to hand back a pairing URI. */
const CONNECT_TIMEOUT_MS = 20_000;

export type ProposalMode = 'optional' | 'required' | 'split';

export interface Proposal {
  chains: string[];
  methods: string[];
  /** For `split`, the methods to require; the rest are optional. */
  requiredMethods?: string[];
  events: string[];
  mode: ProposalMode;
}

/** The namespaces to propose. Modern dApps send everything as optional; older ones require it. */
export function proposalNamespaces(p: Proposal): {
  requiredNamespaces: ProposalTypes.RequiredNamespaces;
  optionalNamespaces: ProposalTypes.OptionalNamespaces;
} {
  const ns = (methods: string[]) => ({ chia: { chains: p.chains, methods, events: p.events } });
  switch (p.mode) {
    case 'optional':
      return { requiredNamespaces: {}, optionalNamespaces: ns(p.methods) };
    case 'required':
      return { requiredNamespaces: ns(p.methods), optionalNamespaces: {} };
    case 'split': {
      const req = new Set(p.requiredMethods ?? []);
      const required = p.methods.filter((m) => req.has(m));
      const optional = p.methods.filter((m) => !req.has(m));
      return {
        requiredNamespaces: required.length ? ns(required) : {},
        optionalNamespaces: optional.length ? ns(optional) : {},
      };
    }
  }
}

/** Start a pairing. Resolves with the URI at once; `approval` settles when the wallet answers. */
export async function startPairing(
  proposal: Proposal,
): Promise<{ uri: string; approval: Promise<SessionTypes.Struct> }> {
  const client = await getSignClient();
  if (relayFatal) throw relayFatal;
  let reject: ((e: unknown) => void) | null = null;
  const refused = new Promise<never>((_, r) => (reject = r));
  refused.catch(() => undefined);
  const off = onRelayFatal((e) => reject?.(e));
  try {
    const timeout = new Promise<never>((_, r) =>
      setTimeout(() => {
        r(new WcError(`No pairing URI after ${CONNECT_TIMEOUT_MS / 1000}s: is the relay reachable?`));
      }, CONNECT_TIMEOUT_MS),
    );
    timeout.catch(() => undefined);
    const { uri, approval } = await Promise.race([
      client.connect(proposalNamespaces(proposal)),
      refused,
      timeout,
    ]);
    if (!uri) throw new WcError('WalletConnect did not return a pairing URI');
    const session = Promise.race([approval(), refused]).finally(off);
    return { uri, approval: session };
  } catch (e) {
    off();
    throw e;
  }
}

export interface RequestArgs {
  topic: string;
  chainId: string;
  method: string;
  params: unknown;
}

export async function sendRequest(args: RequestArgs): Promise<unknown> {
  const client = await getSignClient();
  return client.request<unknown>({
    topic: args.topic,
    chainId: args.chainId,
    request: { method: args.method, params: args.params },
  });
}

export async function ping(topic: string): Promise<void> {
  const client = await getSignClient();
  await client.ping({ topic });
}

export async function disconnect(topic: string): Promise<void> {
  const client = await getSignClient();
  await client.disconnect({ topic, reason: { code: 6000, message: 'User disconnected' } });
}

export async function liveSessions(): Promise<SessionTypes.Struct[]> {
  const client = await getSignClient();
  return client.session.getAll().filter((s) => s.expiry * 1000 > Date.now());
}

/** Restart the relay socket, which can die quietly while the session still looks connected. */
export async function restartTransport(): Promise<void> {
  const client = await getSignClient();
  await client.core.relayer.restartTransport();
}

export type WcEventName =
  | 'session_update'
  | 'session_event'
  | 'session_delete'
  | 'session_expire'
  | 'session_ping'
  | 'session_extend'
  | 'proposal_expire';

const EVENTS: WcEventName[] = [
  'session_update',
  'session_event',
  'session_delete',
  'session_expire',
  'session_ping',
  'session_extend',
  'proposal_expire',
];

/** Subscribe to every sign-client event. Returns an unsubscribe. */
export function onClientEvents(cb: (name: WcEventName, payload: unknown) => void): () => void {
  let disposed = false;
  let off: (() => void) | null = null;
  getSignClient()
    .then((client) => {
      if (disposed) return;
      const handlers = EVENTS.map((name) => {
        const h = (payload: unknown) => {
          cb(name, payload);
        };
        client.on(name, h);
        return () => client.off(name, h);
      });
      off = () => {
        for (const h of handlers) h();
      };
    })
    .catch(() => undefined);
  return () => {
    disposed = true;
    off?.();
  };
}

/** The fingerprint (or account id) of a session's first chia account: `chia:<net>:<fingerprint>`. */
export function sessionFingerprint(session: Pick<SessionTypes.Struct, 'namespaces'>): string {
  const account = session.namespaces['chia']?.accounts[0] ?? '';
  return account.split(':')[2] ?? account;
}

/** The methods a session was approved for. */
export function grantedMethods(session: Pick<SessionTypes.Struct, 'namespaces'>): string[] {
  return session.namespaces['chia']?.methods ?? [];
}
