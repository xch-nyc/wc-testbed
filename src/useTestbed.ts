// The testbed's state: chosen profile and proposal, the live session, variables, and results.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deepLinkCases, type DeepLinkCase } from './lib/deeplink';
import type { ManualVerdict, Verdict } from './lib/report';
import { isRejection, schemaProblems, toRpcError, unwrap, type Outcome, type RpcError } from './lib/rpc';
import { isRecord, isStringRecord, load, save, without } from './lib/storage';
import { renderParams, unresolved, type Vars } from './lib/template';
import { profileById, type MethodSpec } from './methods';
import {
  disconnect as wcDisconnect,
  grantedMethods,
  liveSessions,
  onClientEvents,
  onRelayFatal,
  ping as wcPing,
  projectConfigured,
  restartTransport,
  sendRequest,
  sessionFingerprint,
  startPairing,
  type ProposalMode,
  type SessionTypes,
} from './wc/client';

export interface Run {
  id: number;
  at: number;
  method: string;
  chainId: string;
  params: unknown;
  ms: number;
  response?: unknown;
  error?: RpcError;
  outcome: Outcome;
  problems: string[];
}

export interface LogEntry {
  id: number;
  at: number;
  kind: 'info' | 'error' | 'event' | 'request' | 'response';
  text: string;
  data?: unknown;
}

export interface Settings {
  profileId: string;
  chainId: string;
  mode: ProposalMode;
  /** Methods left out of the proposal (by default everything in the profile is proposed). */
  excluded: string[];
  /** Extra method names to propose and test, one per line. */
  extraMethods: string;
  /** For the `split` mode: methods to require. */
  required: string[];
}

const DEFAULT_SETTINGS: Settings = {
  profileId: 'sage',
  chainId: 'chia:mainnet',
  mode: 'optional',
  excluded: [],
  extraMethods: '',
  required: [],
};

const isSettings = (v: unknown): v is Settings =>
  isRecord(v) &&
  typeof v['profileId'] === 'string' &&
  typeof v['chainId'] === 'string' &&
  (v['mode'] === 'optional' || v['mode'] === 'required' || v['mode'] === 'split') &&
  Array.isArray(v['excluded']) &&
  typeof v['extraMethods'] === 'string' &&
  Array.isArray(v['required']);

const isRuns = (v: unknown): v is Record<string, Run[]> =>
  isRecord(v) && Object.values(v).every((x) => Array.isArray(x));

const isManual = (v: unknown): v is Record<string, ManualVerdict> => isStringRecord(v);

export type PairingState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'waiting'; uri: string; startedAt: number }
  | { status: 'error'; message: string; uri?: string };

let nextId = 1;

export function extraSpecs(text: string): MethodSpec[] {
  return [...new Set(text.split(/[\s,]+/).filter((s) => /^[A-Za-z0-9_.:-]+$/.test(s)))].map((method) => ({
    method,
    group: 'Custom',
    kind: 'prompt' as const,
    summary: 'Custom method from Settings.',
    params: {},
  }));
}

