// A Markdown report of a test run, to paste into an issue or PR.
import type { DeepLinkCase } from './deeplink';
import type { Outcome } from './rpc';

export type Verdict = Outcome | 'untested' | 'not-granted' | 'skipped';
export type ManualVerdict = 'pass' | 'fail' | 'n/a';

export interface ReportInput {
  generatedAt: Date;
  origin: string;
  profileName: string;
  chainId: string;
  wallet: { name: string; url: string; fingerprint: string } | null;
  granted: string[];
  methods: { method: string; kind: string; verdict: Verdict; note: string }[];
  deepLinks: { c: DeepLinkCase; verdict: ManualVerdict | null }[];
  userAgent: string;
}

const ICON: Record<Verdict, string> = {
  pass: '✅',
  fail: '❌',
  error: '⚠️',
  rejected: '🚫',
  untested: '⬜',
  'not-granted': '➖',
  skipped: '⏭️',
};

const MANUAL_ICON: Record<ManualVerdict, string> = { pass: '✅', fail: '❌', 'n/a': '➖' };

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function tally(verdicts: Verdict[]): Record<Verdict, number> {
  const out: Record<Verdict, number> = {
    pass: 0,
    fail: 0,
    error: 0,
    rejected: 0,
    untested: 0,
    'not-granted': 0,
    skipped: 0,
  };
  for (const v of verdicts) out[v]++;
  return out;
}

export function buildReport(r: ReportInput): string {
  const t = tally(r.methods.map((m) => m.verdict));
  const lines: string[] = [];
  lines.push(`## WalletConnect testbed report`, '');
  lines.push(`- Generated: ${r.generatedAt.toISOString()} from ${r.origin}`);
  lines.push(`- Profile: ${r.profileName} on \`${r.chainId}\``);
  if (r.wallet) {
    lines.push(
      `- Wallet: ${r.wallet.name} (${r.wallet.url}), fingerprint \`${r.wallet.fingerprint || '?'}\``,
    );
  } else {
    lines.push(`- Wallet: not connected`);
  }
  lines.push(`- Browser: ${r.userAgent}`);
  lines.push(
    `- Methods: ${t.pass} pass, ${t.fail} fail, ${t.error} error, ${t.rejected} rejected by user, ` +
      `${t['not-granted']} not granted, ${t.untested} untested, ${t.skipped} skipped`,
  );
  lines.push('', '### Methods', '', '| | Method | Kind | Note |', '|---|---|---|---|');
  for (const m of r.methods) {
    lines.push(`| ${ICON[m.verdict]} | \`${m.method}\` | ${m.kind} | ${cell(m.note)} |`);
  }
  const extra = r.granted.filter((g) => !r.methods.some((m) => m.method === g));
  if (extra.length)
    lines.push('', `Granted but not in this profile: ${extra.map((g) => `\`${g}\``).join(', ')}`);
  const tested = r.deepLinks.filter((d) => d.verdict !== null);
  if (tested.length) {
    lines.push('', '### Deep links', '', '| | Case | Expected |', '|---|---|---|');
    for (const d of tested) {
      lines.push(`| ${d.verdict ? MANUAL_ICON[d.verdict] : ''} | ${cell(d.c.label)} | ${cell(d.c.detail)} |`);
    }
  }
  return lines.join('\n') + '\n';
}
