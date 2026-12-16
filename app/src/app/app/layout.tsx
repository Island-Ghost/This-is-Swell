import { WalletProvider } from "@/components/WalletProvider";
import { Toasts, TopBar } from "@/components/app/bits";

export const metadata = { title: "Wallet" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider>
      <TopBar />
      <main className="mx-auto max-w-[1240px] px-5 pb-24 pt-8 md:px-8 md:pt-12">{children}</main>
      <Toasts />
    </WalletProvider>
  );
}
