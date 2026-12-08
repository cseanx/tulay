# Partner setup — the missing keys, step by step

This is the “teach me” guide for the three accounts we do not have yet. Do these in order. Every command runs from `apps/web`.

> **Never paste a secret into chat, a GitHub issue, or the repo.** Put it in `apps/web/.env.local`, which is gitignored. The example file is `apps/web/.env.example`.

---

## 0. Before you start

```bash
cd apps/web
cp .env.example .env.local
```

Keep `TULAY_DEMO=1` while you collect credentials. The app stays deterministic and every simulated result is labeled.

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

### One question for Trustless Work

Our code maps the sender’s `C...` smart account as `approver` and `releaseSigner`. V2 examples use `G...` signers. Ask them:

> We’re integrating Trustless Work V2 beta on testnet. Can an OpenZeppelin smart account (`C...`) be an `approver`/`releaseSigner`, with a separate `G...` account submitting the transaction? If yes, how should we build the approval/release XDR so the `C...` account signs the auth entry?

If the answer is no, use the fallback: the sender’s `G...` settlement wallet is the approver, and the passkey gates the server-side action. The README already describes this fallback.

---

## 2. Gaian — QR Ph sandbox keys and prefund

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
GAIAN_SETTLEMENT_MODE=prefund
GAIAN_COUNTRY=PH
GAIAN_SETTLEMENT_CURRENCY=USDC
```

### Create the Gaian user

```bash
npm run bootstrap:gaian
```

It will:

- create a tenant user,
- print `GAIAN_USER_ID=...`,
- show the per-market KYC status,
- try to read the prefund balance,
- print a hosted KYC link.

Copy the printed line into `.env.local`:

```bash
GAIAN_USER_ID=the_printed_id
```

Open the KYC link, complete the Philippines profile, then re-run `npm run bootstrap:gaian` and check that `PH` is no longer `NOT_STARTED`.

### Enable prefund

Gaian’s prefund order endpoint requires the tenant to be on the **prefund billing model**. It is not self-serve. Ask your Gaian account manager:

> Please enable prefund billing for our sandbox tenant so we can use `POST /api/v2/quote/prefund` and `POST /api/v2/orders/prefund`. We are building a USDC-to-PHP QR Ph demo on Stellar testnet, with Gaian as the fiat payout rail.

Once enabled, `getOrganizationBalance` will return a balance and the live quote/order flow can run.

> **Why prefund?** Gaian v2 does not list Stellar in its `chainId` set. The prefund flow is the intended bridge: Gaian pays PHP from the tenant balance, and the Stellar escrow release reconciles against that balance.

---

## 3. Fystack — MPC wallet and the Stellar probe

### Create the keys

1. Open **Fystack**: <https://app.fystack.io/>
2. Sign up and create/enter a workspace.
3. Open **API Keys**: <https://app.fystack.io/api-key>
4. Create an API key and copy the key and secret.
5. Note the **workspace ID** in the dashboard.

### Add them

```bash
FYSTACK_API_KEY=your_key
FYSTACK_API_SECRET=your_secret
FYSTACK_WORKSPACE_ID=your_workspace_id
FYSTACK_ENV=sandbox
```

### Run the probe

```bash
npm run probe:fystack
```

It creates an MPC wallet, waits for it, prints every asset/network, and explicitly says whether a Stellar/XLM asset exists.

- **If it finds Stellar:** send the output to Fystack support and ask them to confirm the network id, deposit address type and withdrawal flow. Do not send escrow USDC to it until they confirm.
- **If it finds no Stellar:** do not claim Fystack holds Stellar USDC. Keep the prefund reconciliation path and label the settlement leg. Send the output to Fystack support and ask:

> We’re building a Stellar USDC remittance demo. The TypeScript SDK (`@fystack/sdk 0.2.0`) exposes EVM, Bitcoin, Solana and Tron address types. Does the hosted platform support Stellar MPC wallets and USDC on Stellar? If yes, what network id and withdrawal parameters should we use? If no, is there a recommended Stellar settlement pattern?

### Why this matters

The PDF architecture assumes a “Fystack MPC treasury” that reconciles the Stellar release. That only works if Fystack can hold or receive Stellar USDC. Until the probe confirms it, the honest description is “Fystack MPC custody with a prefund reconciliation path,” not “Fystack settles Stellar USDC.”

---

## 4. OpenZeppelin Smart Account Kit — no signup

We chose **OpenZeppelin Smart Account Kit** for the sender wallet. The testnet defaults are already in `apps/web/.env.example`:

| Variable | Testnet default |
|---|---|
| `NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH` | `c514d35e…` (stellar-accounts v0.8.0) |
| `NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS` | `CC7EKIHQ…` |
| `NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL` | `https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev` |

The public relayer proxy sponsors fees. The browser runs the WebAuthn ceremony; no relayer secret is exposed.

To test a live smart account, set both demo flags to `0` **and** add at least one partner credential, then use **Create smart account** on `/send`. The escrow API stays in demo until a partner key is present; the wallet creation itself is real.

> **Bonus risk:** the PDF names a 3-tool ecosystem bonus that mentions Passkey Kit. We switched to Smart Account Kit because you asked. Confirm with the organizers that Smart Account Kit counts before claiming the bonus.

---

## 5. What each credential unlocks

| Credential | Unlocks | Still simulated without it |
|---|---|---|
| `TRUSTLESS_WORK_API_KEY` | Real V2 escrow deploy/fund | Escrow fixtures |
| `GAIAN_API_KEY` + `GAIAN_API_SECRET` + `GAIAN_USER_ID` | Real parse/quote/order | QR quote and PHP payout |
| Gaian prefund enabled | Real prefunded orders and balance | Order placement (quotes may still work) |
| `FYSTACK_API_KEY` + secret + workspace | Real MPC wallet and probe | Treasury/settlement |
| Smart Account Kit defaults | Real `C...` smart account creation | Demo wallet button |

---

## 6. The shortest path to a live demo

1. Trustless Work key → `npm run check:trustless`.
2. Gaian key pair → `npm run bootstrap:gaian` → add `GAIAN_USER_ID` → complete KYC → ask for prefund.
3. Fystack key pair → `npm run probe:fystack` → record the result.
4. Add a funded platform signer secret for Trustless Work submissions (testnet only). The deployed contract already uses the funded `tulay-deployer` identity. To put its secret in `.env.local` without printing it:

   ```powershell
   $secret = (stellar keys secret tulay-deployer).Trim()
   Add-Content apps/web/.env.local "STELLAR_PLATFORM_SECRET=$secret"
   ```

   Or add `STELLAR_PLATFORM_SECRET=...` manually. Never commit `.env.local`.
5. Set `TULAY_DEMO=0` and `NEXT_PUBLIC_TULAY_DEMO=0`.
6. Run the two flows again and verify every live result is marked as live, not simulated.

If a partner is slow, keep `TULAY_DEMO=1` and use the labeled fixtures. A working, honest demo beats a broken “live” one.
