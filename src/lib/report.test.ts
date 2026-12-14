import { describe, expect, it } from 'vitest';
import { deepLinkCases } from './deeplink';
import { buildReport, tally } from './report';

describe('report', () => {
  it('counts verdicts', () => {
    expect(tally(['pass', 'pass', 'fail']).pass).toBe(2);
  });

  it('renders methods and only the deep links that were checked', () => {
    const cases = deepLinkCases(null);
    const first = cases.find((c) => c.id === 'sage-valid');
    const second = cases.find((c) => c.id === 'sage-https');
    if (!first || !second) throw new Error('no cases');
    const md = buildReport({
      generatedAt: new Date('2026-12-14T00:00:00Z'),
      origin: 'https://wc-testbed.xch.nyc',
      profileName: 'Sage',
      chainId: 'chia:mainnet',
      wallet: { name: 'Sage', url: 'https://sagewallet.net', fingerprint: '123' },
      granted: ['chia_getAddress', 'chia_extra'],
      methods: [
        { method: 'chia_getAddress', kind: 'read', verdict: 'pass', note: '' },
        { method: 'chia_send', kind: 'spend', verdict: 'error', note: 'a | b' },
      ],
      deepLinks: [
        { c: first, verdict: 'pass' },
        { c: second, verdict: null },
      ],
      userAgent: 'test',
    });
    expect(md).toContain('1 pass, 0 fail, 1 error');
    expect(md).toContain('| ✅ | `chia_getAddress` | read |');
    expect(md).toContain('a \\| b');
    expect(md).toContain('Granted but not in this profile: `chia_extra`');
    expect(md).toContain(first.label);
    expect(md).not.toContain(second.label);
  });
});
