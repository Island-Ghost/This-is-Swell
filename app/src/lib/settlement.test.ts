import { describe, expect, it } from "vitest";
import type { PaymentRequirements } from "x402-xrpl";
import { RLUSD_CURRENCY, RLUSD_ISSUER } from "./config";
import { checkSettlement, invoiceField, quotedAmount, type LedgerPayment } from "./settlement";

const req: PaymentRequirements = {
  scheme: "exact",
  network: "xrpl:1",
  asset: RLUSD_CURRENCY,
  amount: "0.05",
  payTo: "rMerchant",
  maxTimeoutSeconds: 300,
  extra: { invoiceId: "INVOICE-A", issuer: RLUSD_ISSUER, sourceTag: 20260601 },
};
const rlusd = (value: string, issuer = RLUSD_ISSUER) => ({ currency: RLUSD_CURRENCY, issuer, value });

const good = async (): Promise<LedgerPayment> => ({
  validated: true,
  result: "tesSUCCESS",
  type: "Payment",
  destination: "rMerchant",
  invoiceId: await invoiceField("INVOICE-A"),
  sourceTag: 20260601,
  delivered: rlusd("0.05"),
});
const passes = async (change: Partial<LedgerPayment>) =>
  (await checkSettlement({ ...(await good()), ...change }, req)).every((c) => c.ok);

describe("checkSettlement", () => {
  it("accepts a payment that matches the quote", async () => {
    expect(await passes({})).toBe(true);
    expect(await passes({ delivered: rlusd("0.050") })).toBe(true);
  });

  it("rejects a payment made for a different invoice", async () => {
    expect(await passes({ invoiceId: await invoiceField("INVOICE-B") })).toBe(false);
    expect(await passes({ invoiceId: undefined })).toBe(false);
  });

  it("rejects a different amount, token or issuer", async () => {
    expect(await passes({ delivered: rlusd("0.04") })).toBe(false);
    expect(await passes({ delivered: rlusd("0.05", "rSomeoneElse") })).toBe(false);
    expect(await passes({ delivered: "50000" })).toBe(false);
    expect(await passes({ delivered: undefined })).toBe(false);
  });

  it("rejects the wrong recipient, a failed payment and one that isn't final", async () => {
    expect(await passes({ destination: "rSomeoneElse" })).toBe(false);
    expect(await passes({ result: "tecPATH_DRY" })).toBe(false);
    expect(await passes({ validated: false })).toBe(false);
    expect(await passes({ sourceTag: 1 })).toBe(false);
  });
});

describe("quotedAmount", () => {
  it("refuses tokens and issuers the app doesn't know", () => {
    expect(() => quotedAmount({ ...req, asset: "USD" })).toThrow();
    expect(() => quotedAmount({ ...req, extra: { ...req.extra, issuer: "rFake" } })).toThrow();
    expect(() => quotedAmount({ ...req, asset: "XRP", amount: "0.5" })).toThrow();
    expect(quotedAmount({ ...req, asset: "XRP", amount: "50000" })).toBe("50000");
  });
});
