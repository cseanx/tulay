# Partner setup — the missing keys, step by step

This is the “teach me” guide for the three accounts we do not have yet. Do these in order. Every command runs from `apps/web`.

> **Never paste a secret into chat, a GitHub issue, or the repo.** Put it in `apps/web/.env.local`, which is gitignored. The example file is `apps/web/.env.example`.

---

## 0. Before you start

```bash
cd apps/web
cp .env.example .env.local
```

The app is live-testnet only. Missing credentials are reported as errors and on `/status`; use `npm run check:env` to validate the host setup.

---

## 1. Trustless Work — the escrow API key

### Create the key

1. Open the **Trustless Work BackOffice**: <https://backoffice.trustlesswork.com/>
2. Sign up or sign in.
3. Find **API Keys** and create a key for **testnet**.
4. Use the **V2 beta** API. The code is wired for `https://beta.api.trustlesswork.com`.
5. Copy the key once. It will not be shown again.

### Add it

In `apps/web/.env.local`:

```bash
TRUSTLESS_WORK_API_KEY=your_key_here
TRUSTLESS_WORK_API_URL=https://beta.api.trustlesswork.com
```

### Verify it

```bash
npm run check:trustless
```

Success looks like:

```text
Trustless Work base URL: https://beta.api.trustlesswork.com
V2 API key works.
Visible escrows in this page: 0
```

If it fails:

| Error | Meaning | Fix |
|---|---|---|
| 401 / unauthorized | Wrong or revoked key | Generate a new key in the BackOffice |
| 404 / shape error | V1 key or wrong host | Use a V2 key and `beta.api.trustlesswork.com` |
| 403 | Key lacks the role | Ask Trustless Work to enable the integration role |

### Confirmed V2 constraints

We tested the live V2 deploy. The API rejected the original `C...` mapping with:

```text
roles.approvers must be a valid Stellar address (G... 56 chars);
roles.releaseSigners must be a valid Stellar address (G... 56 chars)
```

It also rejected a dispute resolver that overlapped the approver, and a receiver without a funded account and USDC trustline. The working configuration is:

| Role | Address |
|---|---|
| approver / releaseSigner | platform `G...` (`GBZX…AIXNYVK`) |
| serviceProvider / milestone receiver | funded recipient `G...` with USDC trustline (`GC5V…W26V`) |
| admin | distinct `G...` (`GBABI…MNTJG`) |
| disputeResolver | distinct `G...` (`GAPFAY…MNT6C`) |

The platform `G...` relayer signs and submits the release and the TulayBridge receipt in this testnet build. Live remittance API calls are protected by the stage access code (`TULAY_STAGE_ACCESS_CODE`). The live deploy check is:

```bash
npm run check:escrow
```

The full live flow has been exercised:

