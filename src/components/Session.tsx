import type { Testbed } from '../useTestbed';
import { Json } from './Json';

export function Session({ tb }: { tb: Testbed }) {
  const { session, granted, proposed } = tb;
  if (!session) return null;
  const meta = session.peer.metadata;
  const notGranted = proposed.filter((m) => !granted.includes(m));
  const unasked = granted.filter((m) => !proposed.includes(m));
  const chia = session.namespaces['chia'];
  return (
    <section className="panel">
      <h2>Session</h2>
      <div className="peer">
        {meta.icons[0] ? <img src={meta.icons[0]} alt="" width={32} height={32} /> : null}
        <div>
          <strong>{meta.name}</strong>
          <div className="muted">
            {meta.url} · fingerprint <code>{tb.fingerprint === '' ? '?' : tb.fingerprint}</code>
          </div>
        </div>
      </div>
      <dl className="kv">
        <dt>Accounts</dt>
        <dd>{chia?.accounts.join(', ') ?? '(none)'}</dd>
        <dt>Chains</dt>
        <dd>{chia?.chains?.length ? chia.chains.join(', ') : '(not listed)'}</dd>
        <dt>Events</dt>
        <dd>{chia?.events.length ? chia.events.join(', ') : '(none)'}</dd>
        <dt>Granted</dt>
        <dd>
          {granted.length} of {proposed.length} proposed
        </dd>
        <dt>Expires</dt>
        <dd>{new Date(session.expiry * 1000).toLocaleString()}</dd>
      </dl>
      {notGranted.length ? (
        <p className="muted">
          Not granted:{' '}
          {notGranted.map((m) => (
            <code key={m}>{m} </code>
          ))}
        </p>
      ) : null}
      {unasked.length ? (
        <p className="warn">
          Granted without being proposed:{' '}
          {unasked.map((m) => (
            <code key={m}>{m} </code>
          ))}
        </p>
      ) : null}
      <div className="row">
        <button type="button" className="secondary" onClick={() => void tb.ping()}>
          Ping
        </button>
        <button type="button" className="secondary" onClick={() => void tb.reconnectTransport()}>
          Restart relay socket
        </button>
        <button type="button" className="danger" onClick={() => void tb.disconnect()}>
          Disconnect
        </button>
      </div>
      <details>
        <summary>Raw session</summary>
        <Json value={session} />
      </details>
    </section>
  );
}
