import type { Verdict } from '../lib/report';

const LABEL: Record<Verdict, string> = {
  pass: 'pass',
  fail: 'fail',
  error: 'error',
  rejected: 'rejected',
  untested: 'untested',
  'not-granted': 'not granted',
  skipped: 'skipped',
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`badge v-${verdict}`}>{LABEL[verdict]}</span>;
}
