import { describe, expect, it } from 'vitest';
import { PROFILES } from '.';
import { SAGE_METHODS } from './sage';

// Sage's WalletConnect commands as of xch-dev/sage 7f7dfe5 (src/walletconnect/commands.ts).
const SAGE_COMMANDS = [
  'chip0002_chainId',
  'chip0002_connect',
  'chip0002_getPublicKeys',
  'chip0002_filterUnlockedCoins',
  'chip0002_getAssetCoins',
  'chip0002_getAssetBalance',
  'chip0002_signCoinSpends',
  'chip0002_signMessage',
  'chip0002_sendTransaction',
  'chia_takeOffer',
  'chia_createPartialOffer',
  'chia_importOffer',
  'chia_createOffer',
  'chia_cancelOffer',
  'chia_getAllOffers',
  'chia_getOfferRecord',
  'chia_getNfts',
  'chia_getWalletBalances',
  'chia_send',
  'chia_bulkMintNfts',
  'chia_getAddress',
  'chia_signMessageByAddress',
  'chia_resolveHandle',
  'chia_getHandle',
  'chia_getOwnedHandles',
  'chia_getContacts',
  'chia_addContact',
  'chia_updateCat',
];

describe('method catalog', () => {
  it('covers every Sage command', () => {
    expect(SAGE_METHODS.map((m) => m.method).sort()).toEqual([...SAGE_COMMANDS].sort());
  });

  it.each(PROFILES)('$name has unique methods with JSON-serializable params', (p) => {
    const names = p.methods.map((m) => m.method);
    expect(new Set(names).size).toBe(names.length);
    for (const m of p.methods) expect(() => JSON.stringify(m.params)).not.toThrow();
  });

  it('accepts a well-formed Sage answer and refuses a malformed one', () => {
    const getAddress = SAGE_METHODS.find((m) => m.method === 'chia_getAddress');
    expect(getAddress?.result?.safeParse({ address: 'xch1' }).success).toBe(true);
    expect(getAddress?.result?.safeParse({ addr: 'xch1' }).success).toBe(false);
    expect(getAddress?.capture?.({ address: 'xch1' })).toEqual({ address: 'xch1' });
  });
});
