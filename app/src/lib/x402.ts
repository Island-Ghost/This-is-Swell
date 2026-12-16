import {
  buildPaymentSignatureHeaderForSignedBlob,
  decodePaymentRequiredHeader,
  decodePaymentResponseHeader,
  HEADER_PAYMENT_REQUIRED,
  HEADER_PAYMENT_RESPONSE,
  HEADER_PAYMENT_SIGNATURE,
  type PaymentRequired,
  type PaymentRequirements,
} from "x402-xrpl";
import { decode, hashes, type Payment } from "xrpl";
import { XRPL_NETWORK } from "./config";
import { checkSettlement, invoiceField, quotedAmount, sameAmount, toLedgerPayment, type Check, type LedgerAmount } from "./settlement";
import { prepare, xrplClient, type Wallet } from "./xrpl";

export interface Quote {
  url: string;
  description?: string;
  invoiceId: string;
  amount: LedgerAmount;
  expiresAt: number;
  req: PaymentRequirements;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Calls an API without paying and reads the price from its 402 response. */
export async function requestQuote(url: string, fetchImpl: Fetch = fetch): Promise<Quote> {
  let res: Response;
  try {
    res = await fetchImpl(url);
  } catch {
    throw new Error("Couldn't reach that address. If it's on another site, it has to allow requests from browsers.");
  }
  if (res.status !== 402) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `That address didn't ask for a payment (it returned HTTP ${res.status}).`);
  }
  const header = res.headers.get(HEADER_PAYMENT_REQUIRED);
  const body = header ? decodePaymentRequiredHeader(header) : ((await res.json()) as PaymentRequired);
  const req = body.accepts?.find((r) => r.network === XRPL_NETWORK && r.scheme === "exact");
  if (!req) throw new Error("That API doesn't accept payments on XRPL testnet.");
  const invoiceId = req.extra?.invoiceId;
  if (typeof invoiceId !== "string" || !invoiceId) throw new Error("The quote has no invoice ID, so a payment couldn't be tied to it.");
  return {
    url,
    description: body.resource?.description ?? undefined,
    invoiceId,
    amount: quotedAmount(req),
    expiresAt: Date.now() + req.maxTimeoutSeconds * 1000,
    req,
  };
}

/** Builds the XRPL payment for a quote, with the invoice in both the InvoiceID field and a memo. */
export async function paymentFor(account: string, quote: Quote): Promise<Payment> {
  const { req, invoiceId, amount } = quote;
  const extra = req.extra ?? {};
  return {
    TransactionType: "Payment",
    Account: account,
    Destination: req.payTo,
    Amount: amount,
    ...(typeof amount === "string" ? {} : { SendMax: amount }),
    ...(extra.sourceTag !== undefined ? { SourceTag: Number(extra.sourceTag) } : {}),
    ...(extra.destinationTag !== undefined ? { DestinationTag: Number(extra.destinationTag) } : {}),
    InvoiceID: await invoiceField(invoiceId),
    Memos: [{ Memo: { MemoData: Array.from(new TextEncoder().encode(invoiceId), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase() } }],
  };
}

export interface SignedPayment {
  hash: string;
  header: string;
}

/** Signs the payment but doesn't submit it. The API's facilitator submits it after checking it. */
export async function signPayment(wallet: Wallet, quote: Quote): Promise<SignedPayment> {
  const seconds = Math.floor((quote.expiresAt - Date.now()) / 1000);
  if (seconds < 20) throw new Error("This quote has expired. Ask for a new one.");
  const tx = await prepare(await paymentFor(wallet.address, quote), seconds);
  const blob = await wallet.sign(tx);

  // A browser wallet may change the transaction before signing, so check what was actually signed.
  const signed = decode(blob) as unknown as Payment;
  if (
    signed.Account !== wallet.address ||
    signed.Destination !== tx.Destination ||
    signed.InvoiceID !== tx.InvoiceID ||
    !sameAmount(signed.Amount as LedgerAmount, quote.amount)
  ) {
    throw new Error("The wallet signed something different from the quote, so it wasn't sent.");
  }
  return {
    hash: hashes.hashSignedTx(blob),
    header: buildPaymentSignatureHeaderForSignedBlob({ req: quote.req, signedTxBlob: blob, invoiceId: quote.invoiceId }),
  };
}

export type PayResult =
  | { status: "paid"; hash: string; data: unknown }
  /** The API refused and reported that nothing was submitted. */
  | { status: "refused"; reason: string }
  /** The payment may still go through. Look the hash up on the ledger before paying again. */
  | { status: "unknown"; hash: string; reason: string };

/** Sends the signed payment to the API. Never signs or sends a second payment by itself. */
export async function sendPayment(quote: Quote, payment: SignedPayment, fetchImpl: Fetch = fetch): Promise<PayResult> {
  let res: Response;
  try {
    res = await fetchImpl(quote.url, { headers: { [HEADER_PAYMENT_SIGNATURE]: payment.header } });
  } catch {
    return { status: "unknown", hash: payment.hash, reason: "The connection dropped after the payment was sent." };
  }
  const body = (await res.json().catch(() => null)) as { error?: string; settlementAttempted?: boolean } | null;
  if (!res.ok) {
    const reason = body?.error ?? `The API returned HTTP ${res.status}.`;
    if (body?.settlementAttempted === false) return { status: "refused", reason };
    return { status: "unknown", hash: payment.hash, reason };
  }
  const header = res.headers.get(HEADER_PAYMENT_RESPONSE);
  const settlement = header ? decodePaymentResponseHeader(header) : null;
  return { status: "paid", hash: settlement?.transaction || payment.hash, data: body };
}

/** Reads the transaction from XRPL and checks it against the quote, without trusting the API. */
export async function verifyOnLedger(hash: string, quote: Quote): Promise<Check[] | null> {
  try {
    const res = await (await xrplClient()).request({ command: "tx", transaction: hash });
    return checkSettlement(toLedgerPayment(res.result), quote.req);
  } catch (e) {
    if ((e as { data?: { error?: string } })?.data?.error === "txnNotFound") return null;
    throw e;
  }
}
