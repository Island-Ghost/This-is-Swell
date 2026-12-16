"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { friendlyError, useWallet } from "@/components/WalletProvider";
import { Connect } from "@/components/app/Connect";
import { Btn, Card, Ext, Row, Spinner } from "@/components/app/bits";
import { RLUSD_ISSUER, accountUrl, txUrl } from "@/lib/config";
import type { Check } from "@/lib/settlement";
import { requestQuote, sendPayment, signPayment, verifyOnLedger, type PayResult, type Quote } from "@/lib/x402";
import { fmtAmount, short, type Account } from "@/lib/xrpl";

const DEMOS = [
  { path: "/api/demo/rlusd", label: "Pay in RLUSD", price: "0.05 RLUSD" },
  { path: "/api/demo/xrp", label: "Pay in XRP", price: "0.05 XRP" },
];

type Step = "idle" | "quoting" | "quoted" | "signing" | "settling" | "done";

export default function PayPage() {
  const { wallet, account, refresh } = useWallet();
  const [url, setUrl] = useState(DEMOS[0].path);
  const [step, setStep] = useState<Step>("idle");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [result, setResult] = useState<PayResult | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!wallet) return <Connect />;
  const busy = step === "quoting" || step === "signing" || step === "settling";

  const reset = () => {
    setStep("idle");
    setQuote(null);
    setResult(null);
    setChecks(null);
    setError(null);
  };

  const ask = async () => {
    reset();
    setStep("quoting");
    try {
      setQuote(await requestQuote(url.trim()));
      setStep("quoted");
    } catch (e) {
      setError(friendlyError(e));
      setStep("idle");
    }
  };

  const check = async (hash: string, q: Quote) => {
    setChecking(true);
    try {
      setChecks(await verifyOnLedger(hash, q));
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setChecking(false);
    }
  };

  const pay = async () => {
    if (!quote) return;
    setError(null);
    setStep("signing");
    try {
      const signed = await signPayment(wallet, quote);
      setStep("settling");
      const r = await sendPayment(quote, signed);
      setResult(r);
      setStep("done");
      if (r.status !== "refused") await check(r.hash, quote);
      void refresh();
    } catch (e) {
      // Only signing can throw here, so nothing has been sent.
      setError(friendlyError(e));
      setStep("quoted");
    }
  };

  const problem = quote && account ? shortfall(quote, account) : null;

  return (
    <div>
      <h1 className="rise-in display text-[clamp(40px,5vw,64px)]">Pay an API</h1>
      <p className="mt-4 max-w-[620px] text-[17px] leading-relaxed text-ink-2">
        The API answers with a price instead of data. You pay on XRPL, and it sends the data back.
      </p>

      <div className="mt-10 grid items-start gap-5 lg:grid-cols-[1fr_1.15fr]">
        <Card className="p-6 md:p-7">
          <h2 className="text-[17px] font-semibold">Choose an API</h2>
          <div className="mt-4 grid gap-2">
            {DEMOS.map((d) => (
              <button
                key={d.path}
                type="button"
                disabled={busy}
                aria-pressed={url === d.path}
                onClick={() => {
                  setUrl(d.path);
                  reset();
                }}
                className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-[15px] disabled:opacity-60 ${
                  url === d.path ? "border-ink bg-sand" : "border-line hover:border-ink"
                }`}
              >
                <span className="font-medium">{d.label}</span>
                <span className="tabular text-ink-2">{d.price}</span>
              </button>
            ))}
          </div>
          <label className="mt-5 block text-[14px] text-ink-2" htmlFor="url">
            API address
          </label>
          <input
            id="url"
            value={url}
            disabled={busy}
            onChange={(e) => {
              setUrl(e.target.value);
              reset();
            }}
            className="mt-1.5 w-full rounded-xl border border-line bg-cream px-4 py-3 font-mono text-[14px] outline-none focus:border-indigo"
          />
          <Btn className="mt-5 w-full" disabled={!url.trim() || busy} busy={step === "quoting"} onClick={ask}>
            {quote ? "Get a new price" : "Get the price"}
          </Btn>
        </Card>

        <Card className="p-6 md:p-7">
          {error && (
            <p role="alert" className="mb-5 rounded-2xl bg-coral-soft p-4 text-[14px] leading-relaxed text-[#8f3420]">
              {error}
            </p>
          )}
          {!quote && <p className="py-10 text-center text-[15px] text-ink-2">{step === "quoting" ? "Asking the API for its price…" : "The price and payment details will show here."}</p>}

          {quote && (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[17px] font-semibold">{quote.description ?? "Payment requested"}</h2>
                  <div className="display mt-3 text-[clamp(34px,4vw,46px)] tabular">{fmtAmount(quote.amount)}</div>
                </div>
                {!result && <Expiry at={quote.expiresAt} />}
              </div>
              <dl className="mt-5">
                <Row label="Paid to">
                  <Ext href={accountUrl(quote.req.payTo)}>{short(quote.req.payTo)}</Ext>
                </Row>
                <Row label="Network">XRPL testnet</Row>
                {typeof quote.amount !== "string" && (
                  <Row label="RLUSD issuer">
                    <Ext href={accountUrl(RLUSD_ISSUER)}>{short(RLUSD_ISSUER)}</Ext>
                  </Row>
                )}
                <Row label="Invoice">
                  <span className="font-mono text-[13px]" title={quote.invoiceId}>
                    {quote.invoiceId.length > 14 ? `${quote.invoiceId.slice(0, 12)}…` : quote.invoiceId}
                  </span>
                </Row>
                {quote.req.extra?.sourceTag !== undefined && <Row label="Source tag">{String(quote.req.extra.sourceTag)}</Row>}
              </dl>

              <div className="mt-5 flex gap-3 rounded-2xl bg-marigold-soft p-4 text-[14px] leading-relaxed text-[#6d4307]">
                <Icon name="hidden" size={20} className="mt-0.5 shrink-0" />
                <p>No private KYC or budget check runs yet. Your address, the amount and the time of a payment are public on XRPL.</p>
              </div>

              {!result && (
                <>
                  {problem && (
                    <p className="mt-5 text-[14px] text-[#8f3420]">
                      {problem} <Link href="/app" className="font-medium underline">Go to your wallet</Link>
                    </p>
                  )}
                  <Btn tone="indigo" className="mt-5 w-full" disabled={busy || !account || !!problem} busy={step === "signing" || step === "settling"} onClick={pay}>
                    {step === "signing" ? "Waiting for your signature…" : step === "settling" ? "Settling on XRPL…" : `Pay ${fmtAmount(quote.amount)}`}
                  </Btn>
                </>
              )}
              {result && <Outcome result={result} checks={checks} checking={checking} recheck={(h) => check(h, quote)} again={ask} />}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

function shortfall(quote: Quote, account: Account): string | null {
  if (typeof quote.amount === "string") return account.spendableDrops < BigInt(quote.amount) + 10_000n ? "You don't have enough XRP to spend." : null;
  if (!account.rlusd) return "You need an RLUSD trust line first.";
  return Number(account.rlusd.balance) < Number(quote.amount.value) ? "You don't have enough RLUSD." : null;
}

function Expiry({ at }: { at: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.round((at - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [at]);
  if (left === null) return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[14px] tabular text-ink-2">
      <Icon name="clock" size={16} /> {left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Expired"}
    </span>
  );
}

function Outcome({ result, checks, checking, recheck, again }: { result: PayResult; checks: Check[] | null; checking: boolean; recheck: (hash: string) => void; again: () => void }) {
  if (result.status === "refused") {
    return (
      <div role="status" className="mt-5 border-t border-line pt-5">
        <h3 className="text-[17px] font-semibold">Payment refused</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{result.reason} The API says it didn&apos;t submit anything to XRPL.</p>
        <Btn className="mt-4" onClick={again}>Get a new price</Btn>
      </div>
    );
  }
  const paid = result.status === "paid";
  return (
    <div role="status" className="mt-5 border-t border-line pt-5">
      <h3 className="text-[17px] font-semibold">{paid ? "Paid, and the data arrived" : "Not sure if this was paid"}</h3>
      {!paid && (
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
          {result.reason} Check the ledger before paying again, because the first payment may still go through.
        </p>
      )}
      <div className="mt-3 text-[14px]">
        <Ext href={txUrl(result.hash)}>{`Transaction ${result.hash.slice(0, 12)}…`}</Ext>
      </div>

      <div className="mt-5 text-[14px] font-medium">What XRPL shows</div>
      {checking && <p className="mt-2 flex items-center gap-2 text-[14px] text-ink-2"><Spinner size={14} /> Reading the transaction…</p>}
      {!checking && !checks && <p className="mt-2 text-[14px] text-ink-2">This transaction isn&apos;t on the ledger right now.</p>}
      {!checking && checks && (
        <ul className="mt-2 grid gap-1.5">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-[14px]">
              <Icon name={c.ok ? "check" : "close"} size={16} className={c.ok ? "text-leaf" : "text-coral"} />
              {c.label}
              {!c.ok && <span className="text-[#a33d24]">(no)</span>}
            </li>
          ))}
        </ul>
      )}
      {!paid && <Btn tone="ghost" className="mt-4" disabled={checking} onClick={() => recheck(result.hash)}>Check the ledger again</Btn>}

      {paid && (
        <>
          <div className="mt-5 text-[14px] font-medium">What the API sent back</div>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-ink p-4 font-mono text-[13px] leading-relaxed text-cream">{JSON.stringify(result.data, null, 2)}</pre>
          <Btn className="mt-4" onClick={again}>Pay again</Btn>
        </>
      )}
    </div>
  );
}
