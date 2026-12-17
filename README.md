# Tuláy

**A borderless, programmable cross-border QR settlement protocol on Stellar & Soroban.**

Tuláy = Tagalog for “bridge” — turns USDC into a milestone-escrowed, passkey-authorized payment that a recipient can settle through the national QR rail already in their wallet. **The Philippines’ QR Ph is the live flagship corridor.** Vietnam’s VietQR, Thailand’s PromptPay and Brazil’s Pix are wired through the same Gaian v2 corridor router and are marked **READY** until a real rail payload is used.

Built by **RA!N SYSTEMS** for **Stellar Build Your Bridge 2026** — main **Payments & Remittances** track, plus the **Stellar Payments with Fystack & Gaian** partner track.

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
  <a href="https://gaian.network"><img alt="Gaian multi-corridor" src="https://img.shields.io/badge/Gaian_QR_Ph_%7C_VietQR_%7C_PromptPay_%7C_Pix-0EA5A4?style=for-the-badge"></a>
</p>

---

## Why Tuláy

Remittances and cross-border work still break at the last mile. The sender can move dollars on-chain, but the recipient lives in a local-currency world of QR codes, e-wallets and bank apps. Most demos stop at the send.

Tuláy finishes the journey:

1. The sender connects a **passkey smart account** and locks USDC in a **Trustless Work** milestone escrow through the platform relayer.
2. Every escrow writes an immutable **TulayBridge** receipt priced by **Reflector SEP-40**.
3. A release is checked against the **Fystack MPC** treasury and recorded with a deterministic custody ID.
4. The recipient opens a released tranche in the **multi-corridor cash-out console**, picks **QR Ph / VietQR / PromptPay / Pix**, and Gaian settles the local currency through an on-chain Stellar payment.
5. A **unified proof-of-settlement receipt** joins the on-chain receipt, the Reflector tick, the Fystack custody record and the Gaian payment on Stellar Expert.

The result is one programmable lifecycle, not four disconnected integrations.

---

## Corridors

| Corridor | Rail | Local currency | Provider | Status |
|---|---|---|---|---|
| 🇵🇭 Philippines | **QR Ph** | PHP | Maya / GCash / InstaPay | **LIVE** — real Gaian sandbox orders completed |
| 🇻🇳 Vietnam | **VietQR** | VND | VietQR / NAPAS | **READY** — same quote → order → settle path |
| 🇹🇭 Thailand | **PromptPay** | THB | PromptPay | **READY** — same quote → order → settle path |
| 🇧🇷 Brazil | **Pix** | BRL | Pix | **READY** — same quote → order → settle path |

The corridor selector lives at the top of the cash-out console. Switching corridors changes the QR country hint, the quote currency, the FX preview, the payout labels and the local amount sent to Gaian. The app is live-testnet only: QR Ph has a sample payload and live Gaian route; VietQR, PromptPay and Pix need a real rail payload.

---

## Status

| Layer | State |
|---|---|
| `TulayBridge` Soroban contract | **Deployed on testnet**, initialized with Reflector’s CEX USDC feed. 8/8 host tests pass. `lock_and_record` and `get_receipt` are live-proven. |
| Next.js app | Live Stellar testnet two-sided app. No demo mode or simulated fallbacks. Multi-corridor quote, settlement and unified receipt UI. |
| Trustless Work V2 | **V2 key validated; live escrow funded; milestone 1 released.** Recipient paid 9.97 USDC; 5 USDC remains for milestone 2. |
| Gaian v2 | **Standard on-chain Stellar settlement proven twice** — ₱1,000 and ₱100 through the live API route. QR Ph is live; VietQR, PromptPay and Pix are ready corridors. Prefund is not required. |
| Fystack | **Sandbox validated.** Stellar Testnet MPC wallet with XLM + USDC; a live escrow released 9.97 USDC to it. Treasury check returns `MPC_VERIFIED`. |
| OpenZeppelin Smart Account Kit | Browser wallet creation wired with the public testnet relayer proxy. |
| Reflector SEP-40 | Freshness-checked receipt price on-chain and in the unified receipt. |
| Unified settlement store | Released tranches keyed by `escrowId:milestoneIndex`; cash-out consumes the exact tranche and rejects double spends. |

The app runs only against Stellar testnet with testnet USDC. No real funds move. Missing partner credentials return explicit errors instead of placeholder results.

---

## Architecture

