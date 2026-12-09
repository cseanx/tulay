# Tuláy

**Seedless USDC remittances on Stellar, with milestone escrow and QR Ph cash-out in the Philippines.**

Built by **RA!N Studio / Systems** for **Stellar Build Your Bridge 2026** — Payments & Remittances, plus the Stellar Payments with Fystack & Gaian partner track.

**Repo:** <https://github.com/cseanx/tulay>

<p align="center">
  <a href="https://stellar.org"><img alt="Stellar" src="https://img.shields.io/badge/Stellar-7B61FF?style=for-the-badge&logo=stellar&logoColor=white"></a>
  <a href="https://soroban.stellar.org"><img alt="Soroban" src="https://img.shields.io/badge/Soroban-0E4F48?style=for-the-badge"></a>
  <a href="https://developers.stellar.org/docs/tokens/stellar-asset-contracts"><img alt="USDC" src="https://img.shields.io/badge/USDC-2775CA?style=for-the-badge"></a>
  <a href="https://nextjs.org"><img alt="Next.js 15" src="https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white"></a>
  <a href="https://www.typescriptlang.org"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white"></a>
  <a href="https://www.rust-lang.org"><img alt="Rust" src="https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white"></a>
</p>

<p align="center">
  <a href="https://www.openzeppelin.com"><img alt="OpenZeppelin Smart Accounts" src="https://img.shields.io/badge/OpenZeppelin_Smart_Accounts-4E5EE4?style=for-the-badge&logo=openzeppelin&logoColor=white"></a>
  <a href="https://trustlesswork.com"><img alt="Trustless Work" src="https://img.shields.io/badge/Trustless_Work-0E4F48?style=for-the-badge"></a>
  <a href="https://reflector.network"><img alt="Reflector SEP-40" src="https://img.shields.io/badge/Reflector_SEP--40-6D28D9?style=for-the-badge"></a>
  <a href="https://fystack.io"><img alt="Fystack MPC" src="https://img.shields.io/badge/Fystack_MPC-1F2937?style=for-the-badge"></a>
  <a href="https://gaian.network"><img alt="Gaian QR Ph" src="https://img.shields.io/badge/Gaian_QR_Ph-0EA5A4?style=for-the-badge"></a>
</p>

> Tuláy is Tagalog for “bridge.”

---

## Status

| Layer | State |
|---|---|
| `TulayBridge` Soroban contract | **Deployed on testnet**, initialized with Reflector’s CEX USDC feed. 8/8 host tests pass; a real receipt is recorded. |
| Next.js demo app | Working in **demo mode**: sender escrow, milestone release, receipt, QR quote, on-chain Stellar cash-out. |
| Trustless Work V2 | **V2 key validated; live escrow funded; milestone 1 released.** Recipient paid 9.97 USDC; 5 USDC remains for milestone 2. |
| Gaian v2 | **Standard on-chain Stellar settlement proven twice — ₱1,000 and ₱100 through the live API route. Verified and completed. Prefund is not required.** |
| Fystack | **Sandbox validated. Stellar Testnet MPC wallet with XLM + USDC; a live escrow released 9.97 USDC to it.** |
| OpenZeppelin Smart Account Kit | Browser wallet creation wired with the public testnet relayer proxy. |
| Reflector receipt | Read route wired. Needs a deployed bridge contract + oracle ID. |

The app defaults to deterministic, clearly labeled **demo mode**. Nothing in the demo moves real money.

---

## Deployed on Stellar testnet

