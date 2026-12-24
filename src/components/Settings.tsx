import { useState } from 'react';
import { buildConfig, getConfig, saveOverride } from '../config';
import { PROFILES } from '../methods';
import type { Testbed } from '../useTestbed';
import type { ProposalMode } from '../wc/client';

const MODES: { id: ProposalMode; label: string; help: string }[] = [
  {
    id: 'optional',
    label: 'All optional (modern)',
    help: 'Every method is optional, as current WalletConnect clients send it. The wallet approves only what it implements, so the session shows its real support.',
  },
  {
    id: 'required',
    label: 'All required (legacy)',
    help: 'Every method is required, as older dApps do. A wallet must approve them all or refuse the pairing.',
  },
  {
    id: 'split',
    label: 'Split',
    help: 'Methods ticked “req” in the list are required; the rest are optional.',
  },
];

export function Settings({ tb }: { tb: Testbed }) {
  const cfg = getConfig();
  const build = buildConfig();
  const [relayUrl, setRelayUrl] = useState(cfg.relayUrl === build.relayUrl ? '' : cfg.relayUrl);
  const { settings, setSettings, profile } = tb;
  const mode = MODES.find((m) => m.id === settings.mode);
  return (
    <section className="panel">
      <h2>Setup</h2>
      <div className="grid2">
        <label>
          Wallet profile
          <select
            value={settings.profileId}
            onChange={(e) => {
              setSettings({ profileId: e.target.value });
            }}
          >
            {PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <small>{profile.description}</small>
        </label>
        <label>
          Chain
          <select
            value={settings.chainId}
            onChange={(e) => {
              setSettings({ chainId: e.target.value });
            }}
          >
            {profile.chains.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <small>Requests go to this chain id. Changing it needs a new pairing.</small>
        </label>
        <label>
          Proposal
          <select
            value={settings.mode}
            onChange={(e) => {
              setSettings({ mode: e.target.value as ProposalMode });
            }}
          >
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <small>{mode?.help}</small>
        </label>
        <label>
          Extra methods
          <textarea
            rows={2}
            placeholder="chia_myPrototypeMethod"
            value={settings.extraMethods}
            onChange={(e) => {
              setSettings({ extraMethods: e.target.value });
            }}
          />
          <small>Proposed and testable alongside the profile’s, for prototype wallets.</small>
        </label>
      </div>
      <details>
        <summary>Relay</summary>
        <p className="muted">
          WalletConnect relay to use. Leave empty for <code>{build.relayUrl}</code>. Saving reloads the page.
        </p>
        <div className="row">
          <input
            aria-label="Relay URL override"
            value={relayUrl}
            placeholder={build.relayUrl}
            onChange={(e) => {
              setRelayUrl(e.target.value);
            }}
          />
          <button
            type="button"
            onClick={() => {
              saveOverride({ projectId: cfg.projectId === build.projectId ? '' : cfg.projectId, relayUrl });
              window.location.reload();
            }}
          >
            Save and reload
          </button>
        </div>
      </details>
    </section>
  );
}