```mermaid
flowchart LR
  subgraph Sender["Sender side"]
    SC["Sender Console<br/>presets · corridor · milestones"]
    PK["Passkey / OpenZeppelin<br/>Smart Account (C...)"]
    SC -->|"WebAuthn"| PK
  end

  subgraph Escrow["Custody + receipt"]
    TW["Trustless Work V2<br/>multi-release escrow"]
    TB["TulayBridge<br/>lock_and_record / get_receipt"]
    RF["Reflector SEP-40<br/>USDC/USD tick"]
    TS[("Neon Postgres<br/>tranche store<br/>escrowId:milestoneIndex")]
  end

  subgraph Release["Milestone release"]
    REL["POST /api/remittance/release"]
    FY["Fystack MPC<br/>Stellar USDC treasury"]
  end

  subgraph Cashout["Recipient side"]
    CC["Cashout Console<br/>QR Ph · VietQR · PromptPay · Pix"]
    Q["POST /quote"]
    SQ["POST /settle-qr"]
    UR["Unified proof<br/>on-chain + Fystack + Gaian"]
  end

  GA["Gaian v2<br/>parseQr → quote → placeOrder → verify"]
  W["National QR wallet<br/>PHP · VND · THB · BRL"]
  SE["Stellar Expert"]

  SC -->|"create escrow"| TW
  SC -->|"write receipt"| TB
  TB -->|"lastprice()"| RF
  TB --> TS
  SC --> REL
  REL -->|"release milestone"| TW
  REL -->|"liquidity check"| FY
  REL --> TS
  CC --> Q
  Q --> GA
  CC --> SQ
  SQ -->|"USDC on Stellar"| GA
  GA -->|"local payout"| W
  SQ -->|"tranche consumed"| TS
  SQ --> UR
  UR -->|"get_receipt()"| TB
  UR --> RF
  UR --> FY
  UR --> SE

  classDef live fill:#0e4f48,color:#fff,stroke:#0e4f48;
  classDef ready fill:#e8f4f2,color:#0e4f48,stroke:#0e4f48;
  classDef store fill:#f6f1e7,color:#4a3b2a,stroke:#c9b89a;
  class TB,RF,FY,GA,TW live;
  class CC,Q,SQ,UR ready;
  class TS store;
```

**Payment path vs custody path.** Fystack is the Stellar USDC custody and liquidity layer. Gaian’s standard on-chain flow is paid from the funded platform treasury, which is the `fromAddress` on every quote. The platform treasury pays Gaian; Fystack verifies that the released tranche is covered before the tranche is unlocked for cash-out. Both paths are visible in the unified receipt.

### The three previously disconnected edges are now wired

1. **Escrow creation → on-chain receipt.** `POST /api/remittance/create-escrow` calls `createEscrow()` and then `recordEscrowReceipt()` in `lib/stellar.ts`. The latter invokes `TulayBridge.lock_and_record`, which reads Reflector, stores the receipt, emits `tulay_lck` and returns a Stellar Expert link. If the receipt signer is not configured or the call fails, the route returns the escrow with `bridgeReceiptError` and never fabricates an explorer link.
2. **Milestone release → Fystack custody.** `POST /api/remittance/release` approves the milestone when needed, signs/submits the Trustless Work release, then calls `recordFystackSettlement()`. That reads the MPC wallet’s Stellar USDC balance from Horizon and records a deterministic `fst_...` settlement ID plus `MPC_VERIFIED` / `LIQUIDITY_SHORTFALL` / `FYSTACK_CHECK_FAILED`.
3. **Released tranche → cash-out → unified receipt.** The release is stored under `escrowId:milestoneIndex`. The sender console offers “Cash out this tranche”, which opens `/cashout?escrowId=...&milestone=...`. `POST /api/remittance/settle-qr` verifies and consumes that tranche, then `lib/receipts.ts` joins `get_receipt`, the Reflector tick, the Fystack settlement ID and the Gaian payment into one proof. A second cash-out of the same tranche returns `409 TRANCH_ALREADY_CASHED_OUT`.

> **Durable stage store:** the tranche store persists to **Neon Postgres** through Drizzle ORM. The app uses the pooled `DATABASE_URL` for queries and the direct `DATABASE_URL_UNPOOLED` connection for migrations (`npm run db:migrate`). A cash-out reserves the tranche with a conditional SQL `UPDATE` before any order is placed, and the reservation is cleared on failure (or reclaimed after its TTL), so concurrent or multi-instance requests cannot double-settle. The on-chain receipt itself is permanent.
>
> **Passkey auth:** `/sign-up` registers a WebAuthn passkey and deploys a Stellar `C...` smart account; `/sign-in` verifies a server-issued assertion challenge. The server verifies the registration response, confirms the deployment transaction on testnet (WASM hash + constructor signer), stores only public credential material and hashed sessions in Neon, and guards `/send`, `/cashout`, and the remittance APIs with an HTTP-only session cookie. Escrows, milestones, tranches, cash-outs and receipts are scoped to the signed-in owner. Release and QR cash-out additionally require a fresh WebAuthn step-up assertion bound to the exact action parameters; the resulting single-use grant is stored hashed in Neon. The browser calls same-origin `/api/relayer`, which forwards the signed deployment payload to the public relayer proxy.

---

## Stellar ecosystem stack

