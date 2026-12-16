"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { connectGem, connectGuest, forgetGuest, getAccount, txUrl, type Account, type TxResult, type Wallet, type WalletKind } from "@/lib/xrpl";

export interface Toast {
  id: number;
  kind: "pending" | "ok" | "error";
  title: string;
  body?: string;
  href?: string;
}

interface Ctx {
  wallet: Wallet | null;
  connecting: boolean;
  /** null until the first read finishes. */
  account: Account | null;
  accountError: string | null;
  connect: (kind: WalletKind) => Promise<void>;
  disconnect: () => void;
  refresh: () => Promise<void>;
  toasts: Toast[];
  /** Runs a transaction with pending/ok/error toasts. Returns null on failure. */
  run: <T>(title: string, fn: () => Promise<TxResult<T>>) => Promise<TxResult<T> | null>;
}

const WalletCtx = createContext<Ctx | null>(null);
const KIND_KEY = "noct402.wallet.kind";

let toastId = 1;

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/tecKILLED/.test(msg)) return "The price moved before the order filled, so nothing was bought. Try again.";
  if (/tecINSUF_RESERVE|tecNO_LINE_INSUF_RESERVE/.test(msg)) return "Not enough XRP to cover the ledger's reserve.";
  if (/tecUNFUNDED|tecPATH|insufficient/i.test(msg)) return "Not enough funds in this wallet.";
  if (/declined|rejected the request/i.test(msg)) return "You declined the signature.";
  if (/connect|websocket|timeout|fetch/i.test(msg) && !/wallet/i.test(msg)) return "Couldn't reach XRPL testnet. Check your connection and try again.";
  return msg.length > 180 ? msg.slice(0, 180) + "…" : msg;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);
  const notify = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = toastId++;
      setToasts((ts) => [...ts, { ...t, id }]);
      if (t.kind !== "pending") setTimeout(() => dismiss(id), 8000);
      return id;
    },
    [dismiss],
  );

  const refresh = useCallback(async () => {
    if (!wallet) return;
    try {
      setAccount(await getAccount(wallet.address));
      setAccountError(null);
    } catch (e) {
      setAccountError(friendlyError(e));
    }
  }, [wallet]);

  const connect = useCallback(
    async (kind: WalletKind) => {
      setConnecting(true);
      try {
        setWallet(kind === "guest" ? await connectGuest() : await connectGem());
        localStorage.setItem(KIND_KEY, kind);
      } catch (e) {
        notify({ kind: "error", title: "Couldn't connect", body: friendlyError(e) });
      } finally {
        setConnecting(false);
      }
    },
    [notify],
  );

  const disconnect = useCallback(() => {
    if (wallet?.kind === "guest") forgetGuest();
    localStorage.removeItem(KIND_KEY);
    setWallet(null);
    setAccount(null);
    setAccountError(null);
  }, [wallet]);

  // Reconnect on reload.
  useEffect(() => {
    const kind = localStorage.getItem(KIND_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (kind === "guest" || kind === "gem") void connect(kind);
  }, [connect]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    const t = setInterval(refresh, 20_000);
    return () => clearInterval(t);
  }, [refresh]);

  const run = useCallback(
    async <T,>(title: string, fn: () => Promise<TxResult<T>>) => {
      const pending = notify({ kind: "pending", title, body: "Waiting for the signature and the ledger…" });
      try {
        const res = await fn();
        notify({ kind: "ok", title, body: "Final on XRPL testnet.", href: res.hash ? txUrl(res.hash) : undefined });
        await refresh();
        return res;
      } catch (e) {
        notify({ kind: "error", title: `${title}: failed`, body: friendlyError(e) });
        return null;
      } finally {
        dismiss(pending);
      }
    },
    [notify, dismiss, refresh],
  );

  return (
    <WalletCtx.Provider value={{ wallet, connecting, account, accountError, connect, disconnect, refresh, toasts, run }}>
      {children}
    </WalletCtx.Provider>
  );
}

export function useWallet() {
  const c = useContext(WalletCtx);
  if (!c) throw new Error("useWallet must be used inside WalletProvider");
  return c;
}
