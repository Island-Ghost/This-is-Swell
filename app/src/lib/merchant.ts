import {
  encodePaymentRequiredHeader,
  decodePaymentSignatureHeader,
  FacilitatorClient,
  HEADER_PAYMENT_REQUIRED,
  HEADER_PAYMENT_RESPONSE,
  HEADER_PAYMENT_SIGNATURE,
  jsonCanonicalStringify,
  base64EncodeUtf8,
  type PaymentPayload,
  type PaymentRequired,
  type PaymentRequirements,
} from "x402-xrpl";
import { DEFAULT_FACILITATOR, RLUSD_CURRENCY, RLUSD_ISSUER, SOURCE_TAG, XRPL_NETWORK, XRPL_RPC } from "./config";
import { checkSettlement, toLedgerPayment } from "./settlement";

/**
 * A small paid API that settles for real on XRPL testnet through the t54 facilitator.
 *
 * TODO(real): it does not check any Noct402 proof yet. The zero-knowledge KYC and budget check belongs
 * between "known invoice" and "verify" below, before the facilitator sees the payment.
 * TODO(real): invoices live in memory, so they are lost on restart and can't be shared between servers.
 * The gateway's SQLite store replaces this.
 */
export const PRICES = {
  rlusd: { asset: RLUSD_CURRENCY, amount: "0.05", issuer: RLUSD_ISSUER, label: "RLUSD" },
  xrp: { asset: "XRP", amount: "50000", issuer: undefined, label: "XRP" },
} as const;
export type DemoAsset = keyof typeof PRICES;

const QUOTE_SECONDS = 300;
type Invoice = { req: PaymentRequirements; resource: string; expiresAt: number };
const store = globalThis as typeof globalThis & { __noct402Invoices?: Map<string, Invoice> };
const invoices = (store.__noct402Invoices ??= new Map());

const refuse = (status: number, error: string, settlementAttempted = false) =>
  Response.json({ error, settlementAttempted }, { status });

export async function handlePaidRequest(request: Request, asset: string): Promise<Response> {
  if (!Object.hasOwn(PRICES, asset)) return refuse(404, "There's no paid API at this address.");
  const payTo = process.env.XRPL_PAY_TO;
  if (!payTo) return refuse(503, "The demo API has no receiving wallet yet. Run `npm run setup:merchant` in the app folder, then restart.");

  const resource = new URL(request.url);
  resource.search = "";
  const header = request.headers.get(HEADER_PAYMENT_SIGNATURE);
  if (!header) return quote(asset as DemoAsset, payTo, resource.href);

  let payload: PaymentPayload;
  try {
    payload = decodePaymentSignatureHeader(header);
  } catch {
    return refuse(400, "The payment header couldn't be read.");
  }
  const invoiceId = payload.payload?.invoiceId;
  const invoice = typeof invoiceId === "string" ? invoices.get(invoiceId) : undefined;
  if (!invoice || invoice.resource !== resource.href) return refuse(402, "That invoice is unknown or already used.");
  if (invoice.expiresAt < Date.now()) return refuse(402, "That invoice has expired.");
  if (jsonCanonicalStringify(payload.accepted) !== jsonCanonicalStringify(invoice.req)) {
    return refuse(402, "The payment doesn't match the quote.");
  }

  // One invoice, one attempt. Removing it before any `await` stops two requests from sharing it.
  invoices.delete(invoiceId as string);

  // Everything sent to the facilitator uses the stored quote, never the caller's copy.
  const facilitator = new FacilitatorClient({
    baseUrl: process.env.XRPL_FACILITATOR_URL || DEFAULT_FACILITATOR,
    timeoutMs: 60_000,
  });
  const params = { paymentHeader: header, paymentRequirements: invoice.req };
  try {
    const verdict = await facilitator.verify(params);
    if (!verdict.isValid) return refuse(402, `The payment was refused (${verdict.invalidReason ?? "no reason given"}).`);
  } catch {
    return refuse(502, "The payment service couldn't check the payment.");
  }

  let hash: string;
  let payer: string | null | undefined;
  try {
    const settled = await facilitator.settle(params);
    if (!settled.success || !settled.transaction) {
      return refuse(402, `The payment didn't settle (${settled.errorReason ?? "no reason given"}).`, true);
    }
    hash = settled.transaction;
    payer = settled.payer;
  } catch {
    return refuse(502, "The payment service didn't confirm the payment.", true);
  }

  // Don't take the facilitator's word for it: read the transaction from XRPL.
  if (!(await confirmOnLedger(hash, invoice.req))) return refuse(502, "The payment couldn't be confirmed on XRPL.", true);

  return Response.json(await ledgerReport(), {
    headers: {
      "cache-control": "no-store",
      [HEADER_PAYMENT_RESPONSE]: base64EncodeUtf8(
        JSON.stringify({ success: true, transaction: hash, network: XRPL_NETWORK, payer: payer ?? "" }),
      ),
    },
  });
}

function quote(asset: DemoAsset, payTo: string, resource: string): Response {
  for (const [id, i] of invoices) if (i.expiresAt < Date.now()) invoices.delete(id);
  const price = PRICES[asset];
  const invoiceId = crypto.randomUUID().replaceAll("-", "").toUpperCase();
  const req: PaymentRequirements = {
    scheme: "exact",
    network: XRPL_NETWORK,
    asset: price.asset,
    amount: price.amount,
    payTo,
    maxTimeoutSeconds: QUOTE_SECONDS,
    extra: { invoiceId, sourceTag: SOURCE_TAG, ...(price.issuer ? { issuer: price.issuer } : {}) },
  };
  invoices.set(invoiceId, { req, resource, expiresAt: Date.now() + QUOTE_SECONDS * 1000 });
  const body: PaymentRequired = {
    x402Version: 2,
    resource: { url: resource, description: "Live XRPL testnet report", mimeType: "application/json" },
    accepts: [req],
    error: "Payment required",
  };
  return Response.json(body, {
    status: 402,
    headers: { "cache-control": "no-store", [HEADER_PAYMENT_REQUIRED]: encodePaymentRequiredHeader(body) },
  });
}

async function rpc(method: string, params: object): Promise<Record<string, unknown>> {
  const res = await fetch(XRPL_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ method, params: [params] }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  return ((await res.json()) as { result: Record<string, unknown> }).result;
}

async function confirmOnLedger(hash: string, req: PaymentRequirements): Promise<boolean> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const tx = await rpc("tx", { transaction: hash }).catch(() => null);
    if (tx?.validated === true) return (await checkSettlement(toLedgerPayment(tx), req)).every((c) => c.ok);
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

/** What the caller paid for: the state of the latest final ledger. */
async function ledgerReport() {
  const r = await rpc("ledger", { ledger_index: "validated", transactions: true }).catch(() => null);
  const ledger = r?.ledger as { close_time_iso?: string; transactions?: unknown[]; total_coins?: string } | undefined;
  return {
    report: "XRPL testnet, latest final ledger",
    ledger: r?.ledger_index ?? null,
    closedAt: ledger?.close_time_iso ?? null,
    transactions: ledger?.transactions?.length ?? null,
  };
}
