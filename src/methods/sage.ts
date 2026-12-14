// Sage's WalletConnect commands, mirroring xch-dev/sage src/walletconnect/commands.ts.
// Result schemas are loose objects: they check the fields Sage documents and allow extras.
import { z } from 'zod';
import type { MethodSpec, WalletProfile } from './types';

const amount = z.union([z.number(), z.string()]);
const str = z.string();
const nstr = z.string().nullable();

const coin = z.looseObject({ parent_coin_info: str, puzzle_hash: str, amount });

const nft = z.looseObject({
  launcherId: str,
  collectionId: nstr,
  name: nstr,
  coinId: str,
  address: str,
  royaltyAddress: str,
  royaltyTenThousandths: z.number(),
  dataUris: z.array(str),
  metadataUris: z.array(str),
  licenseUris: z.array(str),
});

const handleRecord = z.looseObject({
  handle: str,
  handleHash: str,
  address: str,
  status: z.enum(['verified', 'changed']),
  verification: z.enum(['verified', 'outdated', 'unverified', 'stale', 'expired']),
  ownerLauncherId: str,
  resolvedLauncherId: str,
  expiration: z.number(),
});

const contactRecord = z.looseObject({
  name: str,
  note: nstr,
  kind: z.enum(['address', 'handle']),
  recipient: str,
  handle: nstr,
  address: nstr,
  createdAt: z.number(),
  updatedAt: z.number(),
});

const offerAsset = z.looseObject({
  assetId: nstr,
  kind: z.enum(['token', 'nft', 'did', 'option']),
  precision: z.number(),
  amount: str,
  royalty: str,
});

const offerRecord = z.looseObject({
  id: str,
  kind: z.enum(['normal', 'partial']),
  status: z.enum(['pending', 'active', 'completed', 'cancelled', 'expired']),
  creationTimestamp: z.number(),
  expirationHeight: z.number().nullable(),
  expirationTimestamp: z.number().nullable(),
  fee: str,
  offered: z.array(offerAsset),
  requested: z.array(offerAsset),
  partial: z.looseObject({}).nullable(),
  offer: str.optional(),
});

const empty = z.looseObject({});

const pick =
  (key: string, path: (r: Record<string, unknown>) => unknown) =>
  (r: unknown): Record<string, string> => {
    if (typeof r !== 'object' || r === null) return {};
    const v = path(r as Record<string, unknown>);
    return typeof v === 'string' && v ? { [key]: v } : {};
  };

