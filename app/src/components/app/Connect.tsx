"use client";

import { Icon, type IconName } from "@/components/Icon";
import { useWallet } from "@/components/WalletProvider";
import { Card, Row, Spinner } from "./bits";

/** Shown when no wallet is connected. */
export function Connect() {
  const { connect, connecting } = useWallet();
  return (
    <div className="grid items-start gap-12 md:grid-cols-2">
      <div className="rise-in">
        <h1 className="display text-[clamp(40px,5.5vw,76px)]">Connect an XRPL wallet</h1>
        <p className="mt-5 max-w-[460px] text-[17px] leading-relaxed text-ink-2">
          Hold XRP and RLUSD, then pay an API with them. Everything runs on XRPL testnet, so the money isn&apos;t real.
        </p>
        <div className="mt-8 grid max-w-[460px] gap-3">
          <Option
            primary
            icon="spark"
            busy={connecting}
            title={connecting ? "Connecting…" : "Try a guest wallet"}
            body="Created in this browser and funded with test XRP"
            onClick={() => connect("guest")}
          />
          <Option icon="wallet" busy={connecting} title="Connect GemWallet" body="Browser extension, set to Testnet" onClick={() => connect("gem")} />
        </div>
      </div>
      <Card className="rise-in p-6 [animation-delay:.1s] md:mt-3 md:p-8">
        <h2 className="font-display text-[24px] font-semibold tracking-tight">Before you start</h2>
        <dl className="mt-4">
          <Row label="XRP">Pays network fees</Row>
          <Row label="RLUSD">A US dollar stablecoin</Row>
          <Row label="Reserve">XRP the ledger locks per account</Row>
          <Row label="Trust line">Needed before you can hold RLUSD</Row>
        </dl>
        <p className="mt-5 text-[14px] leading-relaxed text-ink-2">
          The guest wallet&apos;s key is stored unencrypted in this browser. Never send real funds to it.
        </p>
      </Card>
    </div>
  );
}

function Option({ icon, title, body, onClick, busy, primary }: { icon: IconName; title: string; body: string; onClick: () => void; busy: boolean; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`group flex items-center gap-4 rounded-[22px] border p-4 pr-5 text-left transition disabled:opacity-60 ${
        primary ? "border-ink bg-ink text-cream hover:bg-indigo" : "border-line bg-paper hover:border-ink"
      }`}
    >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${primary ? "bg-marigold text-ink" : "bg-indigo-soft text-indigo"}`}>
        {primary && busy ? <Spinner size={20} /> : <Icon name={icon} size={24} />}
      </span>
      <span className="flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        <span className={`block text-[13px] ${primary ? "text-cream/70" : "text-ink-2"}`}>{body}</span>
      </span>
      <Icon name="arrow-right" size={18} className="transition group-hover:translate-x-1" />
    </button>
  );
}
