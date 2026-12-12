# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: Stellar Build Your Bridge 2026 judges and Demo Day viewers evaluating the submission — they must grasp the mechanism quickly, trust the honesty of live-vs-simulated labeling, and be able to replay the 90-second demo flow themselves.

In-product personas (demonstration, not real users): a sender locking USDC against milestones (family remittances, remote work and micro-grants, merchant pay) and a recipient cashing out a released tranche through a national QR rail.

## Product Purpose

Tuláy (Tagalog: bridge) is a borderless programmable cross-border QR settlement protocol on Stellar and Soroban. A sender locks USDC in a Trustless Work milestone escrow with a passkey; every escrow writes an oracle-attested TulayBridge receipt priced by Reflector SEP-40; a release is checked against the Fystack MPC treasury; the recipient cashes out a released tranche through a national QR rail (QR Ph live; VietQR, PromptPay, Pix ready) and receives a unified proof of settlement. Success at Demo Day: a judge understands the full lifecycle in 90 seconds and believes nothing is faked.

## Positioning

A remittance is a programmable lifecycle, not one payment: milestone escrow → oracle-attested receipt → custody-checked release → local QR settlement, joined into one on-chain proof. The recipient never touches crypto — they settle through the QR code already in their wallet.

## Operating Context

- Hackathon submission for Stellar Build Your Bridge 2026 (Payments & Remittances main track, plus the Fystack & Gaian partner track); Demo Day replay of a scripted 90-second flow: landing → send → release → cashout → unified receipt → status.
- The app defaults to `TULAY_DEMO=1`: deterministic SIMULATED SANDBOX with visible labels. Live testnet proofs exist and are linked in README; demo mode must never look live.
- Judged partly on honesty: every simulated result is labeled; explorer links appear only for real transaction hashes.

## Capabilities and Constraints

- Four surfaces: `/` landing, `/send` sender console, `/cashout` multi-corridor cash-out console, `/status` integration map.
- Existing capabilities that must keep working: demo wallet (OpenZeppelin smart account), corridor presets, milestone split, Face ID simulation, escrow lock + TulayBridge receipt, tranche release, quote lock, QR paste/scan, settlement timeline, unified receipt, Fystack probe.
- Corridors: PH/QR Ph (LIVE), VN/VietQR, TH/PromptPay, BR/Pix (READY) — typed config in `apps/web/lib/format.ts`.
- Stack: Next.js 15 App Router, React 19, Tailwind CSS 4 tokens, lucide-react; API routes and `lib/` business logic are fixed; this redesign is presentation-only.
- The tranche store is an in-memory demo map; a server restart clears it. The on-chain receipt is permanent.

## Brand Commitments

- The name Tuláy and the bridge idea are binding (user-confirmed). Visual execution of the bridge is free.
- Factual attribution stays true in content: built by RA!N Studio / Systems for Stellar Build Your Bridge 2026. "by TOOL.AI" appears under the wordmark today but is not a binding commitment.
- The current cream/teal/coral palette is NOT binding; the redesign replaces the visual world.

## Evidence on Hand

- Real testnet proofs in README: deployed TulayBridge contract, Reflector CEX oracle, live Trustless Work escrows, Fystack MPC wallet, two completed Gaian QR Ph orders (₱1,000 and ₱100), 100 USDC reconciliation, 8/8 contract host tests.
- Deterministic demo fixtures in `apps/web/lib/demo.ts`; no real user stories, testimonials, photos, or marketing assets exist — future work must not fabricate any.

## Product Principles

- Honesty is the product: labels for simulated vs live are part of the design, never decoration to strip.
- Finish the last mile: every surface shows the sender→recipient journey, not just the send.
- Milestones are the rhythm: tranches, not lump sums.
- One lifecycle, four layers: escrow, receipt, custody, and settlement read as one flow.

## Accessibility & Inclusion

Brief-confirmed requirements: keyboard operability, visible focus, semantic landmarks/headings, label/input association, `aria-live` for async status, ≥4.5:1 body-text contrast, reduced motion, responsive 360–1440 px, ≥44 px touch targets.