export const SAGE_METHODS: MethodSpec[] = [
  // CHIP-0002
  {
    method: 'chip0002_chainId',
    group: 'CHIP-0002',
    kind: 'read',
    summary: 'The chain the wallet is on, e.g. "mainnet".',
    params: {},
    result: str,
  },
  {
    method: 'chip0002_connect',
    group: 'CHIP-0002',
    kind: 'read',
    summary: 'Whether the wallet is connected.',
    params: { eager: false },
    result: z.boolean(),
  },
  {
    method: 'chip0002_getPublicKeys',
    group: 'CHIP-0002',
    kind: 'read',
    summary: 'Synthetic public keys, paged.',
    params: { limit: 5, offset: 0 },
    result: z.array(str),
    capture: (r) => (Array.isArray(r) && typeof r[0] === 'string' ? { publicKey: r[0] } : {}),
  },
  {
    method: 'chip0002_filterUnlockedCoins',
    group: 'CHIP-0002',
    kind: 'read',
    summary: 'Which of the given coin ids are not locked by an offer or pending transaction.',
    params: { coinNames: ['{{coinName}}'] },
    result: z.array(str),
  },
  {
    method: 'chip0002_getAssetCoins',
    group: 'CHIP-0002',
    kind: 'read',
    summary: 'Spendable coins of an asset (type null and assetId null for XCH), with puzzles.',
    params: { type: null, assetId: null, includedLocked: false, offset: 0, limit: 10 },
    result: z.array(
      z.looseObject({
        coin,
        coinName: str,
        puzzle: str,
        confirmedBlockIndex: z.number(),
        locked: z.boolean(),
        lineageProof: z.looseObject({}).nullable(),
      }),
    ),
    capture: (r) => {
      const first: unknown = Array.isArray(r) ? r[0] : undefined;
      return pick('coinName', (c) => c['coinName'])(first);
    },
  },
  {
    method: 'chip0002_getAssetBalance',
    group: 'CHIP-0002',
    kind: 'read',
    summary: 'Confirmed and spendable balance of an asset (type null and assetId null for XCH).',
    params: { type: null, assetId: null },
    result: z.looseObject({ confirmed: str, spendable: str, spendableCoinCount: z.number() }),
  },
  {
    method: 'chip0002_signCoinSpends',
    group: 'CHIP-0002',
    kind: 'spend',
    summary: 'Sign coin spends; returns an aggregated BLS signature. Paste real coin spends to test.',
    params: { coinSpends: [], partialSign: true },
    result: str,
  },
  {
    method: 'chip0002_signMessage',
    group: 'CHIP-0002',
    kind: 'prompt',
    summary: 'Sign a message with one of the wallet’s public keys (run getPublicKeys first).',
    params: { message: 'wc-testbed signMessage check', publicKey: '{{publicKey}}' },
    result: str,
  },
  {
    method: 'chip0002_sendTransaction',
    group: 'CHIP-0002',
    kind: 'spend',
    summary: 'Broadcast a signed spend bundle. Paste a real spend bundle to test.',
    params: { spendBundle: { coin_spends: [], aggregated_signature: '0xc0' + '0'.repeat(190) } },
    result: z.looseObject({ status: z.union([z.literal(1), z.literal(2), z.literal(3)]), error: nstr }),
  },
  // Addresses and messages
  {
    method: 'chia_getAddress',
    group: 'Addresses',
    kind: 'read',
    summary: 'The wallet’s current receive address.',
    params: {},
    result: z.looseObject({ address: str }),
    capture: pick('address', (r) => r['address']),
  },
  {
    method: 'chia_signMessageByAddress',
    group: 'Addresses',
    kind: 'prompt',
    summary: 'Sign a message with the key behind an address (run getAddress first).',
    params: { message: 'wc-testbed signMessageByAddress check', address: '{{address}}' },
    result: z.looseObject({ publicKey: str, signature: str }),
  },
  // Balances and sending
  {
    method: 'chia_getWalletBalances',
    group: 'Balances',
    kind: 'read',
    summary: 'Balances of XCH and the given CATs (null for XCH; omit assetIds for everything held).',
    params: { assetIds: null },
    result: z.looseObject({
      balances: z.array(z.looseObject({ assetId: nstr, confirmed: str, spendable: str })),
    }),
  },
  {
    method: 'chia_send',
    group: 'Balances',
    kind: 'spend',
    summary: 'Send XCH (omit assetId) or a CAT. Defaults to 1 mojo to your own address.',
    params: { amount: 1, fee: 0, address: '{{address}}', memos: [] },
    result: empty,
  },
  // Offers
  {
    method: 'chia_createOffer',
    group: 'Offers',
    kind: 'spend',
    summary: 'Make an offer. assetId "" is XCH. Set a real CAT asset id to request.',
    params: {
      offerAssets: [{ assetId: '', amount: 1 }],
      requestAssets: [{ assetId: '{{catAssetId}}', amount: 1000 }],
      fee: 0,
    },
    result: z.looseObject({ id: str, offer: str }),
    capture: (r) => ({ ...pick('offerId', (o) => o['id'])(r), ...pick('offer', (o) => o['offer'])(r) }),
  },
  {
    method: 'chia_createPartialOffer',
    group: 'Offers',
    kind: 'spend',
    summary: 'Make a CHIP-0052 partial offer. Submits a transaction that locks the offered amount.',
    params: {
      offerAsset: { assetId: '', amount: 1000 },
      requestAsset: { assetId: '{{catAssetId}}', amount: 1000 },
      fee: 0,
    },
    result: z.looseObject({ id: str, offer: str, transactionId: str }),
    capture: (r) => ({ ...pick('offerId', (o) => o['id'])(r), ...pick('offer', (o) => o['offer'])(r) }),
  },
  {
    method: 'chia_takeOffer',
    group: 'Offers',
    kind: 'spend',
    summary: 'Take an offer (paste someone else’s offer1… string).',
    params: { offer: '{{offer}}', fee: 0 },
    result: z.looseObject({ id: str }),
  },
  {
    method: 'chia_importOffer',
    group: 'Offers',
    kind: 'prompt',
    summary: 'Save an offer in the wallet.',
    params: { offer: '{{offer}}' },
    result: z.looseObject({ id: str }),
  },
  {
    method: 'chia_cancelOffer',
    group: 'Offers',
    kind: 'spend',
    summary: 'Cancel an offer. offChain: true only forgets it; leave it out to spend the coins.',
    params: { id: '{{offerId}}', offChain: true },
    result: empty,
  },
  {
    method: 'chia_getAllOffers',
    group: 'Offers',
    kind: 'read',
    summary: 'The wallet’s offers, paged (asks first if includeOfferData is true).',
    params: { offset: 0, limit: 10, includeOfferData: false },
    result: z.looseObject({ offers: z.array(offerRecord), total: z.number() }),
    capture: (r) => {
      const offers = (r as { offers?: unknown } | null)?.offers;
      return pick('offerId', (o) => o['id'])(Array.isArray(offers) ? offers[0] : undefined);
    },
  },
  {
    method: 'chia_getOfferRecord',
    group: 'Offers',
    kind: 'read',
    summary: 'One offer by its 32-byte hex id.',
    params: { id: '{{offerId}}', includeOfferData: false },
    result: offerRecord,
  },
  // NFTs
  {
    method: 'chia_getNfts',
    group: 'NFTs',
    kind: 'read',
    summary: 'The wallet’s NFTs, paged.',
    params: { limit: 10, offset: 0 },
    result: z.looseObject({ nfts: z.array(nft) }),
  },
  {
    method: 'chia_bulkMintNfts',
    group: 'NFTs',
    kind: 'spend',
    summary: 'Mint NFTs from a DID you own.',
    params: {
      did: '{{did}}',
      nfts: [{ dataUris: ['https://example.com/nft.png'], dataHash: '0'.repeat(64) }],
      fee: 0,
    },
    result: z.looseObject({ nftIds: z.array(str) }),
  },
  // XCHandles
  {
    method: 'chia_resolveHandle',
    group: 'XCHandles',
    kind: 'read',
    summary: 'Resolve a handle to a verified address.',
    params: { handle: '{{handle}}' },
    result: handleRecord,
  },
  {
    method: 'chia_getHandle',
    group: 'XCHandles',
    kind: 'read',
    summary: 'A handle with its registry slot and any pending transfer.',
    params: { handle: '{{handle}}' },
    result: z.looseObject({
      handle: handleRecord,
      slot: z.looseObject({}),
      pendingTransferStatus: z.enum(['none', 'verified', 'unverified', 'unavailable']),
      pendingTransfer: z.looseObject({}).nullable(),
    }),
  },
  {
    method: 'chia_getOwnedHandles',
    group: 'XCHandles',
    kind: 'read',
    summary: 'Verified handles owned by this wallet.',
    params: { limit: 10, offset: 0 },
    result: z.looseObject({ handles: z.array(handleRecord), total: z.number() }),
  },
  // Contacts and CAT metadata
  {
    method: 'chia_getContacts',
    group: 'Contacts',
    kind: 'prompt',
    summary: 'The address book, paged. The wallet asks before sharing.',
    params: { limit: 10, offset: 0 },
    result: z.looseObject({ contacts: z.array(contactRecord), total: z.number() }),
  },
  {
    method: 'chia_addContact',
    group: 'Contacts',
    kind: 'prompt',
    summary: 'Suggest a contact; the user reviews it before it is saved.',
    params: { name: 'wc-testbed', recipient: '{{address}}', note: 'Added by wc-testbed' },
    result: contactRecord,
  },
  {
    method: 'chia_updateCat',
    group: 'Contacts',
    kind: 'prompt',
    summary: 'Suggest a name, ticker, icon or description for a CAT the wallet holds.',
    params: { assetId: '{{catAssetId}}', name: 'Test token', ticker: 'TEST' },
    result: empty,
  },
];

export const SAGE_PROFILE: WalletProfile = {
  id: 'sage',
  name: 'Sage',
  description: 'xch-dev/sage: CHIP-0002 plus Sage’s chia_* methods.',
  chains: ['chia:mainnet', 'chia:testnet'],
  methods: SAGE_METHODS,
  wrapsResults: false,
  injectFingerprint: false,
};
