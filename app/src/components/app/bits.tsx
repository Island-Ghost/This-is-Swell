"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, Logo, type IconName } from "@/components/Icon";
import { useWallet } from "@/components/WalletProvider";
import { accountUrl } from "@/lib/config";
import { fmtXrp, short } from "@/lib/xrpl";

export function Btn({
  children,
  onClick,
  tone = "ink",
  icon,
  disabled,
  busy,
  className = "",
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: "ink" | "indigo" | "marigold" | "ghost" | "leaf";
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const tones = {
    ink: "bg-ink text-cream hover:bg-indigo",
    indigo: "bg-indigo text-white hover:bg-ink",
    marigold: "bg-marigold text-ink hover:bg-ink hover:text-cream",
    leaf: "bg-leaf text-white hover:bg-ink",
    ghost: "border border-line bg-paper text-ink hover:border-ink",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-[14px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${tones[tone]} ${className}`}
    >
      {busy ? <Spinner /> : icon ? <Icon name={icon} size={17} /> : null}
      {children}
    </button>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" opacity=".25" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const bg = /(^|\s)bg-(?!opacity)/.test(className) ? "" : "bg-paper";
  const border = /(^|\s)bg-ink/.test(className) ? "border-ink" : "border-line";
  return <div className={`rounded-[26px] border ${border} ${bg} ${className}`}>{children}</div>;
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-3 last:border-0">
      <dt className="shrink-0 text-[14px] text-ink-2">{label}</dt>
      <dd className="min-w-0 text-right text-[14px] font-medium tabular">{children}</dd>
    </div>
  );
}

export function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-indigo hover:underline">
      <span className="truncate">{children}</span>
      <Icon name="arrow-up-right" size={14} className="shrink-0" />
    </a>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-2 hover:bg-sand hover:text-ink"
    >
      <Icon name={copied ? "check" : "copy"} size={16} />
    </button>
  );
}

const NAV = [
  ["/app", "Wallet"],
  ["/app/pay", "Pay an API"],
] as const;

export function TopBar() {
  const { wallet, account, disconnect } = useWallet();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-5 py-3.5 md:px-8">
        <div className="flex items-center gap-3 sm:gap-8">
          <Link href="/" aria-label="Noct402 home" className="flex items-center gap-2">
            <Logo size={28} />
            <span className="hidden font-display text-[21px] font-semibold tracking-tight sm:inline">Noct402</span>
          </Link>
          <nav className="flex gap-1 text-[14px] text-ink-2">
            {NAV.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-2 ${path === href ? "bg-sand text-ink" : "hover:bg-sand hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full bg-marigold-soft px-3 py-1.5 text-[12px] font-medium text-[#8a5408] md:inline">XRPL testnet</span>
          {wallet && (
            <div className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
              <button
                type="button"
                aria-expanded={open}
                aria-label="Wallet menu"
                onClick={() => setOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] hover:border-ink"
              >
                <span className="hidden font-mono lg:inline">{short(wallet.address)}</span>
                <span className="whitespace-nowrap font-semibold tabular">{account ? `${fmtXrp(account.drops)} XRP` : "…"}</span>
                <Icon name="chevron-down" size={14} />
              </button>
              {open && (
                <div className="absolute right-0 top-12 w-64 rounded-2xl border border-line bg-paper p-2 shadow-xl">
                  <div className="px-3 py-2 text-[12px] text-ink-2">
                    {wallet.kind === "guest" ? "Guest wallet, kept in this browser" : "GemWallet"}
                  </div>
                  <a
                    href={accountUrl(wallet.address)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-[14px] hover:bg-sand"
                  >
                    <Icon name="arrow-up-right" size={16} /> View on the explorer
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      disconnect();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] text-[#a33d24] hover:bg-coral-soft"
                  >
                    <Icon name="door" size={16} /> {wallet.kind === "guest" ? "Delete guest wallet" : "Disconnect"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function Toasts() {
  const { toasts } = useWallet();
  return (
    <div role="status"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex gap-3 rounded-2xl border border-line bg-paper p-4 shadow-[0_20px_40px_-20px_rgba(27,23,20,.35)]"
          style={{ animation: "toast-in .5s cubic-bezier(.16,1,.3,1)" }}
        >
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              t.kind === "ok" ? "bg-leaf-soft text-leaf" : t.kind === "error" ? "bg-coral-soft text-coral" : "bg-sand text-ink"
            }`}
          >
            {t.kind === "pending" ? <Spinner size={14} /> : <Icon name={t.kind === "ok" ? "check" : "close"} size={15} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold">{t.title}</div>
            {t.body && <div className="mt-0.5 text-[13px] leading-snug text-ink-2">{t.body}</div>}
            {t.href && (
              <a
                href={t.href}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-indigo hover:underline"
              >
                View transaction <Icon name="arrow-up-right" size={13} />
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
