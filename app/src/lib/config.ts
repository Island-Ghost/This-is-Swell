/** XRPL testnet only. Nothing in this app can reach mainnet. */
export const XRPL_NETWORK = "xrpl:1" as const;
export const XRPL_NETWORK_ID = 1;
export const XRPL_WS = "wss://s.altnet.rippletest.net:51233";
export const XRPL_RPC = "https://s.altnet.rippletest.net:51234/";
export const EXPLORER = "https://testnet.xrpl.org";

/** RLUSD needs its 40-character hex code on XRPL, because the name is longer than three letters. */
export const RLUSD_CURRENCY = "524C555344000000000000000000000000000000";

/**
 * The issuer the official faucet (tryrlusd.com) uses. XRPL testnet was reset on 26 November 2026, and the
 * earlier issuer, rQhWct2fv4Vc4KRjRgMrxa8xPN9Zx9iLKV, has had no RLUSD in circulation since.
 */
export const RLUSD_ISSUER = "rpcFL7MzZvGYFCihoUx9nrhhgAp4nSDdvG";
export const RLUSD_FAUCET = "https://tryrlusd.com";

/** Marks x402 payments made through this project, so they can be counted on the ledger. */
export const SOURCE_TAG = 20260601;
export const DEFAULT_FACILITATOR = "https://xrpl-facilitator-testnet.t54.ai";

export const txUrl = (hash: string) => `${EXPLORER}/transactions/${hash}`;
export const accountUrl = (address: string) => `${EXPLORER}/accounts/${address}`;
