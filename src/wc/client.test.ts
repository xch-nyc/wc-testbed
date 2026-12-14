import { describe, expect, it } from 'vitest';
import { grantedMethods, proposalNamespaces, relayError, sessionFingerprint } from './client';

const base = { chains: ['chia:mainnet'], methods: ['a', 'b'], events: [] };

describe('proposalNamespaces', () => {
  it('sends everything optional by default', () => {
    expect(proposalNamespaces({ ...base, mode: 'optional' })).toEqual({
      requiredNamespaces: {},
      optionalNamespaces: { chia: { chains: ['chia:mainnet'], methods: ['a', 'b'], events: [] } },
    });
  });

  it('requires everything in legacy mode', () => {
    const ns = proposalNamespaces({ ...base, mode: 'required' });
    expect(ns.requiredNamespaces['chia']?.methods).toEqual(['a', 'b']);
    expect(ns.optionalNamespaces).toEqual({});
  });

  it('splits by the required list', () => {
    const ns = proposalNamespaces({ ...base, mode: 'split', requiredMethods: ['b'] });
    expect(ns.requiredNamespaces['chia']?.methods).toEqual(['b']);
    expect(ns.optionalNamespaces['chia']?.methods).toEqual(['a']);
  });
});

describe('session helpers', () => {
  const session = { namespaces: { chia: { accounts: ['chia:mainnet:1234'], methods: ['x'], events: [] } } };
  it('reads the fingerprint and methods', () => {
    expect(sessionFingerprint(session)).toBe('1234');
    expect(grantedMethods(session)).toEqual(['x']);
    expect(grantedMethods({ namespaces: {} })).toEqual([]);
  });
});

describe('relayError', () => {
  it('explains an origin that is not allowlisted', () => {
    expect(relayError(new Error('Origin not allowed'), 'https://x.test', 'pid').message).toMatch(
      /https:\/\/x\.test.*allowed domains.*pid/,
    );
  });
  it('passes other errors through', () => {
    expect(relayError('socket hang up', 'o', 'p').message).toBe('WalletConnect relay error: socket hang up');
  });
});
