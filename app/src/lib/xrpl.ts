import { Client, OfferCreateFlags, Wallet as XrplWallet, type SubmittableTransaction } from "xrpl";
import { EXPLORER, RLUSD_CURRENCY, RLUSD_ISSUER, XRPL_NETWORK_ID, XRPL_WS, txUrl } from "./config";
import type { IssuedAmount, LedgerAmount } from "./settlement";

export { EXPLORER, txUrl };

// ---------------------------------------------------------------- connection

let client: Client | null = null;
let connecting: Promise<void> | null = null;

/** One shared websocket, reconnected on demand. */
export async function xrplClient(): Promise<Client> {
  client ??= new Client(XRPL_WS, { connectionTimeout: 15_000 });
  if (!client.isConnected()) {
    connecting ??= client.connect().finally(() => (connecting = null));
    await connecting;
  }
  return client;
}

export async function closeClient() {
  await client?.disconnect();
  client = null;
}

// ---------------------------------------------------------------- wallets

export type WalletKind = "gem" | "guest";
export interface Wallet {
  kind: WalletKind;
  address: string;
  /** Signs a fully prepared transaction and returns the signed blob. Never submits it. */
  sign: (tx: SubmittableTransaction) => Promise<string>;
}

const GUEST_KEY = "noct402.guest.seed";

export function walletFromSeed(seed: string): Wallet {
  const w = XrplWallet.fromSeed(seed);
  return { kind: "guest", address: w.classicAddress, sign: async (tx) => w.sign(tx).tx_blob };
}

/** A throwaway testnet wallet kept in this browser, funded by the XRPL testnet faucet. */
export async function connectGuest(): Promise<Wallet> {
  let seed = localStorage.getItem(GUEST_KEY);
  if (!seed) {
    seed = XrplWallet.generate().seed!;
    localStorage.setItem(GUEST_KEY, seed);
  }
  const wallet = walletFromSeed(seed);
  if (!(await getAccount(wallet.address)).exists) await (await xrplClient()).fundWallet(XrplWallet.fromSeed(seed));
  return wallet;
}

export function forgetGuest() {
  localStorage.removeItem(GUEST_KEY);
}

export async function connectGem(): Promise<Wallet> {
  const gem = await import("@gemwallet/api");
  if (!(await gem.isInstalled()).result.isInstalled) throw new Error("GemWallet isn't installed in this browser.");
  const network = (await gem.getNetwork()).result;
  if (!network) throw new Error("You declined the connection in GemWallet.");
  if (network.chain !== "XRPL" || network.network !== "Testnet") {
    throw new Error("Switch GemWallet to XRPL Testnet, then connect again.");
  }
  const address = (await gem.getAddress()).result?.address;
  if (!address) throw new Error("You declined the connection in GemWallet.");
  return {
    kind: "gem",
    address,
    sign: async (tx) => {
      type GemTx = Parameters<typeof gem.signTransaction>[0]["transaction"];
      const res = await gem.signTransaction({ transaction: tx as unknown as GemTx });
      if (!res.result?.signature) throw new Error("You declined the signature.");
      return res.result.signature;
    },
  };
}

// ---------------------------------------------------------------- reads

export interface Account {
  exists: boolean;
  drops: bigint;
  /** XRP the ledger locks while the account exists. */
  reserveDrops: bigint;
  spendableDrops: bigint;
  ownerCount: number;
  sequence: number;
  /** null when there is no trust line yet. */
  rlusd: { balance: string; limit: string } | null;
}

const isNotFound = (e: unknown) => (e as { data?: { error?: string } })?.data?.error === "actNotFound";

export async function getAccount(address: string): Promise<Account> {
  const c = await xrplClient();
  try {
    const [info, lines, server] = await Promise.all([
      c.request({ command: "account_info", account: address, ledger_index: "validated" }),
      c.request({ command: "account_lines", account: address, peer: RLUSD_ISSUER, ledger_index: "validated" }),
      c.request({ command: "server_state" }),
    ]);
    const a = info.result.account_data;
    const ledger = server.result.state.validated_ledger;
    if (!ledger) throw new Error("XRPL testnet didn't return its reserve settings. Try again.");
    const drops = BigInt(a.Balance);
    const reserveDrops = BigInt(ledger.reserve_base) + BigInt(ledger.reserve_inc) * BigInt(a.OwnerCount);
    const line = lines.result.lines.find((l) => l.currency === RLUSD_CURRENCY);
    return {
      exists: true,
      drops,
      reserveDrops,
      spendableDrops: drops > reserveDrops ? drops - reserveDrops : 0n,
      ownerCount: a.OwnerCount,
      sequence: a.Sequence,
      rlusd: line ? { balance: line.balance, limit: line.limit } : null,
    };
  } catch (e) {
    if (!isNotFound(e)) throw e;
    return { exists: false, drops: 0n, reserveDrops: 0n, spendableDrops: 0n, ownerCount: 0, sequence: 0, rlusd: null };
  }
}

export interface HistoryItem {
  hash: string;
  type: string;
  ok: boolean;
  result: string;
  date: Date | null;
  /** Only set for payments. */
  direction?: "in" | "out";
  counterparty?: string;
  amount?: LedgerAmount;
  hasInvoice: boolean;
}

const RIPPLE_EPOCH = 946_684_800;

