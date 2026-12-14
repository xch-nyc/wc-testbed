import { describe, expect, it } from 'vitest';
import { deepLinkCases, parseWcUri, sageLink, withParam } from './deeplink';

const URI =
  'wc:7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9@2?relay-protocol=irn&symKey=587d5484ce2a2a6ee3ba1962fdd7e8588e06200c46823bd18fbd67def96ad303&expiryTimestamp=1999999999';

describe('deep links', () => {
  it('parses a v2 pairing URI', () => {
    const p = parseWcUri(URI);
    expect(p?.version).toBe('2');
    expect(p?.params.get('relay-protocol')).toBe('irn');
  });

  it('rejects things that are not pairing URIs', () => {
    expect(parseWcUri('https://example.com')).toBeNull();
    expect(parseWcUri('wc:nothex@2?a=b')).toBeNull();
    expect(parseWcUri('wc:abcd@2')).toBeNull();
  });

  it('prefixes the Sage scheme as in sage#1093', () => {
    expect(sageLink(URI)).toBe(`sage-wc:${URI}`);
  });

  it('changes or drops one parameter', () => {
    expect(withParam(URI, 'symKey', null)).not.toContain('symKey');
    expect(withParam(URI, 'expiryTimestamp', '5')).toContain('expiryTimestamp=5');
  });

  it('needs a URI for live cases but always offers the malformed ones', () => {
    const none = deepLinkCases(null);
    expect(none.find((c) => c.id === 'sage-valid')?.href).toBeNull();
    expect(none.find((c) => c.id === 'sage-https')?.href).toBe('sage-wc:https://example.com/');
    const live = deepLinkCases(URI);
    expect(live.every((c) => c.href !== null)).toBe(true);
    expect(live.find((c) => c.id === 'sage-repeat')?.burst).toBe(5);
    expect(live.find((c) => c.id === 'sage-v1')?.href).toContain('@1?');
    const expired = parseWcUri(
      live.find((c) => c.id === 'sage-expired')?.href?.slice('sage-wc:'.length) ?? '',
    );
    expect(Number(expired?.params.get('expiryTimestamp'))).toBeLessThan(Date.now() / 1000);
  });

  it('has unique case ids', () => {
    const ids = deepLinkCases(URI).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
