import { useMemo } from 'react';
import { buildReport } from '../lib/report';
import type { Testbed } from '../useTestbed';
import { CopyButton } from './CopyButton';

export function Report({ tb }: { tb: Testbed }) {
  const { session, specs, settings, profile } = tb;
  const md = useMemo(
    () =>
      buildReport({
        generatedAt: new Date(),
        origin: window.location.origin,
        profileName: profile.name,
        chainId: settings.chainId,
        wallet: session
          ? { name: session.peer.metadata.name, url: session.peer.metadata.url, fingerprint: tb.fingerprint }
          : null,
        granted: tb.granted,
        methods: specs.map((s) => {
          const latest = tb.runs[s.method]?.[0];
          const note = latest?.error
            ? `${latest.error.code ?? ''} ${latest.error.message}`.trim()
            : latest?.problems.length
              ? latest.problems.join('; ')
              : '';
          return { method: s.method, kind: s.kind, verdict: tb.verdictOf(s.method), note };
        }),
        deepLinks: tb.cases.map((c) => ({ c, verdict: tb.deepLinkVerdicts[c.id] ?? null })),
        userAgent: navigator.userAgent,
      }),
    [session, specs, settings.chainId, profile, tb],
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Report</h2>
        <CopyButton text={md} label="Copy Markdown" />
      </div>
      <details>
        <summary>Preview</summary>
        <pre className="report">{md}</pre>
      </details>
    </section>
  );
}