| Item | Value |
|---|---|
| `TulayBridge` contract | [`CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF`](https://stellar.expert/explorer/testnet/contract/CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF) |
| Deployer / admin | [`GBZX2IUDXSI4XNN5WKABCJMVZNRLNEFONLMX7YYB5UFMTAUCCAIXNYVK`](https://stellar.expert/explorer/testnet/account/GBZX2IUDXSI4XNN5WKABCJMVZNRLNEFONLMX7YYB5UFMTAUCCAIXNYVK) |
| Reflector CEX oracle | [`CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`](https://stellar.expert/explorer/testnet/contract/CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63) |
| Init transaction | [`6671fa03…e634f86`](https://stellar.expert/explorer/testnet/tx/6671fa035e4da61528820b2d97a4b0c132f87d04d4fea52fb850cc2a3e634f86) |
| First live receipt | [`ac966900…ea46e2`](https://stellar.expert/explorer/testnet/tx/ac966900cd7138057ecf5c39f7aa2a4291e6cae5d9870cc568b799a9a3ea46e2) |
| Receipt price | `1.00049036995962` USDC/USD at 14 decimals, oracle timestamp `1796731200` |
| Live V2 escrow | [`CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN`](https://stellar.expert/explorer/testnet/contract/CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN) |
| Fund 15 USDC | [tx `11bff290…9aad4e`](https://stellar.expert/explorer/testnet/tx/11bff29011044d6f3939eb3f4aeff5e932d42724afc6830ecc28839ffb9aad4e) |
| Approve milestone 1 | [tx `1d899226…0aba1c`](https://stellar.expert/explorer/testnet/tx/1d8992266f257b482c4bf1fb5de875c7e20e482880b5993d7d1d5653040aba1c) |
| Release milestone 1 | [tx `ca889cb2…238a12`](https://stellar.expert/explorer/testnet/tx/ca889cb2610cbdc243c88f68ad3a8ba5467ae096821abf6d7391bc93b1238a12) |
| Recipient received | **9.97 USDC** (10 USDC minus the 0.3% fee) |
| Escrow remaining | **5 USDC** (milestone 2) |

The live receipt uses escrow ID `live-check-2026-12-08-01`, sender `GBZX…AIXNYVK`, recipient `GDKAJ…X5TGP`, 10 USDC and rail `QRPH`.

The live V2 escrow used the platform `G...` as approver/releaseSigner, the funded `GC5V…W26V` recipient with a USDC trustline, a distinct admin, and a distinct dispute resolver. `npm run check:fund-release` funds 15 USDC, approves milestone 1, and releases it. The remaining 5 USDC is still locked for milestone 2.

### Second live run — Fystack settlement

| Item | Value |
|---|---|
| Fystack Stellar MPC wallet | [`GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC`](https://stellar.expert/explorer/testnet/account/GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC) · wallet ID `9c63178b-aba7-4de1-a560-126c017107b6` |
| Fystack live escrow | [`CAEZXJDJWNU6UUIRRPHSRTTPQCMK74G2Q2IYAUZ54FUEJVEMGJ6JZVUG`](https://stellar.expert/explorer/testnet/contract/CAEZXJDJWNU6UUIRRPHSRTTPQCMK74G2Q2IYAUZ54FUEJVEMGJ6JZVUG) |
| Fund 15 USDC | [tx `d669bb20…7bb756`](https://stellar.expert/explorer/testnet/tx/d669bb20208023abc3f303d8fd11eb5bcd6c543d0452e4438c4dbc71577bb756) |
| Approve milestone 1 | [tx `db992ba4…4f5b50`](https://stellar.expert/explorer/testnet/tx/db992ba4fe2790b173e9368fdfae1140d54b00a4a0da004cd062cb1b7c4f5b50) |
| Release milestone 1 | [tx `6421f8c4…c3d3351`](https://stellar.expert/explorer/testnet/tx/6421f8c4a543b2b05a3915acb74b10ee7add8f916e7e61bb3e3e089ecc3d3351) |
| Fystack wallet received | **9.97 USDC** (10 USDC minus the 0.3% fee) |
| Escrow remaining | **5 USDC** (milestone 2) |

The Fystack wallet’s Stellar account now has an **active USDC trustline**. The account was created by funding the Stellar deposit address with testnet XLM, then re-adding the whitelisted USDC asset (`e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b`) to activate the trustline.

### Third live run — Gaian on-chain cash-out through the app route

The live API route itself completed a payout with `TULAY_DEMO=0`:

| Item | Value |
|---|---|
| Route | `POST /api/remittance/settle-qr` |
| Amount | ₱100 |
| Settlement | **1.8086311 USDC** |
| FX rate | **63.5840 PHP/USDC** |
| Order ID | `e0b352c8-beba-4989-acab-a3a7d42516d3` |
| Gaian deposit address | `GCE3JK7N6WXBDEHGL3NCNPWAW7CWKFTZRIBQG4BFPHXAS6WIST2PWRUD` |
| Payment tx | [`ec5cca13…da1373`](https://stellar.expert/explorer/testnet/tx/ec5cca130498fcc7e0c89581c40c1385298e530d9278eaa38b768bd655da1373) |
| Route response | `ok: true`, `simulated: false`, status **`completed`** |

The route parsed the QR, quoted Stellar `chainId: 148`, placed the order, signed the encoded USDC payment server-side with the platform key, submitted it to Horizon, verified it with Gaian, and returned the completed payout. No prefund was used.

### 100 USDC reconciliation

| Location | USDC |
|---|---:|
| Platform wallet | 52.2282335 |
| Escrow 1 (`CDPVIUQ2…`) | 5.00 |
| Escrow 2 (`CAEZ…`) | 5.00 |
| Recipient `GC5V…` | 9.97 |
| Fystack wallet `GCUN…` | 9.97 |
| Gaian on-chain payments (₱1,000 + ₱100) | 17.7717665 |
| Trustless Work fees | 0.06 |
| **Total** | **100.00** |

---

## What works today

1. **Sender demo** (`/send`)
   - Connect/create an OpenZeppelin smart account (`C...`).
   - Split a remittance into multiple milestones.
   - “Lock” the escrow behind a simulated Face ID prompt.
   - Release a tranche and read the oracle-attested receipt.

2. **Recipient demo** (`/cashout`)
   - Paste or scan a Maya / GCash / QR Ph payload.
   - Lock a PHP quote with an FX rate and fee.
   - Run the Gaian on-chain Stellar order and show the settlement timeline.
   - Every simulated output carries a visible **SIMULATED** badge.

3. **Build status** (`/status`)
   - Shows live / demo / unconfigured integrations.
   - Runs the **Fystack Stellar probe**.
   - Lists the Day 1 gates and the deadline discrepancy.

---

## Quick start

### 1. Contract

```bash
cargo test -p tulay-bridge
stellar contract build --package tulay-bridge
```

Artifact: `target/wasm32v1-none/release/tulay_bridge.wasm`

Deploy to testnet:

```bash
stellar contract deploy \
  --wasm target/wasm32v1-none/release/tulay_bridge.wasm \
  --source-account <funded-testnet-identity> \
  --network testnet \
  --alias tulay-bridge
```

Then initialize it with the Reflector oracle you intend to use:

```bash
stellar contract invoke \
  --id tulay-bridge \
  --network testnet \
  --source-account <funded-testnet-identity> \
  -- init \
  --admin <G... or C...> \
  --oracle_address <Reflector contract C...> \
  --oracle_asset '{"Other":"USDC"}' \
  --max_staleness_secs 900 \
  --min_usd_cents 100
```

Verify the oracle asset shape against the specific Reflector contract. Reflector runs separate DEX, CEX and FX feeds; confirm which one lists the asset you use.

### 2. Web app

```bash
cd apps/web
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

Keep `TULAY_DEMO=1` and `NEXT_PUBLIC_TULAY_DEMO=1` until the live credentials and Day 1 gates are cleared.

---

## 90-second demo script

1. **Landing page** — “Send USDC home. They cash out in pesos.”
2. **Sender** — use the demo wallet. The default is a 300 USDC escrow with three tranches: tuition, groceries/utilities, and a final tuition tranche.
3. **Lock** — Face ID prompt (simulated, labeled). The escrow card appears with a contract ID, total, and milestones.
4. **Release** — release the first tranche. The receipt card shows the Reflector-shaped FX receipt, oracle decimals, tick time, and the QR Ph rail.
5. **Recipient** — open the cash-out page. The demo Maya QR and PHP 17,250 are prefilled.
6. **Quote** — show the 57.50 PHP/USD rate, 300 USDC settlement, and 120-second quote.
7. **Cash out** — show the four-step settlement timeline and the simulated PHP receipt.
8. **Status** — show the honest integration map and the Fystack Stellar probe.

---

## Architecture

```text
Sender browser
  Face ID / Touch ID
        │
        ▼
OpenZeppelin smart account (C...)
  secp256r1 passkey signer · public relayer proxy pays fees
        │  auth entries bound to the Soroban payload
        ▼
TulayBridge contract (Soroban testnet)
  Reflector SEP-40 lastprice() + staleness check
  stores one immutable receipt per escrow ID
        │
        ▼
Trustless Work multi-release escrow
  approver / releaseSigner: platform G... (passkey-gated)
  serviceProvider / receiver: recipient G... with a USDC trustline
  admin / disputeResolver: distinct G... accounts
  milestones release independently
        │
        ▼
Fystack MPC settlement wallet (Stellar Testnet, USDC trustline)
        │  platform treasury pays Gaian on Stellar
        ▼
Gaian v2 on-chain Stellar QR Ph
  parseQr → quote(chainId 148) → placeOrder → sign → verify → status
        │
        ▼
Recipient GCash / Maya / QR Ph wallet
```

### The honest architecture note

**Gaian v2 now supports Stellar on the standard on-chain flow.** Use `chainId: 148`, `settlementCurrency: USDC`, and a `G...` payer in `fromAddress`. Tuláy pays USDC to Gaian’s shared Stellar deposit address with the order memo, verifies the transaction hash, and Gaian settles PHP. No prefund is required. The prefund flow remains available as a fallback but is not the default.

**Fystack Stellar support is confirmed in the sandbox.** The probe created a Stellar Testnet MPC wallet (`GCUN…`) with XLM, then the whitelisted USDC asset was added and the trustline activated after funding the account with XLM. A live escrow released 9.97 USDC to it. The published SDK address-type docs still omit Stellar, so keep the probe in the loop and confirm the asset catalog for any new workspace.

**Trustless Work V2 only accepts `G...` approvers and release signers.** The live API rejected the `C...` smart account with: `roles.approvers must be a valid Stellar address (G... 56 chars)`. The app therefore uses the platform `G...` as the escrow approver/releaseSigner and treats the passkey as the authorization gate. The smart account still signs the TulayBridge receipt. Say “passkey-gated escrow,” not “passkey-owned escrow.”

**Every receiver needs a testnet account and a USDC trustline.** The V2 deploy check initially failed with `ESCROW_RECEIVER_TRUSTLINE_MISSING`. The demo recipient is now a funded `G...` with a USDC trustline; any live recipient must be funded first.

**XLM/USD is not USD/PHP.** The contract stores a freshness-checked oracle tick; it does not claim to price pesos. The peso reference is the Gaian quote. If Reflector’s FX feed lists PHP, use that feed explicitly and verify the asset.

---

## Repository layout

```text
.
├── contracts/
│   └── tulay-bridge/
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs        # receipt contract
│           └── test.rs       # 8 host tests
├── apps/
│   └── web/
│       ├── app/
│       │   ├── api/remittance/
│       │   │   ├── create-escrow/route.ts
│       │   │   ├── quote/route.ts
│       │   │   ├── release/route.ts
│       │   │   ├── settle-qr/route.ts
│       │   │   ├── receipt/route.ts
│       │   │   ├── probe-fystack/route.ts
│       │   │   └── health/route.ts
│       │   ├── send/page.tsx
│       │   ├── cashout/page.tsx
│       │   └── status/page.tsx
│       ├── components/
│       └── lib/
│           ├── escrow.ts     # Trustless Work V2 adapter
│           ├── gaian.ts      # Gaian on-chain Stellar flow
│           ├── fystack.ts    # MPC + Stellar probe
│           ├── passkey-client.ts # Smart Account Kit (browser)
│           ├── stellar.ts    # receipt read via RPC simulation
│           └── demo.ts       # deterministic fixtures
├── Cargo.toml
├── package.json
└── README.md
```

---

## Environment

All secrets are server-side. The browser only receives public configuration. See `apps/web/.env.example` for the full list.

Key switches:

| Variable | Purpose |
|---|---|
| `TULAY_DEMO` | `1` = deterministic fixtures; `0` = use live adapters when configured. |
| `NEXT_PUBLIC_TULAY_DEMO` | Client-side mirror of the demo flag. Keep them in sync. |
| `TULAY_BRIDGE_CONTRACT_ID` | Deployed `TulayBridge` contract for receipt reads. |
| `REFLECTOR_ORACLE_CONTRACT_ID` | Oracle used at `init` time. |
| `STELLAR_PLATFORM_ADDRESS` / `_SECRET` | Funded testnet key that submits Trustless Work XDR. |
| `TRUSTLESS_WORK_API_KEY` | Must be a **V2 beta** key for `beta.api.trustlesswork.com`. |
| `TRUSTLESS_WORK_ADMIN_ADDRESS` | Distinct G... admin; required by V2 and separate from every other role. |
| `TRUSTLESS_WORK_DISPUTE_RESOLVER_ADDRESS` | Distinct G... dispute resolver; cannot overlap approvers/service providers/release signers. |
| `GAIAN_API_KEY` / `_SECRET` / `GAIAN_USER_ID` | Gaian on-chain Stellar flow. |
| `FYSTACK_API_KEY` / `_WORKSPACE_ID` | Fystack MPC custody. |
| `FYSTACK_API_SECRET` or `FYSTACK_PRIVATE_KEY_PATH` | HMAC secret **or** Ed25519 private PEM. The app supports both. |
| `NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH` | OpenZeppelin stellar-accounts v0.8.0 testnet WASM hash. |
| `NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS` | Testnet WebAuthn verifier contract. |
| `NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL` | Public relayer proxy for fee sponsorship. |

---

## Contract

`TulayBridge` is a **receipt and FX-attestation contract**, not an escrow. Trustless Work remains the custody layer.

- `init(admin, oracle_address, oracle_asset, max_staleness_secs, min_usd_cents)`
  - one-time initialization
  - `admin.require_auth()` prevents front-running
- `lock_and_record(sender, recipient, escrow_id, usdc_amount_stroops, payout_rail)`
  - requires the sender’s authorization
  - checks positive amount and a USD-cent floor
  - rejects duplicate escrow IDs
  - reads Reflector `lastprice()`
  - rejects stale **and future** ticks
  - stores `BridgeReceipt` with price, decimals, tick timestamp and ledger time
  - emits `tulay_lck`
  - extends the receipt TTL
- `get_receipt(escrow_id)` / `get_config()`

Tests cover fresh, stale, future, duplicate, below-minimum, zero, unauthorized and config paths.

**Build output:** `target/wasm32v1-none/release/tulay_bridge.wasm` (8,265 bytes optimized; hash `ed91f9de85b8b406db8443a92cd11b72774e0ac51f5c7cec1d571489cd09efd1`).

---

## Day 1 gates (do not skip)

**The step-by-step partner guide is in [`docs/partner-setup.md`](docs/partner-setup.md).** It covers the Trustless Work BackOffice key, Gaian self-serve keys and on-chain Stellar flow, Fystack keys and the Stellar probe, and the Smart Account Kit defaults.

- [ ] Both teammates have a **Stellar Passport builder profile with GitHub connected**; the public repo is linked. Missing profile = automatic disqualification.
- [ ] Register for the hackathon. The public Rise In page says submissions close **December 20**; the rebuilt PDF says “Dec 21, 10:59 AM PHT”. Treat **December 20** as the hard deadline.
- [x] Validate the Trustless Work V2 key and deploy a live multi-release escrow. `npm run check:escrow` passes. Funding still needs testnet USDC.
- [ ] Fund the live escrow only after the recipient’s USDC trustline and the platform USDC balance are confirmed.
- [x] Run Gaian `createUser()` once and store `GAIAN_USER_ID`. PH KYC is **APPROVED**.
- [x] Prove Gaian’s standard on-chain Stellar flow: ₱1,000 → 15.963 USDC, then ₱100 → 1.809 USDC through the live app route. Verified, completed. **Prefund is not required.**
- [x] Run the **Fystack Stellar probe**. Sandbox wallet `GCUN…` has XLM + USDC; a live escrow released 9.97 USDC to it.
- [ ] Confirm the [3-tool ecosystem bonus](https://www.risein.com/programs/build-your-bridge-hackathon) rules: does OpenZeppelin Smart Account Kit qualify, or only Passkey Kit? We chose Smart Account Kit.
- [ ] Lock the FX reference: Reflector FX PHP (if listed) or the Gaian quote rate.
- [ ] Verify the Smart Account Kit account WASM hash and WebAuthn verifier against the installed release.
- [ ] Create the public GitHub repo and push the first commit.

---

## Track positioning

- **Main Build Your Bridge track** — Payments & Remittances category. The angle: most remittance demos stop at the send; Tuláy shows the full lifecycle through milestone escrow to the recipient’s local QR wallet.
- **Stellar Payments with Fystack & Gaian track** — the stack uses both partner APIs, with Gaian’s on-chain Stellar QR Ph rail and a Fystack MPC settlement wallet that holds Stellar USDC.
- **3-tool ecosystem bonus** — the PDF names this bonus and Passkey Kit. We chose Smart Account Kit; confirm the exact rules with the organizers before putting the bonus in the README or pitch.

The prize pool is small ($1,500 total across both tracks). Treat this as a portfolio and learning sprint, not a bet-the-month deadline.

---

## What is still simulated

- Face ID prompts in demo mode.
- Escrow deployment/funding.
- Milestone releases.
- Gaian quotes and payouts when keys are absent, or when the UI is in demo mode. The live CLI/route flow is real.
- Fystack wallet creation and settlement in the UI. The CLI probe and live escrow settlement are real; the UI still uses demo fixtures until `TULAY_DEMO=0`.
- The receipt read from `TulayBridge` until the contract is deployed and configured.

The UI labels every simulated result. Do not remove those labels to make the demo look more live.

---

## Sources

- [Build Your Bridge hackathon — Rise In](https://www.risein.com/programs/build-your-bridge-hackathon)
- [Trustless Work V2 migration guide](https://docs.trustlesswork.com/trustless-work/v2-en/introduction/developer-resources/migrating-from-version-1)
- [Gaian v2 developer docs](https://developer.gaian.network/v2/introduction)
- [Fystack SDK docs](https://docs.fystack.io/quickstart)
- [OpenZeppelin Smart Account Kit](https://github.com/stellar/smart-account-kit)
- [Passkey Kit](https://github.com/stellar/passkey-kit) (the PDF’s original choice)
- [Reflector docs](https://reflector.network/docs)
- [SEP-40 specification](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0040.md)