export function useTestbed() {
  const [settings, setSettingsState] = useState<Settings>(() =>
    load('settings', DEFAULT_SETTINGS, isSettings),
  );
  const [storedVars, setVarsState] = useState<Vars>(() => load('vars', {}, isStringRecord));
  const [runs, setRuns] = useState<Record<string, Run[]>>(() => load('runs', {}, isRuns));
  const [overrides, setOverrides] = useState<Record<string, ManualVerdict>>(() =>
    load('overrides', {}, isManual),
  );
  const [deepLinkVerdicts, setDeepLinkVerdicts] = useState<Record<string, ManualVerdict>>(() =>
    load('deeplinks', {}, isManual),
  );
  const [paramsText, setParamsText] = useState<Record<string, string>>(() =>
    load('params', {}, isStringRecord),
  );
  const [session, setSession] = useState<SessionTypes.Struct | null>(null);
  const [pairing, setPairing] = useState<PairingState>({ status: 'idle' });
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [relayError, setRelayError] = useState<string | null>(null);
  const [lastUri, setLastUri] = useState<string | null>(null);

  useEffect(() => {
    save('settings', settings);
  }, [settings]);
  useEffect(() => {
    save('vars', storedVars);
  }, [storedVars]);
  useEffect(() => {
    save('runs', runs);
  }, [runs]);
  useEffect(() => {
    save('overrides', overrides);
  }, [overrides]);
  useEffect(() => {
    save('deeplinks', deepLinkVerdicts);
  }, [deepLinkVerdicts]);
  useEffect(() => {
    save('params', paramsText);
  }, [paramsText]);

  const addLog = useCallback((kind: LogEntry['kind'], text: string, data?: unknown) => {
    const entry: LogEntry = { id: nextId++, at: Date.now(), kind, text };
    if (data !== undefined) entry.data = data;
    setLog((l) => [entry, ...l].slice(0, 500));
  }, []);

  const profile = profileById(settings.profileId);
  const specs = useMemo(
    () => [
      ...profile.methods,
      ...extraSpecs(settings.extraMethods).filter((s) => !profile.methods.some((m) => m.method === s.method)),
    ],
    [profile, settings.extraMethods],
  );
  const proposed = useMemo(
    () => specs.map((s) => s.method).filter((m) => !settings.excluded.includes(m)),
    [specs, settings.excluded],
  );
  const granted = useMemo(() => (session ? grantedMethods(session) : []), [session]);
  const fingerprint = session ? sessionFingerprint(session) : '';

  // The session's fingerprint is a variable like any other, unless one was typed in.
  const vars = useMemo<Vars>(
    () => (fingerprint && !storedVars['fingerprint'] ? { ...storedVars, fingerprint } : storedVars),
    [storedVars, fingerprint],
  );

  // Restore the newest live session, and listen to the client.
  useEffect(() => {
    if (!projectConfigured()) return;
    let cancelled = false;
    liveSessions()
      .then((all) => {
        const latest = all.sort((a, b) => b.expiry - a.expiry)[0];
        if (!cancelled && latest) {
          setSession(latest);
          addLog('info', `Restored session with ${latest.peer.metadata.name}`);
        }
      })
      .catch((e: unknown) => {
        addLog('error', `Could not start WalletConnect: ${toRpcError(e).message}`);
      });
    const offRelay = onRelayFatal((e) => {
      setRelayError(e.message);
      addLog('error', e.message);
    });
    const offEvents = onClientEvents((name, payload) => {
      addLog('event', name, payload);
      const topic = isRecord(payload) && typeof payload['topic'] === 'string' ? payload['topic'] : null;
      if (name === 'session_delete' || name === 'session_expire') {
        setSession((s) => (s?.topic === topic ? null : s));
      }
      if (name === 'session_update' || name === 'session_extend') {
        liveSessions()
          .then((all) => {
            setSession((s) => (s ? (all.find((x) => x.topic === s.topic) ?? s) : s));
          })
          .catch(() => undefined);
      }
    });
    return () => {
      cancelled = true;
      offRelay();
      offEvents();
    };
  }, [addLog]);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((s) => {
      const next = { ...s, ...patch };
      if (patch.profileId && patch.profileId !== s.profileId) {
        next.excluded = [];
        next.required = [];
        const p = profileById(patch.profileId);
        if (!p.chains.includes(next.chainId)) next.chainId = p.chains[0] ?? next.chainId;
      }
      return next;
    });
  }, []);

  const pairAbort = useRef(0);

  const pair = useCallback(async () => {
    const attempt = ++pairAbort.current;
    setPairing({ status: 'starting' });
    const proposal = {
      chains: [settings.chainId],
      methods: proposed,
      requiredMethods: settings.required,
      events: ['chainChanged', 'accountsChanged'],
      mode: settings.mode,
    };
    addLog('request', 'Pairing proposal', proposal);
    try {
      const { uri, approval } = await startPairing(proposal);
      if (attempt !== pairAbort.current) return;
      setLastUri(uri);
      setPairing({ status: 'waiting', uri, startedAt: Date.now() });
      addLog('info', 'Pairing URI ready', uri);
      const s = await approval;
      if (attempt !== pairAbort.current) return;
      setSession(s);
      setPairing({ status: 'idle' });
      addLog('response', `Session approved by ${s.peer.metadata.name}`, s);
    } catch (e) {
      if (attempt !== pairAbort.current) return;
      const err = toRpcError(e);
      setPairing((p) => ({
        status: 'error',
        message: err.message,
        ...(p.status === 'waiting' ? { uri: p.uri } : {}),
      }));
      addLog('error', `Pairing failed: ${err.message}`, err);
    }
  }, [settings, proposed, addLog]);

  const cancelPairing = useCallback(() => {
    pairAbort.current++;
    setPairing({ status: 'idle' });
  }, []);

  const disconnect = useCallback(async () => {
    if (!session) return;
    try {
      await wcDisconnect(session.topic);
      addLog('info', 'Disconnected');
    } catch (e) {
      addLog('error', `Disconnect: ${toRpcError(e).message}`);
    }
    setSession(null);
  }, [session, addLog]);

  const ping = useCallback(async () => {
    if (!session) return;
    const t0 = performance.now();
    try {
      await wcPing(session.topic);
      addLog('response', `Ping answered in ${Math.round(performance.now() - t0)} ms`);
    } catch (e) {
      addLog('error', `Ping: ${toRpcError(e).message}`);
    }
  }, [session, addLog]);

  const reconnectTransport = useCallback(async () => {
    try {
      await restartTransport();
      addLog('info', 'Relay socket restarted');
    } catch (e) {
      addLog('error', `Restart relay: ${toRpcError(e).message}`);
    }
  }, [addLog]);

  const paramsFor = useCallback(
    (spec: MethodSpec) => paramsText[spec.method] ?? JSON.stringify(spec.params, null, 2),
    [paramsText],
  );

  const setParams = useCallback((method: string, text: string | null) => {
    setParamsText((p) => {
      return text === null ? without(p, method) : { ...p, [method]: text };
    });
  }, []);

  const run = useCallback(
    async (spec: MethodSpec): Promise<Run | null> => {
      if (!session) return null;
      let params: unknown;
      try {
        params = renderParams(paramsFor(spec), vars);
      } catch (e) {
        addLog('error', `${spec.method}: params are not valid JSON (${toRpcError(e).message})`);
        return null;
      }
      if (profile.injectFingerprint && fingerprint && isRecord(params) && !('fingerprint' in params)) {
        params = { fingerprint: Number(fingerprint) || fingerprint, ...params };
      }
      const chainId = settings.chainId;
      setBusy((b) => new Set(b).add(spec.method));
      addLog('request', spec.method, params);
      const t0 = performance.now();
      const base = { id: nextId++, at: Date.now(), method: spec.method, chainId, params };
      let result: Run;
      try {
        const response = await sendRequest({ topic: session.topic, chainId, method: spec.method, params });
        const ms = Math.round(performance.now() - t0);
        let value: unknown = response;
        let wrappedError: RpcError | null = null;
        if (profile.wrapsResults) {
          const u = unwrap(response);
          if ('error' in u) wrappedError = u.error;
          else value = u.value;
        }
        if (wrappedError) {
          result = {
            ...base,
            ms,
            response,
            error: wrappedError,
            outcome: isRejection(wrappedError) ? 'rejected' : 'error',
            problems: [],
          };
        } else {
          const problems = schemaProblems(spec.result, value);
          result = { ...base, ms, response, outcome: problems.length ? 'fail' : 'pass', problems };
          if (!problems.length && spec.capture) {
            const captured = spec.capture(value);
            if (Object.keys(captured).length) setVarsState((v) => ({ ...v, ...captured }));
          }
        }
        addLog('response', `${spec.method} → ${result.outcome} (${ms} ms)`, response);
      } catch (e) {
        const ms = Math.round(performance.now() - t0);
        const error = toRpcError(e);
        result = { ...base, ms, error, outcome: isRejection(error) ? 'rejected' : 'error', problems: [] };
        addLog('error', `${spec.method} → ${result.outcome}: ${error.message}`, error);
      } finally {
        setBusy((b) => {
          const n = new Set(b);
          n.delete(spec.method);
          return n;
        });
      }
      setRuns((r) => ({ ...r, [spec.method]: [result, ...(r[spec.method] ?? [])].slice(0, 20) }));
      return result;
    },
    [session, paramsFor, vars, profile, fingerprint, settings.chainId, addLog],
  );

  /** Run every granted read-only method whose params are filled, one at a time. */
  const runAllReads = useCallback(async () => {
    for (const spec of specs) {
      if (spec.kind !== 'read' || !granted.includes(spec.method)) continue;
      if (unresolved(paramsFor(spec), vars).length) continue;
      await run(spec);
    }
  }, [specs, granted, paramsFor, vars, run]);

  const verdictOf = useCallback(
    (method: string): Verdict => {
      const manual = overrides[method];
      if (manual) return manual === 'n/a' ? 'skipped' : manual;
      const latest = runs[method]?.[0];
      if (latest) return latest.outcome;
      if (session && !granted.includes(method)) return 'not-granted';
      return 'untested';
    },
    [overrides, runs, session, granted],
  );

  const setOverride = useCallback((method: string, v: ManualVerdict | null) => {
    setOverrides((o) => {
      return v === null ? without(o, method) : { ...o, [method]: v };
    });
  }, []);

  const setVars = useCallback((v: Vars) => {
    setVarsState(v);
  }, []);

  const clearResults = useCallback(() => {
    setRuns({});
    setOverrides({});
    setDeepLinkVerdicts({});
  }, []);

  const pairingUri = pairing.status === 'waiting' ? pairing.uri : null;
  const cases: DeepLinkCase[] = useMemo(() => deepLinkCases(pairingUri ?? lastUri), [pairingUri, lastUri]);

  const setDeepLinkVerdict = useCallback((id: string, v: ManualVerdict | null) => {
    setDeepLinkVerdicts((o) => {
      return v === null ? without(o, id) : { ...o, [id]: v };
    });
  }, []);

  return {
    settings,
    setSettings,
    profile,
    specs,
    proposed,
    session,
    granted,
    fingerprint,
    pairing,
    pair,
    cancelPairing,
    disconnect,
    ping,
    reconnectTransport,
    relayError,
    vars,
    setVars,
    runs,
    run,
    runAllReads,
    busy,
    paramsFor,
    setParams,
    verdictOf,
    overrides,
    setOverride,
    clearResults,
    log,
    clearLog: () => {
      setLog([]);
    },
    addLog,
    cases,
    pairingUri,
    deepLinkVerdicts,
    setDeepLinkVerdict,
  };
}

export type Testbed = ReturnType<typeof useTestbed>;