| Step | Transaction |
|---|---|
| Fund 15 USDC | [tx `11bff290…9aad4e`](https://stellar.expert/explorer/testnet/tx/11bff29011044d6f3939eb3f4aeff5e932d42724afc6830ecc28839ffb9aad4e) |
| Approve milestone 1 | [tx `1d899226…0aba1c`](https://stellar.expert/explorer/testnet/tx/1d8992266f257b482c4bf1fb5de875c7e20e482880b5993d7d1d5653040aba1c) |
| Release milestone 1 | [tx `ca889cb2…238a12`](https://stellar.expert/explorer/testnet/tx/ca889cb2610cbdc243c88f68ad3a8ba5467ae096821abf6d7391bc93b1238a12) |

The recipient received **9.97 USDC** after the 0.3% fee; **5 USDC remains** in the escrow for milestone 2.

Run the full flow with:

```bash
npm run check:fund-release
```

Ask Trustless Work only this follow-up:

> V2 beta rejects a `C...` smart account in `roles.approvers`/`releaseSigners`. Is a future V2 release expected to support contract-account roles, or should integrators keep a `G...` release signer with a passkey/relayer gate?

---

## 2. Gaian — QR Ph sandbox keys and on-chain Stellar settlement

### Create the keys

1. Open the **Gaian Client Admin portal**: <https://client-admin.gaian.network/>
2. Sign in with Google or a username/password.
3. Open **API Keys**.
4. Click **Create API Key**, label it `tulay-sandbox`, and confirm.
5. Copy **both** values immediately: the public key (`X-Gaian-Key`) and the signing secret. They are shown only once.

### Add them

```bash
GAIAN_API_KEY=your_public_key
GAIAN_API_SECRET=your_signing_secret
GAIAN_ENV=sandbox
GAIAN_SETTLEMENT_MODE=onchain
GAIAN_STELLAR_CHAIN_ID=148
GAIAN_DEFAULT_CORRIDOR=PH
GAIAN_COUNTRY=PH
GAIAN_SETTLEMENT_CURRENCY=USDC
STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
```

The payer (`STELLAR_PLATFORM_SECRET` / `STELLAR_PLATFORM_ADDRESS`) must hold testnet USDC and enough XLM for fees. It is the `fromAddress` on every quote and it signs the encoded Stellar payment.

**Corridors:** `PH` (QR Ph, live), `VN` (VietQR), `TH` (PromptPay) and `BR` (Pix) are typed in `apps/web/lib/format.ts`. The quote and settle routes accept `country`, default to `GAIAN_DEFAULT_CORRIDOR`, and pass it into `parseQr` / `quote`. `placePrefundedOrder` only accepts a `quoteId` in the Gaian SDK; the market is already bound by the quote.

### Create the Gaian user

```bash
npm run bootstrap:gaian
```

It will:

- reuse `GAIAN_USER_ID` when present, or create one user,
- show the per-market KYC status,
- try to read the prefund balance,
- print a hosted KYC link only if PH is not already approved.

Copy the printed user ID into `.env.local` if it created a new one:

```bash
GAIAN_USER_ID=the_printed_id
```

**Current sandbox status:** PH KYC is **APPROVED** across all markets. No new KYC link is needed.

### Run the on-chain flow

No prefund is needed. Gaian’s standard flow supports Stellar with `chainId: 148`, `settlementCurrency: "USDC"` and a `G...` payer:

```text
parseQr(qrString)
  → quote({ chainId: 148, settlementCurrency: "USDC", fromAddress: <platform G...> })
  → placeOrder({ quoteId })           // returns depositAddress, memo, encodedTransaction
  → sign the Stellar USDC payment with the platform key
  → submit to Horizon
  → verifyOrder({ orderId, transactionHash })
  → getOrderStatus({ orderId })       // processing → completed
```

The app implements exactly this in `apps/web/lib/gaian.ts`; the API route `POST /api/remittance/settle-qr` calls `settleQr()` and the server signs with `STELLAR_PLATFORM_SECRET`. The quote is single-use and expires in about 120 seconds, so quote and pay in one request.

**Live sandbox proof (9 Dec 2026):**

| Item | Result |
|---|---|
| QR | PH / QR Ph / GCash / InstaPay |
| Amount | ₱1,000 |
| Settlement | **15.9631354 USDC** |
| FX rate | **63.5840 PHP/USDC** |
| Quote ID | `fa4524b1-61a6-41bb-9cee-b8a03082e808` |
| Order ID | `f35f855d-82f3-40f8-be1c-e4c0e966e725` |
| Gaian deposit address | `GCE3JK7N6WXBDEHGL3NCNPWAW7CWKFTZRIBQG4BFPHXAS6WIST2PWRUD` |
| Memo | `e4c0e966e725` |
| Payment tx | [`860a7b0c…d494c`](https://stellar.expert/explorer/testnet/tx/860a7b0cbea3544d726a42a87ca8fe1699616c96d919f5390795739d5dad494c) |
| Verify | `verified` — “verified and dispatched” |
| Order status | `processing` → **`completed`** |

> **Prefund is optional.** It is useful only if you want to pay PHP from a tenant balance without an on-chain transfer. It is a per-tenant billing model that Gaian must enable; it is not a self-serve toggle. The app keeps `GAIAN_SETTLEMENT_MODE=prefund` as a fallback, but the default and the proven path is `onchain`.

**Route proof:** `POST /api/remittance/settle-qr` ran the same flow for ₱100 → **1.8086311 USDC** (order `e0b352c8-beba-4989-acab-a3a7d42516d3`, payment [`ec5cca13…da1373`](https://stellar.expert/explorer/testnet/tx/ec5cca130498fcc7e0c89581c40c1385298e530d9278eaa38b768bd655da1373)). It returned `ok: true`, status `completed`.

Gaian reuses a shared deposit address in sandbox; the `memo` identifies the order. Always use the `depositAddress` and `memo` returned for that order, never hardcoded values.

The platform secret is **server-side only**. For production, replace the hot key with a relayer or an HSM-backed signer; do not ship `STELLAR_PLATFORM_SECRET` to the browser.

---

## 3. Fystack — MPC wallet and the Stellar probe

### Choose an auth scheme

Fystack supports two request-signing schemes. Both work in this app.

| | HMAC secret | Ed25519 client key pair |
|---|---|---|
| Dashboard | Create a key without a public key | Choose **Client Key Pair** and paste a public key |
| App env | `FYSTACK_API_KEY` + `FYSTACK_API_SECRET` | `FYSTACK_API_KEY` + `FYSTACK_PRIVATE_KEY_PATH` |
| Best for | Quick sandbox testing | Fystack’s recommended setup |

### Create the key

1. Open **Fystack**: <https://app.fystack.io/>
2. Sign up and create/enter a workspace.
3. Open **API Keys**: <https://app.fystack.io/api-key>
4. Create the key using your chosen scheme.
5. Note the **workspace ID** in the dashboard.

#### HMAC

Copy the `api_secret` shown once and add:

```bash
FYSTACK_API_KEY=your_key
FYSTACK_API_SECRET=your_secret
FYSTACK_WORKSPACE_ID=your_workspace_id
FYSTACK_WALLET_ID=your_stellar_mpc_wallet_id
FYSTACK_ENV=sandbox
```

#### Ed25519

Generate a key pair. OpenSSL ships with Git for Windows, so in PowerShell:

```powershell
& "C:\Program Files\Git\usr\bin\openssl.exe" genpkey -algorithm ed25519 -out fystack-private.pem
& "C:\Program Files\Git\usr\bin\openssl.exe" pkey -in fystack-private.pem -pubout -out fystack-public.pem
Get-Content fystack-public.pem
```

Paste the **public** PEM into Fystack. Keep the private PEM outside the repo, for example:

```text
C:\Users\sean\.config\fystack\fystack-private.pem
```

Then add:

```bash
FYSTACK_API_KEY=your_key
FYSTACK_PRIVATE_KEY_PATH=C:\Users\sean\.config\fystack\fystack-private.pem
FYSTACK_WORKSPACE_ID=your_workspace_id
FYSTACK_WALLET_ID=your_stellar_mpc_wallet_id
FYSTACK_ENV=sandbox
```

For a Vercel deployment, put the private PEM in `FYSTACK_PRIVATE_KEY_PEM` instead; the app replaces `\n` escapes and never sends it to the browser.

### Run the probe

```bash
npm run probe:fystack
```

It creates an MPC wallet, waits for it, prints every asset/network, and explicitly says whether a Stellar/XLM asset exists. To check the existing treasury instead of creating a wallet, set `FYSTACK_WALLET_ID` and run:

```bash
npm run check:fystack-treasury
```

It prints the Stellar USDC address, balance and `MPC_VERIFIED` / `LIQUIDITY_SHORTFALL` custody status used by the milestone release route.

If it returns **`401 API key not found`**, the value in `FYSTACK_API_KEY` is usually the key’s UUID/list ID, not the API key itself, or the key belongs to a different deployment. The sandbox is **`enterprise-sandbox.fystack.io`**, not `app.fystack.io`. Create a **sandbox** key, copy the actual API key value, and retry. If it returns **`Invalid access sign`**, the private key does not match the public key registered on the key; recreate the key with the matching public PEM.

**Confirmed result:** the sandbox created a Stellar Testnet MPC wallet:

```text
Wallet ID: 9c63178b-aba7-4de1-a560-126c017107b6
Stellar address: GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC
Stellar network: Stellar Testnet (chain_id 1002)
```

The wallet first exposed XLM only. To activate USDC:

1. Fund the Stellar address with XLM (Friendbot works on testnet) so the account exists.
2. Add the whitelisted Stellar USDC asset:
   ```bash
   npm run fystack:add-usdc
   ```
   Asset ID: `e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b` (address `GBBD47…:USDC`, 7 decimals).
3. Re-run `npm run fystack:add-usdc` after the account is funded; `asset_opt_in_status` should become `active`.
4. Verify the trustline on Horizon. The wallet then received **9.97 USDC** from the live escrow `CAEZX…`.

If the asset catalog in a new workspace does not show Stellar USDC, use the asset request flow or contact Fystack support:

- **If it finds no Stellar:** do not claim Fystack holds Stellar USDC. Keep the platform-treasury settlement leg and label it. Send the output to Fystack support and ask:

> We’re building a Stellar USDC remittance demo. The TypeScript SDK (`@fystack/sdk 0.2.0`) exposes EVM, Bitcoin, Solana and Tron address types. Does the hosted platform support Stellar MPC wallets and USDC on Stellar? If yes, what network id and withdrawal parameters should we use? If no, is there a recommended Stellar settlement pattern?

### Why this matters

The PDF architecture assumes a “Fystack MPC treasury” that reconciles the Stellar release. The sandbox now confirms Fystack can hold Stellar USDC: the MPC wallet has an active USDC trustline and received 9.97 USDC from the live escrow `CAEZX…`. Keep the probe for new workspaces, because assets and networks are workspace-scoped.

---

## 4. OpenZeppelin Smart Account Kit — no signup

We chose **OpenZeppelin Smart Account Kit** for the sender wallet. The testnet defaults are already in `apps/web/.env.example`:

| Variable | Testnet default |
|---|---|
| `NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH` | `c514d35e…` (stellar-accounts v0.8.0) |
| `NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS` | `CC7EKIHQ…` |
| `NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL` | `https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev` |

The public relayer proxy sponsors fees. The browser runs the WebAuthn ceremony; no relayer secret is exposed.

To test the live smart account, run `npm run check:env`, start the app, unlock the header with the stage access code, and use **Create smart account** on `/send`. The app has no demo mode or simulated fallback.

> **Bonus risk:** the PDF names a 3-tool ecosystem bonus that mentions Passkey Kit. We switched to Smart Account Kit because you asked. Confirm with the organizers that Smart Account Kit counts before claiming the bonus.

---

## 5. What each credential unlocks

| Credential | Unlocks | If missing |
|---|---|---|
| `TRUSTLESS_WORK_API_KEY` + platform signer | V2 escrow deploy/fund/approve/release | Explicit error; shown `unconfigured` on `/status` |
| `GAIAN_API_KEY` + `GAIAN_API_SECRET` + `GAIAN_USER_ID` | QR parse, quote and PHP payout on the on-chain Stellar flow | Explicit error; quote/payout unavailable |
| Funded `STELLAR_PLATFORM_SECRET` with USDC + XLM | Signs and broadcasts the Gaian Stellar payment and receipts | Explicit error; order placement unavailable |
| `FYSTACK_API_KEY` + wallet ID + HMAC secret or Ed25519 private key | MPC treasury check and probe | Custody check reports `FYSTACK_CHECK_FAILED`; shown `unconfigured` |
| Smart Account Kit defaults | `C...` smart account creation in the browser | Create/reconnect unavailable |

---

## 6. The shortest path to a live testnet app

1. `npm run check:env` → confirm every host environment variable is present.
2. Gaian key pair → `npm run bootstrap:gaian` → add `GAIAN_USER_ID` → confirm PH KYC is approved. On-chain Stellar settlement works with no prefund.
3. Fystack key pair → `npm run probe:fystack` → record the result.
4. Add a funded platform signer secret for Trustless Work submissions (testnet only). The deployed contract already uses the funded `tulay-deployer` identity. To put its secret in `.env.local` without printing it:

   ```powershell
   $secret = (stellar keys secret tulay-deployer).Trim()
   Add-Content apps/web/.env.local "STELLAR_PLATFORM_SECRET=$secret"
   ```

   Or add `STELLAR_PLATFORM_SECRET=...` manually. Never commit `.env.local`.
5. Set `TULAY_STAGE_ACCESS_CODE` to a non-empty secret.
6. Run `npm run check:env`, then run the two flows again, unlock the app from the header with the stage access code, and verify every result is live.
7. Make sure `.env.local` lives in `apps/web/` (the Next.js project and the check scripts do not read a repo-root `.env.local`).

If a partner is slow, fix the credential or surface the error honestly on `/status`. The app is live-testnet only and has no simulated fallback.
