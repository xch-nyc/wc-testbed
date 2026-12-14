import { useEffect, useState } from 'react';
import { projectConfigured } from '../wc/client';
import { sageLink } from '../lib/deeplink';
import type { Testbed } from '../useTestbed';
import { CopyButton } from './CopyButton';
import { Qr } from './Qr';

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(t);
    };
  }, []);
  return <>{Math.max(0, Math.round((now - since) / 1000))}s</>;
}

export function Pairing({ tb }: { tb: Testbed }) {
  const { pairing, session, proposed, settings } = tb;
  if (!projectConfigured()) {
    return (
      <section className="panel">
        <h2>Connect a wallet</h2>
        <p className="warn">
          No Reown project id. Build with <code>VITE_WC_PROJECT_ID</code>, or set one under Setup → Reown
          project.
        </p>
      </section>
    );
  }
  return (
    <section className="panel">
      <h2>Connect a wallet</h2>
      {tb.relayError ? <p className="error">{tb.relayError}</p> : null}
      <p className="muted">
        Proposes {proposed.length} methods on <code>{settings.chainId}</code> ({settings.mode}).
        {session ? ' A new pairing replaces nothing: the current session stays until you disconnect it.' : ''}
      </p>
      {pairing.status === 'idle' || pairing.status === 'error' ? (
        <button type="button" onClick={() => void tb.pair()}>
          {session ? 'New pairing' : 'Pair'}
        </button>
      ) : null}
      {pairing.status === 'starting' ? <p>Starting…</p> : null}
      {pairing.status === 'error' ? <p className="error">{pairing.message}</p> : null}
      {pairing.status === 'waiting' ? (
        <div className="pairing">
          <Qr text={pairing.uri} />
          <div className="pairing-actions">
            <p>
              Waiting for the wallet to approve… <Elapsed since={pairing.startedAt} />
            </p>
            <a className="button" href={sageLink(pairing.uri)}>
              Open in Sage
            </a>
            <a className="button secondary" href={pairing.uri}>
              Open in wallet (wc:)
            </a>
            <CopyButton text={pairing.uri} label="Copy URI" />
            <button type="button" className="secondary" onClick={tb.cancelPairing}>
              Cancel
            </button>
            <details>
              <summary>Pairing URI</summary>
              <code className="break">{pairing.uri}</code>
            </details>
          </div>
        </div>
      ) : null}
    </section>
  );
}
