# WalletConnect Testbed

A dApp-side test panel for Chia wallets that speak WalletConnect v2: [Sage](https://github.com/xch-dev/sage),
the Chia reference wallet, and prototype wallets. Pair a wallet, fire every method it should support, see the
raw request and response, and get a pass/fail checklist you can paste into an issue.

Live at **https://wc-testbed.xch.nyc**. It's a static site with no backend.

## What it does

- **Pairing**: QR code, copy URI, and one-click **Open in Sage** (`sage-wc:`) and **Open in wallet** (`wc:`)
  links. You choose the chain (`chia:mainnet` or `chia:testnet`), which methods to propose, and how to propose
  them:
  - _All optional_, as modern WalletConnect clients do. Sage approves only the methods it implements, so the
    session shows what it really supports.
  - _All required_, as older dApps do.
  - _Split_: you tick which methods are required.
- **Session**: peer metadata, accounts, fingerprint, granted vs proposed methods (and any granted without being
  asked), expiry, ping, relay socket restart, disconnect, and the raw session.
- **Methods**: every method for the chosen profile, grouped and tagged `read` / `prompt` / `spend`. Each one has
  editable JSON params, a Send button, the raw request and response, timing, and a check of the result against
  the shape the wallet documents. Verdicts are pass, fail (wrong shape), error, rejected by user, or not
  granted, and you can override them by hand. **Run all granted read methods** sweeps the safe ones.
- **Variables**: `{{address}}`, `{{publicKey}}`, `{{offerId}}` and similar placeholders in params. Some are
  captured from results (for example, `chia_getAddress` fills `address`), and the session fingerprint fills
  `fingerprint`.
- **Deep links** (for [xch-dev/sage#1093](https://github.com/xch-dev/sage/issues/1093)): valid `sage-wc:`/`wc:`
  links, a percent-encoded link, a burst of repeats (should collapse), and expired, malformed, v1, non-`wc` and
  empty links (should be rejected). You record what the wallet did for each.
- **Report**: a Markdown summary of the run (wallet, methods, deep links) to paste into an issue or PR.
- **Log**: every request, response and WalletConnect event (`session_update`, `session_delete`, …).

Results, params and variables are kept in `localStorage`, so a reload doesn't lose a run.

### Wallet profiles

| Profile               | Methods                                                                                                                                                    | Notes                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Sage                  | `chip0002_*` and Sage's `chia_*`, mirrored from [`src/walletconnect/commands.ts`](https://github.com/xch-dev/sage/blob/main/src/walletconnect/commands.ts) | Results are checked against Sage's documented shapes.                                         |
| Chia reference wallet | The `chia_*` commands from [walletconnect-rpcs-dapp](https://github.com/Chia-Network/walletconnect-rpcs-dapp)                                              | `fingerprint` is added to every request; results are unwrapped from `{ data }` / `{ error }`. |

Prototype wallets can add their own method names under **Setup → Extra methods**. To add a method to a profile
for good, edit `src/methods/sage.ts` or `src/methods/reference.ts` (and the Sage list in
`src/methods/methods.test.ts`, which pins coverage to Sage's command list).

## Reown key

WalletConnect needs a Reown project id ("Reown key"). Reown is the company formerly called WalletConnect, and
the testbed has no affiliation with it. Each visitor brings their own key:
**Connect a wallet** asks for one on the page and keeps it in that browser's `localStorage`. With your own key
you can test your own account and watch the configuration in Reown's dashboard. To get one:

1. Create a project at https://dashboard.reown.com (type: _App_ / dApp).
2. Add the origin you open the testbed from to the project's allowed domains, e.g. `https://wc-testbed.xch.nyc`
   (or `http://localhost:5173` for local dev).
3. Paste the project id into **Connect a wallet**. **Change** next to the key swaps it later.

If the origin isn't allowed, the relay refuses the connection and the page says so, naming the origin and key
to fix.

A site-wide default key is optional: build with `VITE_WC_PROJECT_ID` (locally in `.env.local`, in CI as the
repository variable `VITE_WC_PROJECT_ID`). Visitors then start with that key and can still use their own. That
default project's allowed domains must include `https://wc-testbed.xch.nyc`.

## Develop

Requires Node 22 (see `.nvmrc`).

```sh
npm ci
cp .env.example .env.local   # optional: a default VITE_WC_PROJECT_ID
npm run dev                  # http://localhost:5173
```

| Script              | What it does                                                        |
| ------------------- | ------------------------------------------------------------------- |
| `npm run check`     | typecheck + lint + format check + tests (what CI runs)              |
| `npm run typecheck` | `tsc -b` with strict settings                                       |
| `npm run lint`      | ESLint (typescript-eslint strict-type-checked), no warnings allowed |
| `npm run format`    | Prettier write                                                      |
| `npm test`          | Vitest                                                              |
| `npm run build`     | Static build into `dist/`                                           |

TypeScript runs with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and friends; see
`tsconfig.app.json`.

## Deploy

The site is plain static files (`dist/`), served by Cloudflare Workers static assets (see `wrangler.jsonc`) on
the custom domain `wc-testbed.xch.nyc`.

### Automatically (CI)

`.github/workflows/deploy.yml` runs on every push to `main`. It runs the full check, builds, and deploys with
Wrangler. To turn it on, add to the repository:

| Kind     | Name                    | Value                                                                                                                                                         |
| -------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secret   | `CLOUDFLARE_API_TOKEN`  | A Cloudflare API token with _Account → Workers Scripts: Edit_, plus _Zone → Workers Routes: Edit_ and _Zone → DNS: Edit_ on `xch.nyc` (for the custom domain) |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account id                                                                                                                                     |
| Variable | `VITE_WC_PROJECT_ID`    | Optional default Reown key; without it visitors enter their own                                                                                               |

Until the token is set, the deploy step is skipped with a notice, and the workflow stays green.

### By hand

```sh
npx wrangler login
npm run deploy   # build + wrangler deploy (VITE_WC_PROJECT_ID=... for a default key)
```

The first deploy creates the Worker `wc-testbed` and attaches `wc-testbed.xch.nyc` as a custom domain. That
needs the `xch.nyc` zone in the same Cloudflare account. It also works on any static host (Pages, Netlify,
S3…): serve `dist/` and add that origin to the Reown allowlist.

## Credits

The WalletConnect client (relay-refusal handling, session helpers) is adapted from TimberSwap's Sage
integration. The method lists and shapes come from Sage and Chia-Network/walletconnect-rpcs-dapp.

Apache-2.0.
