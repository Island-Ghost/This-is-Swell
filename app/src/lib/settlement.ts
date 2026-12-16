import type { PaymentRequirements } from "x402-xrpl";
import { RLUSD_CURRENCY, RLUSD_ISSUER } from "./config";

export type IssuedAmount = { currency: string; issuer: string; value: string };
export type LedgerAmount = string | IssuedAmount;

/** A transaction as XRPL returns it, reduced to the fields a payment check needs. */
export interface LedgerPayment {
  validated: boolean;
  result?: string;
  type?: string;
  account?: string;
  destination?: string;
  invoiceId?: string;
  sourceTag?: number;
  delivered?: LedgerAmount;
}

export interface Check {
  label: string;
  ok: boolean;
}

/** XRPL stores the invoice ID as its SHA-256 hash, because the field is exactly 32 bytes. */
export async function invoiceField(invoiceId: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(invoiceId));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

const extraOf = (req: PaymentRequirements) => (req.extra ?? {}) as Record<string, unknown>;

/** The amount a quote asks for, in XRPL's own format. Throws for any asset this app doesn't handle. */
export function quotedAmount(req: PaymentRequirements): LedgerAmount {
  if (req.asset === "XRP") {
    if (!/^[1-9]\d*$/.test(req.amount)) throw new Error("The quote has an invalid XRP amount.");
    return req.amount;
  }
  if (req.asset.toUpperCase() !== RLUSD_CURRENCY) throw new Error("This quote asks for a token this app doesn't support.");
  if (extraOf(req).issuer !== RLUSD_ISSUER) throw new Error("This quote names an RLUSD issuer this app doesn't recognise.");
  if (!/^\d+(\.\d+)?$/.test(req.amount) || Number(req.amount) <= 0) throw new Error("The quote has an invalid RLUSD amount.");
  return { currency: RLUSD_CURRENCY, issuer: RLUSD_ISSUER, value: req.amount };
}

/** "0.050" and "0.05" are the same amount. */
const decimal = (v: string) => v.replace(/^0+(?=\d)/, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

export function sameAmount(a: LedgerAmount | undefined, b: LedgerAmount): boolean {
  if (a === undefined) return false;
  if (typeof a === "string" || typeof b === "string") return a === b;
  return a.currency.toUpperCase() === b.currency.toUpperCase() && a.issuer === b.issuer && decimal(a.value) === decimal(b.value);
}

/**
 * Compares a transaction on the ledger with the quote it is meant to pay.
 * Uses the delivered amount, not the requested one, so a partial payment can't pass as a full one.
 */
export async function checkSettlement(tx: LedgerPayment, req: PaymentRequirements): Promise<Check[]> {
  const extra = extraOf(req);
  const invoiceId = typeof extra.invoiceId === "string" ? extra.invoiceId : "";
  return [
    { label: "Final on XRPL", ok: tx.validated && tx.type === "Payment" && tx.result === "tesSUCCESS" },
    { label: "Paid to the quoted address", ok: tx.destination === req.payTo },
    { label: "Full quoted amount delivered", ok: sameAmount(tx.delivered, quotedAmount(req)) },
    { label: "Tied to this invoice", ok: invoiceId !== "" && tx.invoiceId === (await invoiceField(invoiceId)) },
    { label: "Carries the quoted source tag", ok: extra.sourceTag === undefined || tx.sourceTag === Number(extra.sourceTag) },
  ];
}

/** Reads the raw result of XRPL's `tx` method (API v1 and v2 put the fields in different places). */
export function toLedgerPayment(raw: unknown): LedgerPayment {
  const r = raw as Record<string, unknown>;
  const tx = (r.tx_json ?? r) as Record<string, unknown>;
  const meta = (r.meta ?? {}) as Record<string, unknown>;
  return {
    validated: r.validated === true,
    result: meta.TransactionResult as string | undefined,
    type: tx.TransactionType as string | undefined,
    account: tx.Account as string | undefined,
    destination: tx.Destination as string | undefined,
    invoiceId: tx.InvoiceID as string | undefined,
    sourceTag: tx.SourceTag as number | undefined,
    delivered: meta.delivered_amount as LedgerAmount | undefined,
  };
}