export async function getHistory(address: string, limit = 12): Promise<HistoryItem[]> {
  const c = await xrplClient();
  try {
    const res = await c.request({ command: "account_tx", account: address, limit, ledger_index_min: -1, ledger_index_max: -1 });
    return res.result.transactions.map((entry) => {
      const e = entry as unknown as Record<string, unknown>;
      const tx = (e.tx_json ?? e.tx ?? {}) as Record<string, unknown>;
      const meta = (typeof e.meta === "object" && e.meta ? e.meta : {}) as Record<string, unknown>;
      const result = String(meta.TransactionResult ?? "unknown");
      const payment = tx.TransactionType === "Payment";
      const out = tx.Account === address;
      return {
        hash: String(e.hash ?? tx.hash ?? ""),
        type: String(tx.TransactionType ?? "Unknown"),
        ok: result === "tesSUCCESS",
        result,
        date: typeof tx.date === "number" ? new Date((tx.date + RIPPLE_EPOCH) * 1000) : null,
        direction: payment ? (out ? "out" : "in") : undefined,
        counterparty: payment ? String(out ? tx.Destination : tx.Account) : undefined,
        amount: payment ? (meta.delivered_amount as LedgerAmount | undefined) : undefined,
        hasInvoice: typeof tx.InvoiceID === "string",
      };
    });
  } catch (e) {
    if (isNotFound(e)) return [];
    throw e;
  }
}

// ---------------------------------------------------------------- writes

/** Fills in the fee, sequence and expiry, and refuses to continue on the wrong network. */
export async function prepare<T extends SubmittableTransaction>(tx: T, expiresInSeconds?: number): Promise<T> {
  const c = await xrplClient();
  const server = await c.request({ command: "server_info" });
  if (server.result.info.network_id !== XRPL_NETWORK_ID) throw new Error("The XRPL server isn't on testnet, so nothing was signed.");
  const filled = await c.autofill(tx);
  if (!filled.Fee || BigInt(filled.Fee) > 10_000n) throw new Error("The network fee is unusually high, so nothing was signed.");
  if (expiresInSeconds) {
    const latest = server.result.info.validated_ledger?.seq;
    if (!latest) throw new Error("XRPL testnet didn't return its latest ledger. Try again.");
    filled.LastLedgerSequence = latest + Math.ceil(expiresInSeconds / 5) + 2;
  }
  return filled;
}

export interface TxResult<T> {
  value: T;
  hash?: string;
}

async function send(wallet: Wallet, tx: SubmittableTransaction): Promise<TxResult<true>> {
  const blob = await wallet.sign(await prepare(tx));
  const res = await (await xrplClient()).submitAndWait(blob);
  const meta = res.result.meta;
  const code = meta && typeof meta === "object" ? meta.TransactionResult : "unknown";
  if (code !== "tesSUCCESS") throw new Error(`XRPL rejected the transaction (${code})`);
  return { value: true, hash: res.result.hash };
}

/** Opens the RLUSD trust line. An XRPL account can't hold a token until it has one. */
export function openTrustLine(wallet: Wallet) {
  return send(wallet, {
    TransactionType: "TrustSet",
    Account: wallet.address,
    LimitAmount: { currency: RLUSD_CURRENCY, issuer: RLUSD_ISSUER, value: "1000000" },
  });
}

/** XRP (in drops) needed to buy `rlusd` at the current order book, plus 3% for price movement. */
export async function quoteRlusd(rlusd: number): Promise<bigint> {
  const c = await xrplClient();
  const book = await c.request({
    command: "book_offers",
    taker_gets: { currency: RLUSD_CURRENCY, issuer: RLUSD_ISSUER },
    taker_pays: { currency: "XRP" },
    limit: 30,
  });
  let need = rlusd;
  let drops = 0;
  for (const o of book.result.offers) {
    // Offers whose owner can't cover them report a smaller funded amount.
    const gets = Number(((o.taker_gets_funded ?? o.TakerGets) as IssuedAmount).value);
    const pays = Number((o.taker_pays_funded ?? o.TakerPays) as string);
    if (!(gets > 0)) continue;
    const take = Math.min(need, gets);
    drops += pays * (take / gets);
    need -= take;
    if (need <= 1e-9) return BigInt(Math.ceil(drops * 1.03));
  }
  throw new Error("Nobody is selling enough test RLUSD right now. Use the RLUSD faucet instead.");
}

/** Buys test RLUSD with test XRP on XRPL's built-in exchange. Fills completely or not at all. */
export async function buyRlusd(wallet: Wallet, rlusd: number) {
  return send(wallet, {
    TransactionType: "OfferCreate",
    Account: wallet.address,
    TakerPays: { currency: RLUSD_CURRENCY, issuer: RLUSD_ISSUER, value: String(rlusd) },
    TakerGets: (await quoteRlusd(rlusd)).toString(),
    Flags: OfferCreateFlags.tfFillOrKill,
  });
}

// ---------------------------------------------------------------- formatting

export const short = (a: string) => `${a.slice(0, 5)}…${a.slice(-4)}`;

const number = (n: number, max: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: max });
export const fmtXrp = (drops: bigint | string, max = 2) => number(Number(drops) / 1e6, max);
export const fmtRlusd = (value: string, max = 2) => number(Number(value), max);

export function fmtAmount(a: LedgerAmount): string {
  if (typeof a === "string") return `${fmtXrp(a, 6)} XRP`;
  return `${fmtRlusd(a.value, 6)} ${a.currency === RLUSD_CURRENCY ? "RLUSD" : a.currency.slice(0, 6)}`;
}