| Tool | How Tuláy uses it |
|---|---|
| **Soroban Rust contract** | `TulayBridge` stores one immutable receipt per escrow, checks Reflector freshness, rejects duplicate IDs, emits `tulay_lck`, exposes `get_receipt` / `get_config`. |
| **Trustless Work V2** | Multi-release USDC escrow with milestone custody. V2 requires `G...` roles, so the platform `G...` relayer is approver/releaseSigner and submits the release. |
| **Reflector SEP-40** | `lastprice()` for the USDC/USD tick, plus `decimals()`; stale and future ticks are rejected. The unified receipt surfaces the oracle source and tick. |
| **Passkey / OpenZeppelin Smart Accounts** | Passkey sign-up/sign-in with server-side WebAuthn verification and HTTP-only sessions. The passkey is also the primary signer of the deployed `C...` smart account; the public relayer proxy sponsors fees through the same-origin `/api/relayer` route. In this testnet build the platform `G...` relayer submits the Trustless Work release and signs the TulayBridge receipt. |
| **Fystack 2-of-3 MPC** | Stellar Testnet MPC wallet with an active USDC trustline. Used as the treasury/custody leg and checked on every release. |
| **Gaian v2** | `parseQr` → `quote(chainId: 148, USDC)` → `placeOrder` → sign/submit on Stellar → `verifyOrder` → `getOrderStatus`. Corridors: PH, VN, TH, BR. |
| **Next.js 15 / TypeScript** | Typed server adapters, Zod-validated API routes, multi-corridor formatting, and clearly labelled sandbox fallbacks. |

---

## Live proofs (Stellar Testnet)

### Contract and receipt

