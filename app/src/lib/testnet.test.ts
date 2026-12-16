import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Wallet as XrplWallet } from "xrpl";
import { handlePaidRequest } from "./merchant";
import { requestQuote, sendPayment, signPayment, verifyOnLedger } from "./x402";
import { buyRlusd, closeClient, getAccount, getHistory, openTrustLine, txUrl, walletFromSeed, xrplClient, type Wallet } from "./xrpl";

/** Real transactions on XRPL testnet, through the real t54 facilitator. Run with `npm run test:testnet`. */
const api = (url: string, init?: RequestInit) => handlePaidRequest(new Request(url, init), new URL(url).pathname.split("/").pop()!);
const url = (asset: string) => `http://localhost:3000/api/demo/${asset}`;

describe.skipIf(!process.env.TESTNET)("XRPL testnet", { timeout: 180_000 }, () => {
  let payer: Wallet;

  beforeAll(async () => {
    const client = await xrplClient();
    const [a, b] = [XrplWallet.generate(), XrplWallet.generate()];
    await client.fundWallet(a);
    await client.fundWallet(b);
    payer = walletFromSeed(a.seed!);
    process.env.XRPL_PAY_TO = b.classicAddress;
    await openTrustLine(walletFromSeed(b.seed!));
  }, 120_000);
  afterAll(closeClient);

  it("opens a trust line and buys RLUSD", async () => {
    expect((await getAccount(payer.address)).rlusd).toBeNull();
    await openTrustLine(payer);
    const bought = await buyRlusd(payer, 1);
    console.log("buy RLUSD", txUrl(bought.hash!));
    expect(Number((await getAccount(payer.address)).rlusd?.balance)).toBeGreaterThanOrEqual(1);
  });

  it.each(["rlusd", "xrp"])("pays in %s, and the ledger agrees", async (asset) => {
    const quote = await requestQuote(url(asset), api);
    const signed = await signPayment(payer, quote);
    const result = await sendPayment(quote, signed, api);
    console.log(asset, result.status, "hash" in result ? txUrl(result.hash) : result.reason);
    expect(result.status).toBe("paid");
    if (result.status !== "paid") return;
    expect(result.hash).toBe(signed.hash);
    const checks = await verifyOnLedger(result.hash, quote);
    expect(checks?.every((c) => c.ok)).toBe(true);

    expect((await sendPayment(quote, signed, api)).status).toBe("refused"); // the same payment can't buy twice
  });

  it("refuses invoice A's payment on invoice B, and nothing reaches the ledger", async () => {
    const [a, b] = [await requestQuote(url("xrp"), api), await requestQuote(url("xrp"), api)];
    const signed = await signPayment(payer, a);
    const payload = JSON.parse(atob(signed.header));
    payload.accepted = b.req;
    payload.payload.invoiceId = b.invoiceId;
    const result = await sendPayment(b, { ...signed, header: btoa(JSON.stringify(payload)) }, api);
    console.log("swap", result);
    expect(result.status).toBe("refused");
    expect(await verifyOnLedger(signed.hash, a)).toBeNull();
  });

  it("lists the payments in the account history", async () => {
    const paid = (await getHistory(payer.address)).filter((h) => h.hasInvoice);
    expect(paid).toHaveLength(2);
    expect(paid.every((h) => h.ok && h.direction === "out" && h.amount)).toBe(true);
  });
});
