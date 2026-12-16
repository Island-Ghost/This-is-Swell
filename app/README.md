# Noct402 web app

An XRPL testnet wallet and x402 payment screen. You can hold XRP and RLUSD, get a price from a paid API, pay it on XRPL, and check the payment against the ledger.

The private KYC and budget proofs are **not connected yet**, and the app says so wherever it matters.

## Run it

Needs Node 22 or 24.

```bash
cd app
npm install
npm run setup:merchant   # creates the testnet wallet that receives demo payments, saved in .env.local
npm run dev
```

Open http://localhost:3000, choose **Open the app**, then **Try a guest wallet**. Open the RLUSD trust line, buy some RLUSD, and go to **Pay an API**.

## Check it

```bash
npm test               # payment checks, no network
npm run test:testnet   # real XRPL testnet payments through the t54 facilitator, about a minute
npm run typecheck && npm run lint && npm run build
```

## Where things are

| File | What it does |
|---|---|
| `src/lib/config.ts` | Network, RLUSD issuer, source tag, explorer |
| `src/lib/xrpl.ts` | Wallets, balances, trust line, buying RLUSD, history |
| `src/lib/x402.ts` | Gets a price, signs the payment, sends it |
| `src/lib/settlement.ts` | Compares a ledger transaction with its quote |
| `src/lib/merchant.ts` | The demo paid API. The proof check will go here |

## Limits

- Testnet only. The guest wallet's key is stored unencrypted in the browser.
- The demo API keeps invoices in memory, so run it as a single server. A restart forgets unpaid invoices.
- GemWallet support has not been tested with the real extension.

The visual design started from the web app in [Verifieddanny/ajo](https://github.com/Verifieddanny/ajo).