| Item | Value |
|---|---|
| `TulayBridge` contract | [`CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF`](https://stellar.expert/explorer/testnet/contract/CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF) |
| Deployer / admin / platform payer | [`GBZX2IUDXSI4XNN5WKABCJMVZNRLNEFONLMX7YYB5UFMTAUCCAIXNYVK`](https://stellar.expert/explorer/testnet/account/GBZX2IUDXSI4XNN5WKABCJMVZNRLNEFONLMX7YYB5UFMTAUCCAIXNYVK) |
| Reflector CEX oracle | [`CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`](https://stellar.expert/explorer/testnet/contract/CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63) |
| Init transaction | [`6671fa03…e634f86`](https://stellar.expert/explorer/testnet/tx/6671fa035e4da61528820b2d97a4b0c132f87d04d4fea52fb850cc2a3e634f86) |
| First live receipt | [`ac966900…ea46e2`](https://stellar.expert/explorer/testnet/tx/ac966900cd7138057ecf5c39f7aa2a4291e6cae5d9870cc568b799a9a3ea46e2) |
| **New edge proof — `lock_and_record`** | [`f22fce39…335b0b`](https://stellar.expert/explorer/testnet/tx/f22fce395c8fa9060b1465697d97154fe0b48442ac14c96a6cc9a754d4335b0b) · escrow `edge-check-1796823251897` · 1.5 USDC · `QRPH` |
| Receipt price at the edge proof | `100034050194017` at 14 decimals · oracle timestamp `1796823000` · ledger time `1796823255` |

`npm run check:receipt` records a 1.5 USDC receipt without moving USDC. It exercises the same `lock_and_record` path used by the create-escrow route.

### Trustless Work escrow

| Item | Value |
|---|---|
| Live V2 escrow | [`CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN`](https://stellar.expert/explorer/testnet/contract/CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN) |
| Fund 15 USDC | [tx `11bff290…9aad4e`](https://stellar.expert/explorer/testnet/tx/11bff29011044d6f3939eb3f4aeff5e932d42724afc6830ecc28839ffb9aad4e) |
| Approve milestone 1 | [tx `1d899226…0aba1c`](https://stellar.expert/explorer/testnet/tx/1d8992266f257b482c4bf1fb5de875c7e20e482880b5993d7d1d5653040aba1c) |
| Release milestone 1 | [tx `ca889cb2…238a12`](https://stellar.expert/explorer/testnet/tx/ca889cb2610cbdc243c88f68ad3a8ba5467ae096821abf6d7391bc93b1238a12) |
| Recipient received | **9.97 USDC** (10 USDC minus the 0.3% fee) |
| Escrow remaining | **5 USDC** |

The live V2 escrow used the platform `G...` as approver/releaseSigner, a funded `GC5V…` recipient with a USDC trustline, a distinct admin and a distinct dispute resolver.

### Fystack MPC settlement

| Item | Value |
|---|---|
| Fystack Stellar MPC wallet | [`GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC`](https://stellar.expert/explorer/testnet/account/GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC) · wallet ID `9c63178b-aba7-4de1-a560-126c017107b6` |
| Fystack live escrow | [`CAEZXJDJWNU6UUIRRPHSRTTPQCMK74G2Q2IYAUZ54FUEJVEMGJ6JZVUG`](https://stellar.expert/explorer/testnet/contract/CAEZXJDJWNU6UUIRRPHSRTTPQCMK74G2Q2IYAUZ54FUEJVEMGJ6JZVUG) |
| Fund 15 USDC | [tx `d669bb20…7bb756`](https://stellar.expert/explorer/testnet/tx/d669bb20208023abc3f303d8fd11eb5bcd6c543d0452e4438c4dbc71577bb756) |
| Release milestone 1 | [tx `6421f8c4…c3d3351`](https://stellar.expert/explorer/testnet/tx/6421f8c4a543b2b05a3915acb74b10ee7add8f916e7e61bb3e3e089ecc3d3351) |
| Wallet received | **9.97 USDC** |
| Treasury check | `npm run check:fystack-treasury` → **9.97 USDC · `MPC_VERIFIED`** |

### Gaian v2 on-chain cash-out

| Item | Value |
|---|---|
| First proof | ₱1,000 → **15.9631354 USDC** at **63.5840** · order `f35f855d-82f3-40f8-be1c-e4c0e966e725` |
| First payment tx | [`860a7b0c…d494c`](https://stellar.expert/explorer/testnet/tx/860a7b0cbea3544d726a42a87ca8fe1699616c96d919f5390795739d5dad494c) · verify `verified` · status `completed` |
| App-route proof | ₱100 → **1.8086311 USDC** · order `e0b352c8-beba-4989-acab-a3a7d42516d3` |
| App-route payment tx | [`ec5cca13…da1373`](https://stellar.expert/explorer/testnet/tx/ec5cca130498fcc7e0c89581c40c1385298e530d9278eaa38b768bd655da1373) · `ok: true`, status `completed` |

The payment was signed by the platform `G...`, submitted to Horizon, verified by Gaian and settled to the QR’s PHP beneficiary. **No prefund was used.** The app route runs the same flow: `parseQr` → `quote(chainId 148)` → `placeOrder` → sign → submit → `verifyOrder` → poll.

### Live stage lifecycle proof — 16 Dec 2026

One complete live-testnet run through the app API routes with every integration reporting `live`: escrow created and funded, on-chain receipt recorded, milestone approved and released, Fystack custody verified, Gaian QR Ph payout settled, unified receipt returned, and a second cash-out rejected with `409 TRANCH_ALREADY_CASHED_OUT`.

| Item | Value |
|---|---|
| Escrow | `stage-live-smoke-1797428789808` · [`CAKOLBF3EVVUJB7GJGJWPHE6F5KW2NALMJ25BM7VKTS6U7BE6SKF4BNE`](https://stellar.expert/explorer/testnet/contract/CAKOLBF3EVVUJB7GJGJWPHE6F5KW2NALMJ25BM7VKTS6U7BE6SKF4BNE) |
| Deploy tx | [`d44b5abd…d8d431`](https://stellar.expert/explorer/testnet/tx/d44b5abd7f75cf9fa8bf61bfb07cb4c92ed2863ecb9ea2675823ec50b1d8d431) |
| Fund 2 USDC tx | [`2572e0db…9d6fcf`](https://stellar.expert/explorer/testnet/tx/2572e0db90c3b562a941a5cd61bde9c761bb79d8e6849616688204de659d6fcf) |
| TulayBridge receipt tx | [`3141860a…55798b`](https://stellar.expert/explorer/testnet/tx/3141860aa4113aaef91289545fd1d003e1b5843d0e88b54cbfed49eb9255798b) · oracle `99978172545567` @ 14 decimals · ledger `6281030` |
| Release milestone 1 tx | [`039f3abf…20d7db`](https://stellar.expert/explorer/testnet/tx/039f3abf5ee9cd01611560a75315fade0eeceb370dc200393b432e446720d7db) · receipt `fst_c3dd3ab417ab86c4d4c51e76` · `MPC_VERIFIED` · treasury `9.97 USDC` |
| Gaian quote / order | ₱100 → **1.8086311 USDC** · order `73a0aa3d-559f-45af-a128-557583e5bfa1` |
| Gaian payment tx | [`39d3cb58…220f4d`](https://stellar.expert/explorer/testnet/tx/39d3cb587bd1acc8c772187d649fffdbb0be172df071299f6d98134e72220f4d) · payout `COMPLETED` |
| Duplicate cash-out | `409 TRANCH_ALREADY_CASHED_OUT` |
| Balances after run | Platform `48.4196024 USDC` · recipient `11.964 USDC` · Fystack MPC `9.97 USDC` |

The live release route approves the milestone with Trustless Work when needed, then releases it in the same request; the escrow payload omits fields the V2 beta API rejects. The real run moved 2 USDC into escrow and 1.8086311 USDC to Gaian, so later balances differ from the historical 100 USDC reconciliation below.

### Multi-corridor readiness

The quote endpoint accepts the same request shape for PH, VN, TH and BR and returns a live Gaian quote for the selected corridor. QR Ph is the live-proven corridor with a sample QR payload; VietQR, PromptPay and Pix need a real rail payload from the Gaian tenant to complete a payout. There are no simulated quote or payout fallbacks.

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

The new `lock_and_record` proof moves no USDC, so the reconciliation is unchanged.

---

## What works today

1. **Sender flow** (`/send`)
   - Connect/create an OpenZeppelin smart account (`C...`) with WebAuthn.
   - Choose a global preset: **Goal-Protected Family Remittances**, **Borderless Remote Work & Micro-Grants**, or **Global QR Merchant Pay**. Live testnet presets use small 15 USDC totals that fit the funded testnet treasury.
   - Pick the payout corridor and split the amount into milestones.
   - Lock the escrow. The platform relayer submits the Trustless Work escrow and TulayBridge receipt.
   - Read the `TulayBridge` receipt, `tulay_lck` event and Stellar Expert link.
   - Release a tranche; the release is checked against Fystack and linked to the cash-out console. Repeated releases for the same milestone are idempotent.

2. **Recipient flow** (`/cashout`)
   - Select QR Ph (live) or VietQR / PromptPay / Pix (ready).
   - Paste or scan a national QR payload. QR Ph has a sample payload; non-PH corridors need a real rail payload.
   - Request a local-currency quote preview with FX rate and fee. Cash-out re-quotes with Gaian and places the order.
   - Run the Gaian on-chain Stellar order and show the settlement timeline.
   - If opened from a released tranche, cash out only that tranche; the unified receipt joins the on-chain receipt, Reflector tick, Fystack ID and Gaian payment. A concurrent or second cash-out is rejected.
   - Failures return explicit errors; there are no simulated payouts.

3. **Build status** (`/status`)
   - Shows live / unconfigured integrations.
   - Runs the **Fystack Stellar probe** against the configured wallet.
   - Lists current readiness notes and the submission deadline discrepancy.

---

## Quick start

### Prerequisites

- Rust 1.84+ with the `wasm32v1-none` target
- Stellar CLI
- Node.js 20+
- A funded Stellar Testnet account for live mode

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

Initialize it with the Reflector oracle:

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
# fill the live testnet credentials, then:
npm run check:env
npm run dev
```

Open <http://localhost:3000>.

Put `.env.local` in **`apps/web/`** (the Next.js project and the `check:*` scripts do not read a repo-root `.env.local`). The app is live-testnet only; there is no demo mode flag.

Host environment requirements:

- Fill the platform signer, Trustless Work V2, Gaian, Fystack and Neon Postgres credentials. `FYSTACK_API_SECRET` (Server Secret HMAC) or `FYSTACK_PRIVATE_KEY_PEM` are the host-friendly Fystack options. `DATABASE_URL` is the pooled Neon connection; `DATABASE_URL_UNPOOLED` is the direct connection used by migrations.
- Run `npm run check:env` to validate the host setup without printing secrets, then `npm run db:migrate` to apply pending Drizzle migrations.
- `npm run build && npm run start` serves the production build; `run.bat` launches the local dev server and opens the browser.
- For a deployed domain, set `AUTH_ORIGIN` (the HTTPS origin) and `NEXT_PUBLIC_SMART_ACCOUNT_RP_ID` (the domain without scheme, which must equal that origin's hostname or a registrable parent domain) and serve over HTTPS. Passkeys are bound to that RP ID, so use the stable production domain, not per-deployment preview URLs.
- On Vercel, set all environment variables in the project, run `npm run db:migrate:host` with `DATABASE_URL_UNPOOLED` available before opening sign-up, and deploy. The store and operation locks are Postgres-backed and serverless-safe; use the pooled `DATABASE_URL` at runtime.
- Check the platform testnet wallet holds enough USDC for the escrow total **and** the Gaian cash-out. Live create-escrow refuses early with a clear balance or recipient-trustline error when it does not.

The live default presets total 15 USDC with a 5 USDC first tranche so one stage run fits the documented platform balance. Top up the platform testnet account before a rehearsal or repeat run.

### Live testnet checklist

1. `npm run check:env`, `npm run check:trustless` and `npm run check:fystack-treasury` (read-only checks).
2. Build and start the server and confirm `/status` shows all six integrations **live** and `/api/remittance/health` reports `database: "live"`.
3. Open `/sign-up`, create an account with a passkey, and confirm `/send` shows your smart account and display name.
4. Create one small live escrow, release tranche 1, open the cash-out link, request a quote with your real QR Ph payload, and settle.
5. Re-open the cash-out link to confirm the tranche is marked already cashed out, and keep a backup screen recording of the live run.
6. Run `npm run check:db`, `npm run check:auth`, and `npm run check:ui` (needs a running server, Chromium/Chrome, and virtual authenticator support). To clear old records before a fresh rehearsal, truncate the app tables against the direct connection (respecting foreign keys), or delete the test users.

- **Fresh WebAuthn step-up.** Clicking Release or Place order prompts the signed-in user's passkey for a server-issued challenge bound to the exact action details. The single-use, hashed grant is consumed atomically before Trustless Work or Gaian is called, so a stolen session cookie alone cannot move funds.

The live Trustless Work rehearsal (`SMOKE_LIVE=1 npm run rehearsal:live`) was run through the authenticated UI on Stellar testnet: 5 USDC single-milestone escrow created, milestone released with the step-up passkey prompt, `MPC_VERIFIED` custody, on-chain `TulayBridge` receipt, DB persistence verified across reload and sign-out/sign-in. The on-chain test escrow remains on testnet; test DB rows were cleaned up.

### 3. Live checks

```bash
cd apps/web
npm run check:env            # validate required live testnet + Neon env vars
npm run check:db               # exercise the Postgres tranche store end to end
npm run check:auth             # challenge replay/expiry, COSE keys, hashed sessions, step-up grants
npm run check:ui               # passkey sign-up/sign-in + ownership smoke test (needs server + Chrome)
SMOKE_LIVE=1 npm run rehearsal:live  # live testnet rehearsal: 5 USDC escrow create + release via UI (spends testnet USDC)
npm run check:trustless        # Trustless Work V2 key
npm run check:escrow           # deploy a live escrow
npm run check:fund-release     # fund + release a milestone (spends USDC)
npm run check:receipt          # write a TulayBridge receipt (XLM fee only)
npm run check:fystack-treasury # read the MPC Stellar USDC balance
```

`check:receipt` records 1.5 USDC on-chain without moving USDC. `check:fund-release` moves real testnet USDC.

---

## 90-second walkthrough

1. **Landing page** — “Send USDC borderless. They settle in local currency.” Point at the four corridor cards: QR Ph live, VietQR/PromptPay/Pix ready.
2. **Sender** — on `/sign-up`, create an account with a passkey (or sign in on `/sign-in`). On `/send`, pick **Family remittance** (or a remote-work / merchant preset). Choose the payout corridor; the indicative local amount updates.
3. **Lock** — lock the escrow. The escrow card appears with the Trustless Work contract ID, the `TulayBridge` receipt, `tulay_lck` and a Stellar Expert link.
4. **Release** — release the first tranche. Show the Fystack custody status and the “Cash out this tranche” link.
5. **Recipient** — the link opens `/cashout` with the tranche pre-filled. Switch between QR Ph, VietQR, PromptPay and Pix to show the currency/FX labels change.
6. **Quote** — show the local rate, the 120-second quote, and the USDC settlement.
7. **Cash out** — show the four-step timeline and the unified proof: `get_receipt`, Reflector SEP-40, Fystack settlement ID and the Gaian payment.
8. **Status** — show the integration map and the Fystack Stellar treasury probe.

---

## Deployed on Stellar Testnet

| Item | Value |
|---|---|
| `TulayBridge` contract | [`CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF`](https://stellar.expert/explorer/testnet/contract/CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF) |
| Platform / deployer | [`GBZX2IUDXSI4XNN5WKABCJMVZNRLNEFONLMX7YYB5UFMTAUCCAIXNYVK`](https://stellar.expert/explorer/testnet/account/GBZX2IUDXSI4XNN5WKABCJMVZNRLNEFONLMX7YYB5UFMTAUCCAIXNYVK) |
| Reflector CEX oracle | [`CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`](https://stellar.expert/explorer/testnet/contract/CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63) |
| Live escrow 1 (recipient) | [`CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN`](https://stellar.expert/explorer/testnet/contract/CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN) |
| Live escrow 2 (Fystack) | [`CAEZXJDJWNU6UUIRRPHSRTTPQCMK74G2Q2IYAUZ54FUEJVEMGJ6JZVUG`](https://stellar.expert/explorer/testnet/contract/CAEZXJDJWNU6UUIRRPHSRTTPQCMK74G2Q2IYAUZ54FUEJVEMGJ6JZVUG) |
| Fystack Stellar MPC wallet | [`GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC`](https://stellar.expert/explorer/testnet/account/GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC) |

---

## Environment

All secrets are server-side. The browser only receives public configuration. See `apps/web/.env.example` for the full list.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Pooled Neon Postgres connection used by the app at runtime. |
| `DATABASE_URL_UNPOOLED` | Direct Neon Postgres connection used by Drizzle migrations (`npm run db:migrate`). |
| `TULAY_BRIDGE_CONTRACT_ID` | Deployed `TulayBridge` contract for `lock_and_record` / `get_receipt`. |
| `REFLECTOR_ORACLE_CONTRACT_ID` | Oracle used at `init` time. |
| `STELLAR_RPC_URL` / `STELLAR_HORIZON_URL` | Soroban RPC and Horizon endpoints. |
| `STELLAR_PLATFORM_ADDRESS` / `_SECRET` | Funded testnet key; signs Trustless Work XDR, TulayBridge receipts and Gaian payments. |
| `TRUSTLESS_WORK_API_KEY` | Must be a **V2 beta** key for `beta.api.trustlesswork.com`. |
| `TRUSTLESS_WORK_ADMIN_ADDRESS` | Distinct G... admin; separate from every other role. |
| `TRUSTLESS_WORK_DISPUTE_RESOLVER_ADDRESS` | Distinct G... dispute resolver. |
| `GAIAN_API_KEY` / `_SECRET` / `GAIAN_USER_ID` | Gaian v2 quote, order, verify and status. |
| `GAIAN_SETTLEMENT_MODE` | `onchain` (default, proven) or `prefund` (optional fallback). |
| `GAIAN_DEFAULT_CORRIDOR` | `PH` (default), `VN`, `TH` or `BR`. |
| `FYSTACK_API_KEY` / `_WORKSPACE_ID` / `_WALLET_ID` | Fystack MPC custody and treasury checks. |
| `FYSTACK_API_SECRET` or `FYSTACK_PRIVATE_KEY_PATH` / `FYSTACK_PRIVATE_KEY_PEM` | HMAC secret **or** Ed25519 private PEM. Use `_PEM` (or `_SECRET`) on a host where a local key path is unavailable. |
| `NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH` | OpenZeppelin stellar-accounts v0.8.0 testnet WASM hash. |
| `NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS` | Testnet WebAuthn verifier contract. |
| `NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL` | Public relayer proxy URL used server-side by `/api/relayer` for fee sponsorship. |
| `NEXT_PUBLIC_SMART_ACCOUNT_RP_ID` | WebAuthn relying-party ID; set to the deployed domain so passkeys work outside localhost. |
| `AUTH_ORIGIN` | Stable HTTPS public origin used for WebAuthn verification (empty on localhost). Must match the RP ID domain. |
| `AUTH_SESSION_TTL_DAYS` | Optional session lifetime in days (default 7, max 90). |

**Live-only enforcement:** the app needs the platform signer, Trustless Work key, Gaian keys/user and Fystack keys + wallet ID. Missing credentials return explicit errors and are shown as `unconfigured` on `/status`; there are no simulated fallbacks. Run `npm run check:env` on the host to validate the configuration without printing secrets.

---

## Contract

`TulayBridge` is a **receipt and FX-attestation contract**, not an escrow. Trustless Work remains the custody layer.

- `init(admin, oracle_address, oracle_asset, max_staleness_secs, min_usd_cents)`
  - one-time initialization
  - `admin.require_auth()` prevents front-running
- `lock_and_record(sender, recipient, escrow_id, usdc_amount_stroops, payout_rail)`
  - requires the sender’s authorization
  - checks a positive amount and a USD-cent floor
  - rejects duplicate escrow IDs
  - reads Reflector `lastprice()`
  - rejects stale and future ticks
  - stores `BridgeReceipt` with price, decimals, tick timestamp and ledger time
  - emits `tulay_lck`
  - extends the receipt TTL
- `get_receipt(escrow_id)` / `get_config()`

Tests cover fresh, stale, future, duplicate, below-minimum, zero, unauthorized and config paths.

**Build output:** `target/wasm32v1-none/release/tulay_bridge.wasm` (8,265 bytes optimized; hash `ed91f9de85b8b406db8443a92cd11b72774e0ac51f5c7cec1d571489cd09efd1`).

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
│       │   │   ├── create-escrow/route.ts   # escrow + lock_and_record
│       │   │   ├── quote/route.ts           # multi-corridor quote
│       │   │   ├── release/route.ts         # release + Fystack custody
│       │   │   ├── settle-qr/route.ts       # tranche + Gaian + receipt
│       │   │   ├── receipt/route.ts         # get_receipt + enrichment
│       │   │   ├── probe-fystack/route.ts
│       │   │   └── health/route.ts
│       │   ├── send/page.tsx
│       │   ├── cashout/page.tsx
│       │   └── status/page.tsx
│       ├── components/
│       │   ├── sender-console.tsx
│       │   ├── cashout-console.tsx
│       │   ├── mobile-nav.tsx
│       │   └── qr-scanner.tsx
│       └── lib/
│           ├── escrow.ts        # Trustless Work V2 adapter
│           ├── gaian.ts         # multi-corridor Gaian flow
│           ├── fystack.ts       # MPC + treasury + settlement record
│           ├── stellar.ts       # lock_and_record / get_receipt
│           ├── receipts.ts      # unified proof
│           ├── settlement-store.ts  # durable tranche/receipt store + reservations
│           ├── operation-lock.ts    # in-process guard for release calls
│           ├── balances.ts          # live treasury/recipient preflight
│           ├── format.ts        # corridor config + currency helpers
│           └── passkey-client.ts
├── Cargo.toml
├── package.json
└── README.md
```

---

## Live testnet behavior

Every feature runs against Stellar testnet:

- `TulayBridge` deploy, init, `lock_and_record` and `get_receipt`.
- Reflector SEP-40 price read with freshness checks.
- Trustless Work V2 escrow deploy/fund/approve/release.
- Fystack Stellar MPC wallet with an active USDC trustline and USDC treasury checks.
- Gaian QR Ph on-chain orders, verification and completed settlements.
- Multi-corridor quote routing (PH/VN/TH/BR) through the same API shape; VN/TH/BR need real rail payloads for a live payout.

There is no demo mode, demo wallet, simulated Face ID, or deterministic fixture fallback. Missing credentials, failed quotes, failed releases, and timeout errors are surfaced explicitly to the user. Live tranches and receipt pointers persist to Neon Postgres across restarts; the on-chain receipt itself is permanent.

---

## Security and production notes

- The platform secret is **server-side only**. In production, replace the hot key with a relayer or HSM-backed signer.
- Auth is passkey-first: `users`, `webauthn_credentials` (COSE + 65-byte P-256 public keys; never private keys), `auth_challenges` (SHA-256 hashes, 5-minute TTL, single-use, type-bound), `sessions` (SHA-256 token hashes, HTTP-only SameSite=Lax cookie, Secure on HTTPS) and DB-backed auth rate limits live in Neon. `/send`, `/cashout` and the remittance APIs require a session; escrow reads/writes, releases, cash-outs and receipts check owner scope and return 404 for other users' records. `/api/remittance/health` remains an unauthenticated liveness probe that exposes only configured/unconfigured status.
- The session authorizes reads, while releases and QR cash-outs require a fresh WebAuthn step-up assertion (`/api/auth/step-up/start` + `finish`) bound to the escrow, milestone, amount, QR payload and corridor. Step-up grants are single-use, hashed, expire after two minutes, and are consumed atomically before the external call; a stolen session cookie alone cannot release or cash out. The platform `G...` relayer still signs/submits Trustless Work releases and TulayBridge receipts; before real funds, move that hot key to a KMS/HSM relayer or an on-chain escrow that accepts smart-account (`C...`) authorization, and add passkey recovery (backup passkey + guardian/time-locked recovery). Passkey-only on testnet for now.
- The tranche store lives in Neon Postgres (Drizzle ORM, `pg` pool over the pooled connection). Idempotent release writes (`ON CONFLICT` upsert), DB-backed operation locks, and a conditional-UPDATE cash-out reservation with stale-reservation recovery prevent double settlement across concurrent requests and instances.
- A Gaian timeout or failure returns an error and never a placeholder payout. If a live request fails after submission, check the Gaian dashboard/order ID before retrying; the tranche cap is enforced immediately after the quote and before any order or Stellar payment is signed.
- The Fystack check verifies treasury liquidity; it does not create a withdrawal. A production payout rail would add an explicit withdrawal policy.
- V2 Trustless Work rejects `C...` approvers/releaseSigners. Tuláy uses a platform `G...` relayer signer. The browser smart account is created with a real WebAuthn passkey, but in this testnet build the platform relayer signs the TulayBridge receipt and submits the release.
- Every receiver needs a funded testnet account and a USDC trustline.
- Reflector supplies the USD tick; Gaian supplies the local FX quote. XLM/USD is not a PHP/VND/THB/BRL rate.
- The prefund path remains available behind `GAIAN_SETTLEMENT_MODE=prefund` but is **not** required and is not the default.

---

## Track positioning

- **Main Build Your Bridge track — Payments & Remittances.** The thesis: a remittance is not one payment; it is a programmable lifecycle. Tuláy shows the full path from a passkey-authorized USDC escrow to a local QR payout, with a unified on-chain proof.
- **Stellar Payments with Fystack & Gaian partner track.** Both partner APIs are used for real: Fystack for Stellar MPC custody and liquidity, Gaian for multi-corridor QR settlement on Stellar. QR Ph is live; VietQR, PromptPay and Pix are ready.
- **Multi-corridor expansion.** The corridor config is typed end-to-end, so adding a rail is a config + payload exercise, not a rewrite.

---

## Sources

- [Build Your Bridge hackathon — Rise In](https://www.risein.com/programs/build-your-bridge-hackathon)
- [Trustless Work V2 migration guide](https://docs.trustlesswork.com/trustless-work/v2/en/introduction/developer-resources/migrating-from-version-1)
- [Gaian v2 developer docs](https://developer.gaian.network/v2/introduction)
- [Fystack SDK docs](https://docs.fystack.io/quickstart)
- [OpenZeppelin Smart Account Kit](https://github.com/stellar/smart-account-kit)
- [Passkey Kit](https://github.com/stellar/passkey-kit)
- [Reflector docs](https://reflector.network/docs)
- [SEP-40 specification](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0040.md)
