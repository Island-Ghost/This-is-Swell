import Link from "next/link";
import { MidnightMark, XrplMark } from "@/components/Brand";
import { Icon, Logo, type IconName } from "@/components/Icon";
import { PaymentFlow } from "@/components/landing/PaymentFlow";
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

const LINKS = [
  ["#what", "What it is"],
  ["#how", "How it works"],
  ["#do", "What you can do"],
  ["#networks", "Networks"],
];

function Nav() {
  return (
    <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 md:px-8">
        <Link href="/" className="flex items-center gap-2">
          <Logo size={30} />
          <span className="font-display text-[22px] font-semibold tracking-tight">Noct402</span>
        </Link>
        <nav className="flex items-center gap-1 text-[14px] text-ink-2">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} className="hidden rounded-full px-4 py-2 hover:bg-sand hover:text-ink md:block">{label}</a>
          ))}
          <Link href="/app" className="ml-2 rounded-full bg-ink px-5 py-2.5 font-medium text-cream transition hover:bg-indigo">Open the app</Link>
        </nav>
      </div>
    </header>
  );
}

const SEEN: { label: string; value: string; hidden?: boolean }[] = [
  { label: "Wallet address", value: "Public" },
  { label: "Amount and time", value: "Public" },
  { label: "Owner's identity", value: "Name, date of birth", hidden: true },
  { label: "Owner's country", value: "India", hidden: true },
  { label: "Daily budget", value: "0.20 RLUSD", hidden: true },
];

