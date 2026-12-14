import type { Testbed } from '../useTestbed';
import { Json } from './Json';

export function Log({ tb }: { tb: Testbed }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Log</h2>
        <button type="button" className="secondary" onClick={tb.clearLog}>
          Clear
        </button>
      </div>
      {tb.log.length === 0 ? (
        <p className="muted">Requests, responses and WalletConnect events appear here.</p>
      ) : null}
      <ul className="log">
        {tb.log.map((e) => (
          <li key={e.id} className={`log-${e.kind}`}>
            <span className="muted">{new Date(e.at).toLocaleTimeString()}</span> <strong>{e.kind}</strong>{' '}
            {e.text}
            {e.data !== undefined ? (
              <details>
                <summary>data</summary>
                <Json value={e.data} />
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
