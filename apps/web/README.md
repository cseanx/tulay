# Tuláy web app

Next.js 15 App Router frontend and live testnet server adapters for Tuláy.

See the root [`README.md`](../../README.md) for the full project, quick start, architecture and environment setup.

```bash
cp .env.example .env.local
npm run check:env
npm run dev
```

The app is **live Stellar testnet only**. There is no demo mode or simulated fallback: every remittance action requires the stage access code and uses the real testnet adapters configured in `.env.local`. Missing credentials are reported as errors instead of placeholder payouts.
