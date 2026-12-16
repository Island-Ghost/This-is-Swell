import Link from "next/link";
import { Icon, Logo } from "@/components/Icon";
import { BlurWords, FadeUp } from "@/components/Reveal";
import { SmoothScroll } from "@/components/SmoothScroll";
import { DEFAULT_FACILITATOR, RLUSD_ISSUER, SOURCE_TAG, accountUrl } from "@/lib/config";

function OpenApp({ className = "" }: { className?: string }) {
  return (
    <Link href="/app" className={`group inline-flex items-center gap-3 rounded-full bg-ink py-3 pl-6 pr-3 text-[15px] font-medium text-cream transition hover:bg-indigo ${className}`}>
      Open the app
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-marigold text-ink transition group-hover:translate-x-0.5">
        <Icon name="arrow-right" size={16} />
      </span>
    </Link>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 md:px-8">
        <Link href="/" className="flex items-center gap-2">
          <Logo size={30} />
          <span className="font-display text-[22px] font-semibold tracking-tight">Noct402</span>
        </Link>
        <nav className="flex items-center gap-1 text-[14px] text-ink-2">
          <a href="#how" className="hidden rounded-full px-4 py-2 hover:bg-sand hover:text-ink sm:block">How it works</a>
          <a href="#xrpl" className="hidden rounded-full px-4 py-2 hover:bg-sand hover:text-ink sm:block">XRPL details</a>
          <Link href="/app" className="ml-2 rounded-full bg-ink px-5 py-2.5 font-medium text-cream transition hover:bg-indigo">Open the app</Link>
        </nav>
      </div>
    </header>
  );
}

const SEEN = [
  { label: "Wallet address", value: "Public", open: true },
  { label: "Amount and time", value: "Public", open: true },
  { label: "Owner's identity", value: "Private", open: false },
  { label: "KYC details", value: "Private", open: false },
  { label: "Budget limit", value: "Private", open: false },
];

function Hero() {
  return (
    <section className="grain relative overflow-hidden">
      <div className="pointer-events-none absolute right-[-10%] top-[-10%] h-[50vw] w-[50vw] rounded-full bg-marigold/20 blur-[120px]" />
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 pb-20 pt-14 md:px-8 lg:grid-cols-[1.25fr_1fr] lg:pb-28 lg:pt-24">
        <div>
          <BlurWords as="h1" onLoad text={"Your agent pays.\nYour details stay yours."} className="display text-[clamp(36px,5.2vw,70px)]" />
          <p className="mt-7 max-w-[560px] text-[18px] leading-relaxed text-ink-2">
            AI agents can already pay for APIs on XRPL. Noct402 is adding private proof that the owner is verified and the payment is within budget.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
            <OpenApp />
            <span className="text-[14px] text-ink-2">Testnet preview. Payments work now; private proofs are in development.</span>
          </div>
        </div>
        <div className="rounded-[28px] bg-ink p-7 text-cream shadow-[0_40px_80px_-40px_rgba(27,23,20,.6)] md:p-9">
          <h2 className="text-[17px] font-semibold">What a merchant will see</h2>
          <ul className="mt-5">
            {SEEN.map((s) => (
              <li key={s.label} className="flex items-center justify-between border-b border-cream/10 py-3.5 text-[15px] last:border-0">
                <span className="text-cream/80">{s.label}</span>
                <span className={`flex items-center gap-2 font-medium ${s.open ? "" : "text-marigold"}`}>
                  {!s.open && <Icon name="hidden" size={17} />}
                  {s.value}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[13px] leading-relaxed text-cream/60">This is the design. The private rows depend on proofs that aren&apos;t live yet.</p>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "The owner sets limits", body: "A verified owner gives an agent a daily budget and a category, and can take both back at any time.", live: false },
  { title: "The API names its price", body: "The agent calls an API and gets a price in XRP or RLUSD with its own invoice number.", live: true },
  { title: "The agent proves it's allowed", body: "A zero-knowledge proof shows the owner is verified and the payment fits the budget, without showing either.", live: false },
  { title: "XRPL settles the payment", body: "The payment carries the invoice number, so it can't be used for anything else. The API then sends its data.", live: true },
];

function How() {
  return (
    <section id="how" className="scroll-mt-20 bg-sand py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <BlurWords as="h2" text="How a payment works" className="display text-[clamp(34px,4.4vw,60px)]" />
        <ol className="mt-12 grid gap-4 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <FadeUp delay={i * 0.06} className="h-full rounded-[26px] border border-line bg-paper p-7">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[28px] font-semibold tabular text-indigo">{i + 1}</span>
                  <span className={`rounded-full px-3 py-1 text-[13px] font-medium ${s.live ? "bg-leaf-soft text-[#1c6a47]" : "bg-marigold-soft text-[#8a5408]"}`}>
                    {s.live ? "Works on testnet" : "In development"}
                  </span>
                </div>
                <h3 className="mt-6 font-display text-[24px] font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-ink-2">{s.body}</p>
              </FadeUp>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Xrpl() {
  const rows: [string, string, string?][] = [
    ["Network", "XRPL testnet (xrpl:1)"],
    ["Currencies", "XRP and RLUSD"],
    ["RLUSD issuer", RLUSD_ISSUER, accountUrl(RLUSD_ISSUER)],
    ["Payment standard", "x402 version 2, exact amount"],
    ["Facilitator", new URL(DEFAULT_FACILITATOR).host],
    ["Source tag", String(SOURCE_TAG)],
  ];
  return (
    <section id="xrpl" className="mx-auto grid max-w-[1240px] scroll-mt-20 gap-10 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <BlurWords as="h2" text="XRPL details" className="display text-[clamp(34px,4.4vw,60px)]" />
        <p className="mt-5 max-w-[420px] text-[17px] leading-relaxed text-ink-2">
          A facilitator is the service that checks a signed payment and submits it to the ledger. Noct402 uses the one run by t54.
        </p>
        <OpenApp className="mt-8" />
      </div>
      <dl className="rounded-[26px] border border-line bg-paper px-6 py-3 md:px-8">
        {rows.map(([label, value, href]) => (
          <div key={label} className="flex flex-col gap-1 border-b border-line py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <dt className="text-[15px] text-ink-2">{label}</dt>
            <dd className="min-w-0 break-all text-[15px] font-medium">
              {href ? <a href={href} target="_blank" rel="noreferrer" className="text-indigo hover:underline">{value}</a> : value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Landing() {
  return (
    <>
      <SmoothScroll />
      <Nav />
      <main>
        <Hero />
        <How />
        <Xrpl />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[14px] text-ink-2 md:px-8">
          <span className="flex items-center gap-2 font-medium text-ink"><Logo size={22} /> Noct402</span>
          <span>Testnet only. Test XRP and RLUSD have no value.</span>
        </div>
      </footer>
    </>
  );
}
