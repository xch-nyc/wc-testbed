import { useState } from 'react';
import { buildConfig, getConfig, saveOverride } from '../config';

/** Reown project ids are 32 hex characters. */
export const REOWN_KEY = /^[0-9a-f]{32}$/i;

/**
 * Asks the visitor for their own Reown key (project id). It's kept in this browser and the page
 * reloads, since the WalletConnect client is built once with the key it starts with.
 */
export function ReownKeyForm({ onCancel }: { onCancel?: () => void }) {
  const [key, setKey] = useState(getConfig().projectId);
  const trimmed = key.trim();
  const origin = window.location.origin;
  return (
    <form
      className="reown-key"
      onSubmit={(e) => {
        e.preventDefault();
        if (!trimmed) return;
        saveOverride({ ...getConfig(), projectId: trimmed });
        window.location.reload();
      }}
    >
      <p>
        A Reown key is required. Input it here and add <code>{origin}</code> to your Reown allowlist.
      </p>
      <div className="row">
        <input
          aria-label="Reown key"
          placeholder="Reown project id"
          value={key}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            setKey(e.target.value);
          }}
        />
        <button type="submit" disabled={!trimmed}>
          Use key
        </button>
        {onCancel ? (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
      {trimmed && !REOWN_KEY.test(trimmed) ? (
        <p className="warn small">That doesn’t look like a Reown project id (32 hex characters).</p>
      ) : null}
      <p className="muted small">
        By using your own key, you can test your own account as well as monitor the configuration. If you need
        a key, create one at{' '}
        <a href="https://dashboard.reown.com" target="_blank" rel="noreferrer">
          dashboard.reown.com
        </a>
        . No affiliation.
      </p>
    </form>
  );
}

/** The key in use, with a way to change it or go back to the site's default. */
export function ReownKeyStatus() {
  const [editing, setEditing] = useState(false);
  const cfg = getConfig();
  const build = buildConfig();
  const own = cfg.projectId !== build.projectId;
  if (editing) {
    return (
      <ReownKeyForm
        onCancel={() => {
          setEditing(false);
        }}
      />
    );
  }
  return (
    <p className="muted small">
      Reown key <code>{cfg.projectId.slice(0, 8)}…</code>{' '}
      {own ? '(yours, saved in this browser)' : '(site default)'}.{' '}
      <button
        type="button"
        className="link inline-link"
        onClick={() => {
          setEditing(true);
        }}
      >
        Change
      </button>
      {own && build.projectId ? (
        <>
          {' · '}
          <button
            type="button"
            className="link inline-link"
            onClick={() => {
              saveOverride({ relayUrl: cfg.relayUrl === build.relayUrl ? '' : cfg.relayUrl });
              window.location.reload();
            }}
          >
            Use site default
          </button>
        </>
      ) : null}
    </p>
  );
}