function Hero() {
  return (
    <section className="grain relative overflow-hidden">
      <div className="pointer-events-none absolute right-[-10%] top-[-10%] h-[50vw] w-[50vw] rounded-full bg-marigold/20 blur-[120px]" />
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 pb-20 pt-14 md:px-8 lg:grid-cols-[1.25fr_1fr] lg:pb-28 lg:pt-24">
        <div>
          <BlurWords as="h1" onLoad text={"Your agent pays.\nYour details stay yours."} className="display text-[clamp(36px,5.2vw,70px)]" />
          <p className="mt-7 max-w-[560px] text-[18px] leading-relaxed text-ink-2">
            Give an AI agent a budget and let it buy from paid APIs. Noct402 is building a way for it to prove each payment is allowed, without showing who you are or how much it can spend.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <OpenApp />
            <a href="#how" className="text-[15px] font-medium text-indigo underline-offset-4 hover:underline">Watch a payment</a>
          </div>
          <p className="mt-5 max-w-[520px] text-[14px] leading-relaxed text-ink-2">
            Testnet preview. XRPL payments work today. The private checks pass our local tests but aren&apos;t connected yet.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4 text-[17px] font-semibold">
            <span className="text-[14px] font-normal text-ink-2">Built on</span>
            <span className="flex items-center gap-2.5"><XrplMark size={24} /> XRP Ledger</span>
            <span className="flex items-center gap-2.5"><MidnightMark size={26} /> Midnight</span>
          </div>
        </div>
        <div className="rounded-[28px] bg-ink p-7 text-cream shadow-[0_40px_80px_-40px_rgba(27,23,20,.6)] md:p-9">
          <h2 className="text-[17px] font-semibold">What an API will see</h2>
          <ul className="mt-5">
            {SEEN.map((s, i) => (
              <li key={s.label} className="flex items-center justify-between gap-4 border-b border-cream/10 py-3.5 text-[15px] last:border-0">
                <span className="text-cream/80">{s.label}</span>
                {s.hidden ? (
                  <span className="relative text-right font-medium">
                    <span aria-hidden="true" className="seal-value absolute right-0 whitespace-nowrap" style={{ animationDelay: `${0.9 + i * 0.25}s` }}>{s.value}</span>
                    <span className="seal-cover flex items-center gap-2 text-marigold" style={{ animationDelay: `${1.1 + i * 0.25}s` }}>
                      <Icon name="hidden" size={17} /> Private
                    </span>
                  </span>
                ) : (
                  <span className="font-medium">{s.value}</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[13px] leading-relaxed text-cream/70">This is the design, with example values. The private rows depend on checks that aren&apos;t connected yet.</p>
        </div>
      </div>
    </section>
  );
}

function What() {
  return (
    <section id="what" className="mx-auto max-w-[1240px] scroll-mt-20 px-5 py-20 md:px-8 md:py-28">
      <BlurWords as="h2" text="A permission check for agents that spend money" className="display max-w-[900px] text-[clamp(34px,4.4vw,60px)]" />
      <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h3 className="font-display text-[24px] font-semibold tracking-tight">The problem</h3>
          <p className="mt-3 text-[17px] leading-relaxed text-ink-2">
            An agent with a wallet can spend everything in it. The API it pays can&apos;t tell whether a verified person is behind it. Sending your ID and your limits with every payment would answer that, but then every API has them.
          </p>
        </div>
        <div>
          <h3 className="font-display text-[24px] font-semibold tracking-tight">What Noct402 adds</h3>
          <p className="mt-3 text-[17px] leading-relaxed text-ink-2">
            You set a limit once. For each payment, the agent makes a zero-knowledge proof: a mathematical check that your rules are met, without revealing them. The API gets a yes. If the answer isn&apos;t yes, no payment is made.
          </p>
        </div>
      </div>
    </section>
  );
}

function How() {
  return (
    <section id="how" className="scroll-mt-16 bg-sand py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <BlurWords as="h2" text="Behind one payment" className="display text-[clamp(34px,4.4vw,60px)]" />
        <p className="mb-9 mt-5 max-w-[640px] text-[17px] leading-relaxed text-ink-2">
          Midnight checks that the payment is allowed. XRPL moves the money. Choose an outcome to see what each one does.
        </p>
        <PaymentFlow />
        <p className="mt-6 max-w-[760px] text-[14px] leading-relaxed text-ink-2">
          This is an illustration with example amounts. Asking, pricing, paying and delivering work on testnet now. Proving and approving aren&apos;t connected yet.
        </p>
      </div>
    </section>
  );
}

type Task = { icon: IconName; title: string; body: string; href?: string };
const TODAY: Task[] = [
  { icon: "wallet", title: "Get a test wallet", body: "Create one in your browser, already funded, or connect GemWallet.", href: "/app" },
  { icon: "refresh", title: "Swap XRP for RLUSD", body: "RLUSD is a US dollar stablecoin. Buy it on XRPL's own exchange.", href: "/app" },
  { icon: "bolt", title: "Pay an API", body: "Get a price, pay 0.05 in XRP or RLUSD, and receive the data.", href: "/app/pay" },
  { icon: "check", title: "Check the receipt", body: "Compare the payment on XRPL with what the API asked for.", href: "/app/pay" },
];
const NEXT: Task[] = [
  { icon: "clock", title: "Give an agent a daily budget", body: "Set the most it can spend per payment and per day." },
  { icon: "star", title: "Limit what it can buy", body: "Choose a category and an end date." },
  { icon: "close", title: "Cancel its permission", body: "Its next payment is refused." },
  { icon: "shield", title: "Prove you're verified", body: "Show you passed an identity check without sharing your details." },
];

function Tasks({ items }: { items: Task[] }) {
  return (
    <ul>
      {items.map((t) => {
        const row = (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-marigold-soft"><Icon name={t.icon} size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold">{t.title}</span>
              <span className="mt-0.5 block text-[15px] leading-relaxed text-ink-2">{t.body}</span>
            </span>
          </>
        );
        return (
          <li key={t.title} className="border-b border-line last:border-0">
            {t.href ? (
              <Link href={t.href} className="group flex items-center gap-4 py-5">
                {row}
                <Icon name="arrow-right" size={20} className="shrink-0 text-indigo transition-transform group-hover:translate-x-1" />
              </Link>
            ) : (
              <div className="flex items-center gap-4 py-5">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Do() {
  return (
    <section id="do" className="mx-auto max-w-[1240px] scroll-mt-20 px-5 py-20 md:px-8 md:py-28">
      <BlurWords as="h2" text="What you can do" className="display text-[clamp(34px,4.4vw,60px)]" />
      <div className="mt-10 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <FadeUp className="rounded-[26px] border border-line bg-paper px-6 pb-2 pt-7 md:px-8">
          <h3 className="font-display text-[24px] font-semibold tracking-tight">Now, on testnet</h3>
          <div className="mt-2"><Tasks items={TODAY} /></div>
        </FadeUp>
        <FadeUp className="rounded-[26px] border border-dashed border-mute/60 px-6 pb-2 pt-7 md:px-8">
          <h3 className="font-display text-[24px] font-semibold tracking-tight">Next, with private checks</h3>
          <div className="mt-2"><Tasks items={NEXT} /></div>
        </FadeUp>
      </div>
    </section>
  );
}

type Fact = [label: string, value: string, href?: string];
const MIDNIGHT: Fact[] = [
  ["Stores", "Sealed budgets and approvals"],
  ["Contracts", "KYC registry and agent budget"],
  ["Testing", "20 contract tests pass locally"],
  ["Network", "Not deployed yet"],
];
const XRPL: Fact[] = [
  ["Network", "Testnet (xrpl:1)"],
  ["Currencies", "XRP and RLUSD"],
  ["RLUSD issuer", RLUSD_ISSUER, accountUrl(RLUSD_ISSUER)],
  ["Payment standard", "x402 version 2"],
  ["Payment service", new URL(DEFAULT_FACILITATOR).host],
  ["Source tag", String(SOURCE_TAG)],
];

function Facts({ rows, dark = false }: { rows: Fact[]; dark?: boolean }) {
  return (
    <dl className="mt-7">
      {rows.map(([label, value, href]) => (
        <div key={label} className={`flex flex-col gap-1 border-t py-3.5 text-[15px] sm:flex-row sm:justify-between sm:gap-6 ${dark ? "border-cream/15" : "border-line"}`}>
          <dt className={`shrink-0 ${dark ? "text-cream/75" : "text-ink-2"}`}>{label}</dt>
          <dd className="min-w-0 break-words font-medium [overflow-wrap:anywhere] sm:text-right">
            {href ? <a href={href} target="_blank" rel="noreferrer" className="text-indigo hover:underline">{value}</a> : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Networks() {
  return (
    <section id="networks" className="mx-auto max-w-[1240px] scroll-mt-20 px-5 pb-20 md:px-8 md:pb-28">
      <BlurWords as="h2" text="Two networks, two jobs" className="display text-[clamp(34px,4.4vw,60px)]" />
      <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-[26px] bg-ink p-7 text-cream md:p-9">
          <MidnightMark size={52} />
          <h3 className="mt-6 font-display text-[30px] font-semibold tracking-tight">Midnight checks</h3>
          <p className="mt-2 text-[16px] leading-relaxed text-cream/80">
            A blockchain built for private data. It can confirm that a rule was followed while the details stay on your side.
          </p>
          <Facts rows={MIDNIGHT} dark />
        </div>
        <div className="rounded-[26px] border border-line bg-paper p-7 md:p-9">
          <XrplMark size={50} />
          <h3 className="mt-6 font-display text-[30px] font-semibold tracking-tight">XRPL pays</h3>
          <p className="mt-2 text-[16px] leading-relaxed text-ink-2">
            A public ledger made for payments. Each payment carries its invoice number, so it can&apos;t be reused for another one.
          </p>
          <Facts rows={XRPL} />
        </div>
      </div>
    </section>
  );
}

const QUESTIONS = [
  ["Does Noct402 hide who my agent pays?", "No. XRPL shows the payer, the receiver, the amount and the time of every payment. Noct402 is designed to hide the owner's identity and the budget."],
  ["Can an agent get around its limit?", "Not at an API that requires Noct402, once the checks are connected: without an approval, it gets no data. An agent that holds its own XRPL key could still pay someone else directly."],
  ["What if a payment fails after it's approved?", "It still counts towards that day's budget. This keeps the limit strict without asking anyone to report failed payments."],
  ["Does this use real money?", "No. Everything runs on test networks, and test XRP and RLUSD have no value."],
];

function Questions() {
  return (
    <section className="bg-sand py-20 md:py-28">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <BlurWords as="h2" text="Good to know" className="display text-[clamp(34px,4.4vw,60px)]" />
          <OpenApp className="mt-8" />
        </div>
        <div>
          {QUESTIONS.map(([q, a]) => (
            <details key={q} className="group border-b border-ink/15 first:border-t">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-5 text-[18px] font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <Icon name="chevron-down" size={22} className="shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="max-w-[640px] pb-6 text-[16px] leading-relaxed text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </div>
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
        <What />
        <How />
        <Do />
        <Networks />
        <Questions />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[14px] text-ink-2 md:px-8">
          <span className="flex items-center gap-2 font-medium text-ink"><Logo size={22} /> Noct402</span>
          <span>The XRPL and Midnight marks belong to their owners.</span>
        </div>
      </footer>
    </>
  );
}
