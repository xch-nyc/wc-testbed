import { useState } from 'react';
import type { ManualVerdict } from '../lib/report';
import { unresolved } from '../lib/template';
import type { MethodSpec } from '../methods';
import type { Testbed } from '../useTestbed';
import { Json } from './Json';
import { VerdictBadge } from './Verdict';

export function MethodRow({ tb, spec }: { tb: Testbed; spec: MethodSpec }) {
  const [open, setOpen] = useState(false);
  const { session, granted, settings } = tb;
  const text = tb.paramsFor(spec);
  const missing = unresolved(text, tb.vars);
  const verdict = tb.verdictOf(spec.method);
  const latest = tb.runs[spec.method]?.[0];
  const isGranted = granted.includes(spec.method);
  const proposed = !settings.excluded.includes(spec.method);
  const busy = tb.busy.has(spec.method);
  let jsonError: string | null = null;
  try {
    if (text.trim()) JSON.parse(text);
  } catch (e) {
    jsonError = e instanceof Error ? e.message : String(e);
  }
  return (
    <li className={`method ${open ? 'open' : ''}`}>
      <div className="method-head">
        <input
          type="checkbox"
          title="Propose this method when pairing"
          checked={proposed}
          onChange={(e) => {
            tb.setSettings({
              excluded: e.target.checked
                ? settings.excluded.filter((m) => m !== spec.method)
                : [...settings.excluded, spec.method],
            });
          }}
        />
        {settings.mode === 'split' ? (
          <label className="req" title="Require this method (split mode)">
            <input
              type="checkbox"
              checked={settings.required.includes(spec.method)}
              onChange={(e) => {
                tb.setSettings({
                  required: e.target.checked
                    ? [...settings.required, spec.method]
                    : settings.required.filter((m) => m !== spec.method),
                });
              }}
            />
            req
          </label>
        ) : null}
        <button
          type="button"
          className="link method-name"
          onClick={() => {
            setOpen(!open);
          }}
        >
          {spec.method}
        </button>
        <span className={`kind k-${spec.kind}`}>{spec.kind}</span>
        {session ? (
          <span className={isGranted ? 'granted' : 'not-granted'}>
            {isGranted ? 'granted' : 'not granted'}
          </span>
        ) : null}
        <span className="spacer" />
        {latest ? <span className="muted">{latest.ms} ms</span> : null}
        <VerdictBadge verdict={verdict} />
        <button
          type="button"
          disabled={!session || busy || jsonError !== null}
          title={
            !session
              ? 'Connect a wallet first'
              : spec.kind === 'spend'
                ? 'Asks the wallet to sign or spend'
                : ''
          }
          className={spec.kind === 'spend' ? 'warn-btn' : ''}
          onClick={() => {
            setOpen(true);
            void tb.run(spec);
          }}
        >
          {busy ? 'Waiting…' : 'Send'}
        </button>
      </div>
      {open ? (
        <div className="method-body">
          <p className="muted">{spec.summary}</p>
          <label>
            Params
            <textarea
              className="code"
              rows={Math.min(14, Math.max(3, text.split('\n').length))}
              value={text}
              spellCheck={false}
              onChange={(e) => {
                tb.setParams(spec.method, e.target.value);
              }}
            />
          </label>
          <div className="row">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                tb.setParams(spec.method, null);
              }}
            >
              Reset params
            </button>
            {missing.length ? (
              <span className="warn">Unfilled: {missing.map((m) => `{{${m}}}`).join(' ')}</span>
            ) : null}
            {jsonError ? <span className="error">{jsonError}</span> : null}
            <span className="spacer" />
            <label className="inline">
              Manual verdict
              <select
                value={tb.overrides[spec.method] ?? ''}
                onChange={(e) => {
                  tb.setOverride(spec.method, (e.target.value || null) as ManualVerdict | null);
                }}
              >
                <option value="">auto</option>
                <option value="pass">pass</option>
                <option value="fail">fail</option>
                <option value="n/a">skip</option>
              </select>
            </label>
          </div>
          {latest ? (
            <div className="exchange">
              <Json
                label={`Request · ${new Date(latest.at).toLocaleTimeString()}`}
                value={{ method: latest.method, chainId: latest.chainId, params: latest.params }}
              />
              {latest.error ? (
                <Json label="Error" value={latest.error} />
              ) : (
                <Json label="Response" value={latest.response} />
              )}
              {latest.error && latest.response !== undefined ? (
                <Json label="Raw response" value={latest.response} />
              ) : null}
              {latest.problems.length ? (
                <div className="problems">
                  <strong>Does not match the expected result:</strong>
                  <ul>
                    {latest.problems.map((p) => (
                      <li key={p}>
                        <code>{p}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {(tb.runs[spec.method]?.length ?? 0) > 1 ? (
                <details>
                  <summary>Earlier runs ({(tb.runs[spec.method]?.length ?? 1) - 1})</summary>
                  <Json value={tb.runs[spec.method]?.slice(1)} />
                </details>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
