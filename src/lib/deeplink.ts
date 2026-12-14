// Deep links for handing a WalletConnect pairing URI to a wallet app (xch-dev/sage#1093).

export const SAGE_SCHEME = 'sage-wc:';

export interface ParsedUri {
  topic: string;
  version: string;
  params: URLSearchParams;
}

/** Parse a `wc:<topic>@<version>?...` pairing URI, or null if it is not one. */
export function parseWcUri(uri: string): ParsedUri | null {
  const m = /^wc:([0-9a-fA-F]+)@(\d+)\?(.+)$/.exec(uri);
  if (!m?.[1] || !m[2] || !m[3]) return null;
  return { topic: m[1], version: m[2], params: new URLSearchParams(m[3]) };
}

/** The Sage-specific link for a pairing URI. */
export function sageLink(uri: string): string {
  return `${SAGE_SCHEME}${uri}`;
}

export type Expectation = 'pair' | 'reject' | 'collapse' | 'info';

export interface DeepLinkCase {
  id: string;
  label: string;
  /** The link to open, or null when there is no pairing URI yet and the case needs one. */
  href: string | null;
  expect: Expectation;
  detail: string;
  /** Open the link this many times in a burst (spam test). */
  burst?: number;
}

/** The pairing URI with one query parameter changed (or removed, for null). */
export function withParam(uri: string, key: string, value: string | null): string {
  const parsed = parseWcUri(uri);
  if (!parsed) return uri;
  const params = new URLSearchParams(parsed.params);
  if (value === null) params.delete(key);
  else params.set(key, value);
  return `wc:${parsed.topic}@${parsed.version}?${params.toString()}`;
}

/**
 * The test cases for a wallet's deep-link handling. Cases that need a live pairing URI have a
 * null href until one exists.
 */
export function deepLinkCases(uri: string | null): DeepLinkCase[] {
  const parsed = uri ? parseWcUri(uri) : null;
  const need = (f: (u: string) => string): string | null => (uri && parsed ? f(uri) : null);
  return [
    {
      id: 'sage-valid',
      label: 'sage-wc: with the live pairing URI',
      href: need(sageLink),
      expect: 'pair',
      detail: 'Sage opens or comes to the front and shows the usual connection approval for this dApp.',
    },
    {
      id: 'wc-valid',
      label: 'wc: with the live pairing URI',
      href: need((u) => u),
      expect: 'pair',
      detail:
        'The OS hands the standard wc: link to whichever wallet claims it; if that is Sage, it shows the approval.',
    },
    {
      id: 'sage-encoded',
      label: 'sage-wc: with the URI percent-encoded',
      href: need((u) => `${SAGE_SCHEME}${encodeURIComponent(u)}`),
      expect: 'info',
      detail:
        'Some launchers encode the payload. Note whether Sage decodes it and pairs, or rejects it cleanly.',
    },
    {
      id: 'sage-repeat',
      label: 'sage-wc: burst of 5 of the same link',
      href: need(sageLink),
      expect: 'collapse',
      burst: 5,
      detail: 'Repeated links collapse into one approval; Sage does not stack five dialogs.',
    },
    {
      id: 'sage-expired',
      label: 'sage-wc: with an expired pairing URI',
      href: need((u) =>
        sageLink(withParam(u, 'expiryTimestamp', String(Math.floor(Date.now() / 1000) - 3600))),
      ),
      expect: 'reject',
      detail: 'Sage reports that the pairing has expired and does not pair.',
    },
    {
      id: 'sage-no-symkey',
      label: 'sage-wc: with symKey removed',
      href: need((u) => sageLink(withParam(u, 'symKey', null))),
      expect: 'reject',
      detail: 'Malformed pairing URI: rejected with an error, nothing pairs.',
    },
    {
      id: 'sage-v1',
      label: 'sage-wc: with a v1 (@1) URI',
      href: need((u) => sageLink(u.replace(/@\d+\?/, '@1?'))),
      expect: 'reject',
      detail: 'WalletConnect v1 is not supported: rejected with an error.',
    },
    {
      id: 'sage-https',
      label: 'sage-wc: wrapping an https URL',
      href: `${SAGE_SCHEME}https://example.com/`,
      expect: 'reject',
      detail: 'Not a wc: URI: Sage opens nothing (or shows an error) and never navigates anywhere.',
    },
    {
      id: 'sage-garbage',
      label: 'sage-wc: with garbage',
      href: `${SAGE_SCHEME}wc:not-a-pairing-uri`,
      expect: 'reject',
      detail: 'Malformed: rejected without a pairing attempt.',
    },
    {
      id: 'sage-empty',
      label: 'sage-wc: with nothing after it',
      href: SAGE_SCHEME,
      expect: 'reject',
      detail: 'Sage may come to the front, but starts no pairing.',
    },
  ];
}
