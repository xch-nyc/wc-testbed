// The Chia reference wallet (chia-blockchain-gui) over WalletConnect, mirroring the method list and
// request shapes in Chia-Network/walletconnect-rpcs-dapp. Every request carries the session's
// fingerprint, and results come back wrapped as `{ data }` or `{ error }`.
import { z } from 'zod';
import type { MethodSpec, WalletProfile } from './types';

const any = z.unknown();
const ok = z.looseObject({ success: z.literal(true) });

const m = (
  method: string,
  group: string,
  kind: MethodSpec['kind'],
  summary: string,
  params: unknown,
  result: z.ZodType = any,
  capture?: MethodSpec['capture'],
): MethodSpec => ({ method, group, kind, summary, params, result, ...(capture ? { capture } : {}) });

const captureString = (key: string) => (r: unknown) =>
  typeof r === 'string' && r ? { [key]: r } : ({} as Record<string, string>);

export const REFERENCE_METHODS: MethodSpec[] = [
  m('chia_logIn', 'Session', 'read', 'Log in to the key with this fingerprint.', {
    fingerprint: '{{fingerprint}}',
  }),
  m('chia_getSyncStatus', 'Session', 'read', 'Whether the wallet is synced.', {}, ok),
  m('chia_getWallets', 'Wallets', 'read', 'Every wallet (XCH, CAT, NFT, DID...) under the key.', {
    includeData: true,
  }),
  m('chia_getWalletBalance', 'Wallets', 'read', 'Balance of one wallet (1 is XCH).', { walletId: 1 }),
  m(
    'chia_getCurrentAddress',
    'Addresses',
    'read',
    'Current receive address of a wallet.',
    { walletId: 1 },
    z.string(),
    captureString('address'),
  ),
  m('chia_getNextAddress', 'Addresses', 'read', 'Derive a new receive address.', {
    walletId: 1,
    newAddress: true,
  }),
  m('chia_getWalletAddresses', 'Addresses', 'read', 'Derived addresses per fingerprint.', {
    index: 0,
    count: 5,
  }),
  m('chia_getTransaction', 'Transactions', 'read', 'One transaction by id.', {
    transactionId: '{{transactionId}}',
  }),
  m('chia_sendTransaction', 'Transactions', 'spend', 'Send XCH from wallet 1.', {
    walletId: 1,
    amount: 1,
    fee: 0,
    address: '{{address}}',
    memos: [],
    waitForConfirmation: false,
  }),
  m('chia_signMessageById', 'Signing', 'prompt', 'Sign a message with a DID or NFT id.', {
    message: 'wc-testbed signMessageById check',
    id: '{{did}}',
  }),
  m('chia_signMessageByAddress', 'Signing', 'prompt', 'Sign a message with the key behind an address.', {
    message: 'wc-testbed signMessageByAddress check',
    address: '{{address}}',
  }),
  m('chia_verifySignature', 'Signing', 'read', 'Verify a signature.', {
    message: 'wc-testbed signMessageByAddress check',
    pubkey: '{{publicKey}}',
    signature: '{{signature}}',
    address: '{{address}}',
  }),
  m('chia_getAllOffers', 'Offers', 'read', 'Offers, paged by start and end.', {
    start: 0,
    end: 10,
    includeMyOffers: true,
    includeTakenOffers: true,
  }),
  m('chia_getOffersCount', 'Offers', 'read', 'How many offers there are.', {}),
  m(
    'chia_createOfferForIds',
    'Offers',
    'spend',
    'Make an offer: wallet id to amount (negative is offered).',
    {
      offer: { '1': -1, '{{catWalletId}}': 1000 },
      driverDict: {},
      validateOnly: false,
    },
  ),
  m('chia_cancelOffer', 'Offers', 'spend', 'Cancel an offer by trade id.', {
    tradeId: '{{offerId}}',
    secure: false,
    fee: 0,
  }),
  m('chia_checkOfferValidity', 'Offers', 'read', 'Whether an offer can still be taken.', {
    offerData: '{{offer}}',
  }),
  m('chia_takeOffer', 'Offers', 'spend', 'Take an offer.', { offer: '{{offer}}', fee: 0 }),
  m('chia_getOfferSummary', 'Offers', 'read', 'What an offer gives and asks.', { offerData: '{{offer}}' }),
  m('chia_getOfferData', 'Offers', 'read', 'An offer’s string and trade record.', { offerId: '{{offerId}}' }),
  m('chia_getOfferRecord', 'Offers', 'read', 'An offer’s trade record.', { offerId: '{{offerId}}' }),
  m('chia_createNewCATWallet', 'CATs', 'spend', 'Issue a new CAT.', { amount: 1000, fee: 0 }),
  m('chia_getCATWalletInfo', 'CATs', 'read', 'The wallet id and name for a CAT.', {
    assetId: '{{catAssetId}}',
  }),
  m('chia_getCATAssetId', 'CATs', 'read', 'The asset id of a CAT wallet.', { walletId: '{{catWalletId}}' }),
  m('chia_spendCAT', 'CATs', 'spend', 'Send a CAT.', {
    walletId: '{{catWalletId}}',
    address: '{{address}}',
    amount: 1,
    fee: 0,
    memos: [],
  }),
  m('chia_addCATToken', 'CATs', 'prompt', 'Add a CAT to the wallet by asset id.', {
    assetId: '{{catAssetId}}',
    name: 'Test token',
  }),
  m('chia_getNFTs', 'NFTs', 'read', 'NFTs in the given NFT wallets.', {
    walletIds: ['{{nftWalletId}}'],
    num: 10,
    startIndex: 0,
  }),
  m('chia_getNFTInfo', 'NFTs', 'read', 'One NFT by coin id.', { coinId: '{{nftId}}' }),
  m('chia_getNFTsCount', 'NFTs', 'read', 'How many NFTs each wallet holds.', {
    walletIds: ['{{nftWalletId}}'],
  }),
  m('chia_mintNFT', 'NFTs', 'spend', 'Mint an NFT.', {
    walletId: '{{nftWalletId}}',
    royaltyAddress: '{{address}}',
    royaltyPercentage: 0,
    targetAddress: '{{address}}',
    uris: ['https://example.com/nft.png'],
    hash: '0'.repeat(64),
    metaUris: [],
    metaHash: '',
    licenseUris: [],
    licenseHash: '',
    editionNumber: 1,
    editionCount: 1,
    didId: '{{did}}',
    fee: 0,
  }),
  m('chia_transferNFT', 'NFTs', 'spend', 'Send an NFT.', {
    walletId: '{{nftWalletId}}',
    nftCoinIds: ['{{nftId}}'],
    targetAddress: '{{address}}',
    fee: 0,
  }),
  m('chia_setNFTDID', 'NFTs', 'spend', 'Assign an NFT to a DID.', {
    walletId: '{{nftWalletId}}',
    nftLauncherId: '{{nftId}}',
    nftCoinIds: ['{{nftId}}'],
    did: '{{did}}',
    fee: 0,
  }),
  m('chia_getNFTWalletsWithDIDs', 'NFTs', 'read', 'NFT wallets and the DIDs they belong to.', {}),
  m('chia_createNewDIDWallet', 'DIDs', 'spend', 'Create a DID.', {
    amount: 1,
    fee: 0,
    backupDids: [],
    numOfBackupIdsNeeded: 0,
  }),
  m('chia_setDIDName', 'DIDs', 'prompt', 'Name a DID wallet.', {
    walletId: '{{didWalletId}}',
    name: 'wc-testbed',
  }),
];

export const REFERENCE_PROFILE: WalletProfile = {
  id: 'reference',
  name: 'Chia reference wallet',
  description: 'chia-blockchain-gui: chia_* commands, fingerprint in params, results wrapped in { data }.',
  chains: ['chia:mainnet', 'chia:testnet'],
  methods: REFERENCE_METHODS,
  wrapsResults: true,
  injectFingerprint: true,
};
