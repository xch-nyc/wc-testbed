import { useState } from 'react';
import { tally } from '../lib/report';
import type { MethodKind } from '../methods';
import type { Testbed } from '../useTestbed';
import { MethodRow } from './MethodRow';

export function Methods({ tb }: { tb: Testbed }) {
  const { specs } = tb;
  const [running, setRunning] = useState(false);
  const [kinds, setKinds] = useState<Set<MethodKind>>(new Set(['read', 'prompt', 'spend']));
  const t = tally(specs.map((s) => tb.verdictOf(s.method)));
  const groups = [...new Set(specs.map((s) => s.group))];
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Methods</h2>
        <span className="tally">
          <span className="v-pass">{t.pass} pass</span> · <span className="v-fail">{t.fail} fail</span> ·{' '}
          <span className="v-error">{t.error} error</span> ·{' '}
          <span className="v-rejected">{t.rejected} rejected</span> · {t['not-granted']} not granted ·{' '}
          {t.untested} untested
        </span>
      </div>
      <div className="row">
        <button
          type="button"
          disabled={!tb.session || running}
          onClick={() => {
            setRunning(true);
            void tb.runAllReads().finally(() => {
              setRunning(false);
            });
          }}
        >
          {running ? 'Running…' : 'Run all granted read methods'}
        </button>
        {(['read', 'prompt', 'spend'] as const).map((k) => (
          <label key={k} className="inline">
            <input
              type="checkbox"
              checked={kinds.has(k)}
              onChange={(e) => {
                const next = new Set(kinds);
                if (e.target.checked) next.add(k);
                else next.delete(k);
                setKinds(next);
              }}
            />
            <span className={`kind k-${k}`}>{k}</span>
          </label>
        ))}
        <span className="spacer" />
        <button type="button" className="secondary" onClick={tb.clearResults}>
          Clear results
        </button>
      </div>
      <p className="muted">
        <span className="kind k-read">read</span> answers without asking.{' '}
        <span className="kind k-prompt">prompt</span> asks the user first.{' '}
        <span className="kind k-spend">spend</span> asks, then may sign, lock or move funds: use a test
        wallet. The checkbox on each row decides whether it is proposed when pairing.
      </p>
      {groups.map((g) => {
        const rows = specs.filter((s) => s.group === g && kinds.has(s.kind));
        if (!rows.length) return null;
        return (
          <div key={g}>
            <h3>{g}</h3>
            <ul className="methods">
              {rows.map((s) => (
                <MethodRow key={s.method} tb={tb} spec={s} />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
