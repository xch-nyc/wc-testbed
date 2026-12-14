import { useState } from 'react';
import { without } from '../lib/storage';
import type { Testbed } from '../useTestbed';

const SUGGESTED = [
  'address',
  'publicKey',
  'fingerprint',
  'catAssetId',
  'offer',
  'offerId',
  'did',
  'handle',
  'coinName',
];

export function Variables({ tb }: { tb: Testbed }) {
  const { vars, setVars } = tb;
  const [newKey, setNewKey] = useState('');
  const keys = [...new Set([...SUGGESTED, ...Object.keys(vars)])];
  return (
    <section className="panel">
      <h2>Variables</h2>
      <p className="muted">
        Fill <code>{'{{name}}'}</code> placeholders in request params. Some are captured from results
        (getAddress sets <code>address</code>).
      </p>
      <div className="vars">
        {keys.map((k) => (
          <label key={k} className="var">
            <span>{k}</span>
            <input
              value={vars[k] ?? ''}
              onChange={(e) => {
                setVars(e.target.value ? { ...vars, [k]: e.target.value } : without(vars, k));
              }}
            />
          </label>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const k = newKey.trim();
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) {
            setVars({ ...vars, [k]: vars[k] ?? ' ' });
            setNewKey('');
          }
        }}
      >
        <input
          placeholder="new variable"
          value={newKey}
          onChange={(e) => {
            setNewKey(e.target.value);
          }}
        />
        <button type="submit" className="secondary">
          Add
        </button>
      </form>
    </section>
  );
}
