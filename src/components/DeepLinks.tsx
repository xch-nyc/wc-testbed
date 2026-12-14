import type { DeepLinkCase } from '../lib/deeplink';
import type { ManualVerdict } from '../lib/report';
import type { Testbed } from '../useTestbed';
import { CopyButton } from './CopyButton';

const EXPECT: Record<DeepLinkCase['expect'], string> = {
  pair: 'should pair',
  reject: 'should reject',
  collapse: 'should collapse',
  info: 'observe',
};

/** Open a custom-scheme link from script, as a click on a link would. */
function openLink(href: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function fire(c: DeepLinkCase): void {
  if (!c.href) return;
  const href = c.href;
  const times = c.burst ?? 1;
  for (let i = 0; i < times; i++) {
    setTimeout(() => {
      openLink(href);
    }, i * 150);
  }
}

export function DeepLinks({ tb }: { tb: Testbed }) {
  const { cases, pairingUri } = tb;
  return (
    <section className="panel">
      <h2>Deep links</h2>
      <p className="muted">
        Checks a wallet’s <code>wc:</code> and <code>sage-wc:</code> link handling (
        <a href="https://github.com/xch-dev/sage/issues/1093" target="_blank" rel="noreferrer">
          xch-dev/sage#1093
        </a>
        ). Cases marked “needs URI” use a live pairing: press Pair above first, and start a new pairing after
        one is used. Record what the wallet did; verdicts go into the report.
      </p>
      {!pairingUri ? (
        <div className="row">
          <button type="button" className="secondary" onClick={() => void tb.pair()}>
            Start a pairing for these links
          </button>
        </div>
      ) : null}
      <table className="cases">
        <thead>
          <tr>
            <th>Case</th>
            <th>Expected</th>
            <th />
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.id}>
              <td>
                <div>{c.label}</div>
                {c.href ? (
                  <code className="break small">{c.href}</code>
                ) : (
                  <span className="muted">needs URI</span>
                )}
              </td>
              <td>
                <span className={`expect e-${c.expect}`}>{EXPECT[c.expect]}</span>
                <div className="muted small">{c.detail}</div>
              </td>
              <td className="nowrap">
                <button
                  type="button"
                  disabled={!c.href}
                  onClick={() => {
                    fire(c);
                    tb.addLog('info', `Opened deep link: ${c.label}${c.burst ? ` ×${c.burst}` : ''}`, c.href);
                  }}
                >
                  Open{c.burst ? ` ×${c.burst}` : ''}
                </button>
                {c.href ? <CopyButton text={c.href} /> : null}
              </td>
              <td>
                <select
                  value={tb.deepLinkVerdicts[c.id] ?? ''}
                  onChange={(e) => {
                    tb.setDeepLinkVerdict(c.id, (e.target.value || null) as ManualVerdict | null);
                  }}
                >
                  <option value="">—</option>
                  <option value="pass">as expected</option>
                  <option value="fail">wrong</option>
                  <option value="n/a">n/a</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
