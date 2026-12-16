"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { friendlyError, useWallet } from "@/components/WalletProvider";
import { Connect } from "@/components/app/Connect";
import { Btn, Card, CopyButton, Ext, Row } from "@/components/app/bits";
import { RLUSD_FAUCET, RLUSD_ISSUER, accountUrl, txUrl } from "@/lib/config";
import { buyRlusd, fmtAmount, fmtRlusd, fmtXrp, getHistory, openTrustLine, short, type HistoryItem } from "@/lib/xrpl";

const BUY = 5;

export default function WalletPage() {
  const { wallet, account, accountError, run } = useWallet();
  const [busy, setBusy] = useState(false);
  if (!wallet) return <Connect />;

  const act = async (title: string, fn: Parameters<typeof run>[1]) => {
    setBusy(true);
    await run(title, fn);
    setBusy(false);
  };
  const line = account?.rlusd;

  return (
    <div>
      <div className="rise-in flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="display text-[clamp(40px,5vw,64px)]">Your wallet</h1>
          <div className="mt-3 flex items-center gap-1 text-[14px] text-ink-2">
            <span className="break-all font-mono">{wallet.address}</span>
            <CopyButton value={wallet.address} label="Copy address" />
          </div>
        </div>
        <Link href="/app/pay" className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-[15px] font-medium text-cream transition hover:bg-indigo">
          <Icon name="bolt" size={17} /> Pay an API
        </Link>
      </div>

      {accountError && (
        <p role="alert" className="mt-6 rounded-2xl bg-coral-soft p-4 text-[14px] text-[#8f3420]">
          Couldn&apos;t read this account. {accountError}
        </p>
      )}

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Card className="rise-in flex flex-col p-6 [animation-delay:.05s] md:p-7">
          <h2 className="text-[15px] font-semibold">XRP</h2>
          <div className="display mt-4 text-[clamp(38px,4.5vw,52px)] tabular">{account ? fmtXrp(account.drops) : "…"}</div>
          <dl className="mt-5">
            <Row label="Available to spend">{account ? `${fmtXrp(account.spendableDrops)} XRP` : "…"}</Row>
            <Row label="Locked as reserve">{account ? `${fmtXrp(account.reserveDrops)} XRP` : "…"}</Row>
          </dl>
          {account && !account.exists && (
            <p className="mt-4 text-[14px] leading-relaxed text-ink-2">
              This address isn&apos;t active yet. Send it test XRP from the <Ext href="https://xrpl.org/resources/dev-tools/xrp-faucets">XRPL faucet</Ext> to activate it.
            </p>
          )}
        </Card>

        <Card className="rise-in flex flex-col p-6 [animation-delay:.1s] md:p-7">
          <h2 className="text-[15px] font-semibold">RLUSD</h2>
          <div className="display mt-4 text-[clamp(38px,4.5vw,52px)] tabular">{!account ? "…" : line ? fmtRlusd(line.balance) : "0.00"}</div>
          <dl className="mt-5">
            <Row label="Trust line">{!account ? "…" : line ? "Open" : "Not open yet"}</Row>
            <Row label="Issuer">
              <Ext href={accountUrl(RLUSD_ISSUER)}>{short(RLUSD_ISSUER)}</Ext>
            </Row>
          </dl>
          {account?.exists && !line && (
            <div className="mt-5">
              <Btn tone="marigold" busy={busy} onClick={() => act("Open RLUSD trust line", () => openTrustLine(wallet))} className="w-full">
                Open RLUSD trust line
              </Btn>
              <p className="mt-3 text-[13px] leading-relaxed text-ink-2">This lets your account hold RLUSD. It locks a little more XRP as reserve.</p>
            </div>
          )}
          {line && (
            <div className="mt-5">
              <Btn tone={Number(line.balance) < 0.05 ? "marigold" : "ghost"} busy={busy} onClick={() => act(`Buy ${BUY} RLUSD`, () => buyRlusd(wallet, BUY))} className="w-full">
                Buy {BUY} RLUSD with XRP
              </Btn>
              <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
                Uses XRPL&apos;s built-in exchange. You can also get free test RLUSD from the <Ext href={RLUSD_FAUCET}>RLUSD faucet</Ext>.
              </p>
            </div>
          )}
        </Card>
      </div>

      <History address={wallet.address} version={account?.sequence ?? 0} />
    </div>
  );
}

const TYPES: Record<string, string> = { TrustSet: "Trust line change", OfferCreate: "Exchange order" };

function describe(h: HistoryItem) {
  if (h.direction) return `${h.direction === "out" ? (h.hasInvoice ? "Paid invoice" : "Sent") : "Received"}`;
  return TYPES[h.type] ?? h.type;
}

/** `version` changes when the account sends something, so the list reloads right away. */
function History({ address, version }: { address: string; version: number }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setItems(await getHistory(address));
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, [address]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, version]);

  return (
    <section className="mt-14">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[26px] font-semibold tracking-tight">Recent transactions</h2>
        <button type="button" onClick={load} className="flex items-center gap-2 rounded-full px-3 py-2 text-[14px] text-ink-2 hover:bg-sand hover:text-ink">
          <Icon name="refresh" size={15} /> Refresh
        </button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-2xl bg-coral-soft p-4 text-[14px] text-[#8f3420]">Couldn&apos;t load transactions. {error}</p>}
      <Card className="mt-4 overflow-hidden">
        {items === null && !error && <div className="p-6 text-[14px] text-ink-2">Loading…</div>}
        {items?.length === 0 && <div className="p-6 text-[14px] text-ink-2">No transactions yet.</div>}
        <ul>
          {items?.map((h) => (
            <li key={h.hash} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b border-line px-5 py-4 last:border-0 md:grid-cols-[1.3fr_1.2fr_1fr_auto]">
              <div>
                <div className="text-[15px] font-medium">{describe(h)}</div>
                <div className="text-[13px] text-ink-2">{h.date?.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div>
              </div>
              <div className="col-start-1 font-mono text-[13px] text-ink-2 md:col-start-auto">
                {h.counterparty && `${h.direction === "out" ? "to" : "from"} ${short(h.counterparty)}`}
              </div>
              <div className="col-start-2 row-start-1 text-right text-[15px] font-medium tabular md:col-start-auto md:row-start-auto">
                {h.ok ? h.amount && `${h.direction === "out" ? "−" : "+"}${fmtAmount(h.amount)}` : <span className="text-[#a33d24]">Failed ({h.result})</span>}
              </div>
              <div className="text-right text-[13px]">
                <Ext href={txUrl(h.hash)}>View</Ext>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
