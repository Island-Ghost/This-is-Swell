"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import gsap from "gsap";
import { MidnightMark, XrplMark } from "@/components/Brand";
import { Icon } from "@/components/Icon";

type NodeId = "agent" | "midnight" | "xrpl" | "api";
type ScenarioId = "allowed" | "over" | "cancelled";
interface Step {
  title: string;
  body: string;
  from: NodeId;
  to: NodeId;
  token: string;
  /** What the API's box says once this step has finished. */
  api: string;
}

const ASK: Step[] = [
  { title: "Ask", body: "The agent asks a paid API for data.", from: "agent", to: "api", token: "Request", api: "Request received" },
  { title: "Price", body: "The API replies with a price and an invoice number.", from: "api", to: "agent", token: "0.05 RLUSD", api: "Waiting for approval" },
];

const ALLOWED: Step[] = [
  ...ASK,
  { title: "Prove", body: "The agent makes a proof on its own machine. Midnight checks it.", from: "agent", to: "midnight", token: "Proof", api: "Waiting for approval" },
  { title: "Approve", body: "The API reads the approval. It learns yes, and nothing more.", from: "midnight", to: "api", token: "Approved", api: "Waiting for payment" },
  { title: "Pay", body: "The agent pays on XRPL, with the invoice number attached.", from: "agent", to: "xrpl", token: "0.05 RLUSD", api: "Waiting for payment" },
  { title: "Deliver", body: "The API sees the payment on XRPL and sends the data.", from: "api", to: "agent", token: "Data", api: "Paid, data sent" },
];

const blocked = (reason: string): Step[] => [
  ...ASK,
  { title: "Blocked", body: reason, from: "agent", to: "midnight", token: "No proof", api: "Waiting for approval" },
  { title: "Nothing is paid", body: "The API only learns there is no approval, not why. XRPL never sees a payment.", from: "api", to: "agent", token: "Not approved", api: "Not approved" },
];

const CHECKS = ["Verified owner", "Not sanctioned", "Permission active", "Within budget"];

const SCENARIOS: Record<ScenarioId, { label: string; steps: Step[]; spent: number; fails?: number }> = {
  allowed: { label: "Within budget", steps: ALLOWED, spent: 0.1 },
  over: { label: "Over budget", steps: blocked("Today's 0.20 budget is used up, so the agent can't make a valid proof."), spent: 0.2, fails: 3 },
  cancelled: { label: "Permission cancelled", steps: blocked("The owner cancelled this agent's permission, so it can't make a valid proof."), spent: 0.1, fails: 2 },
};
const SCENARIO_IDS = Object.keys(SCENARIOS) as ScenarioId[];
const CAP = 0.2;
const PRICE = 0.05;
const PROOF_STEP = 2;
const PAY_STEP = 4;

interface State {
  scenario: ScenarioId;
  step: number;
  arrived: boolean;
  /** Goes up on every start, so choosing the current step replays it. */
  run: number;
}
type Action = { type: "arrive" } | { type: "go"; step: number } | { type: "next" } | { type: "scenario"; scenario: ScenarioId };

function reduce(s: State, a: Action): State {
  if (a.type === "arrive") return { ...s, arrived: true };
  const start = { arrived: false, run: s.run + 1 };
  if (a.type === "scenario") return { ...start, scenario: a.scenario, step: 0 };
  if (a.type === "go") return { ...s, ...start, step: a.step };
  return { ...s, ...start, step: (s.step + 1) % SCENARIOS[s.scenario].steps.length };
}

type Point = { x: number; y: number };
const LINKS: [NodeId, NodeId][] = [["agent", "api"], ["agent", "midnight"], ["midnight", "api"], ["agent", "xrpl"], ["xrpl", "api"]];
const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function PaymentFlow() {
  const [{ scenario, step, arrived, run }, dispatch] = useReducer(reduce, { scenario: "allowed", step: 0, arrived: false, run: 0 });
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const [points, setPoints] = useState<Record<NodeId, Point> | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const token = useRef<HTMLDivElement>(null);
  const nodes = useRef<Partial<Record<NodeId, HTMLDivElement | null>>>({});

  const { steps, spent, fails } = SCENARIOS[scenario];
  const now = steps[step];
  const finished = arrived ? step : step - 1;
  const proved = finished >= PROOF_STEP;
  const isBlocked = fails !== undefined && proved;
  const paid = fails === undefined && finished >= PAY_STEP;
  const total = spent + (fails === undefined && proved ? PRICE : 0);

  // Lines and tokens join the middles of the boxes, wherever the layout puts them.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const at = (id: NodeId): Point => {
        const n = nodes.current[id]!;
        return { x: n.offsetLeft + n.offsetWidth / 2, y: n.offsetTop + n.offsetHeight / 2 };
      };
      setPoints({ agent: at("agent"), midnight: at("midnight"), xrpl: at("xrpl"), api: at("api") });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = token.current;
    if (!el || !points || !visible) return;
    const a = points[now.from];
    const b = points[now.to];
    if (prefersStill()) {
      gsap.set(el, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, xPercent: -50, yPercent: -50, opacity: 1 });
      const id = setTimeout(() => dispatch({ type: "arrive" }));
      return () => clearTimeout(id);
    }
    const tween = gsap.fromTo(
      el,
      { x: a.x, y: a.y, xPercent: -50, yPercent: -50, opacity: 1 },
      { x: b.x, y: b.y, duration: 1.9, ease: "power1.inOut", onComplete: () => dispatch({ type: "arrive" }) },
    );
    return () => void tween.kill();
  }, [now, run, points, visible]);

  const last = step === steps.length - 1;
  useEffect(() => {
    if (!playing || !visible || !arrived || prefersStill()) return;
    const id = setTimeout(() => dispatch({ type: "next" }), last ? 4200 : 1900);
    return () => clearTimeout(id);
  }, [playing, visible, arrived, last, run]);

  const hold = useCallback((id: NodeId) => (el: HTMLDivElement | null) => void (nodes.current[id] = el), []);
  const active = (id: NodeId) => now.from === id || now.to === id;
  const box = (id: NodeId, tone: string) =>
    `relative z-20 rounded-[22px] border p-5 transition-[border-color,box-shadow] duration-500 ${tone} ${active(id) ? "border-marigold shadow-[0_0_0_4px_rgba(244,167,59,.16)]" : "border-cream/12"}`;

  return (
    <div className="flex flex-col">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Choose an outcome" className="contents">
          {SCENARIO_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={scenario === id}
              onClick={() => dispatch({ type: "scenario", scenario: id })}
              className={`min-h-11 rounded-full px-5 text-[15px] font-medium transition ${scenario === id ? "bg-ink text-cream" : "border border-line bg-paper text-ink-2 hover:text-ink"}`}
            >
              {SCENARIOS[id].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="ml-auto flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper px-5 text-[15px] font-medium text-ink-2 transition hover:text-ink motion-reduce:hidden"
        >
          <Icon name={playing ? "pause" : "play"} size={16} />
          {playing ? "Pause" : "Play"}
        </button>
      </div>

      <div className="rounded-[28px] bg-ink p-4 text-cream sm:p-7">
        <div ref={stage} className="relative grid grid-cols-2 gap-x-4 gap-y-[72px] lg:auto-rows-fr lg:grid-cols-[250px_1fr_230px] lg:items-center lg:gap-x-0 lg:gap-y-12">
          {points && (
            <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              {LINKS.map(([a, b]) => {
                const on = (now.from === a && now.to === b) || (now.from === b && now.to === a);
                return (
                  <line
                    key={a + b}
                    x1={points[a].x} y1={points[a].y} x2={points[b].x} y2={points[b].y}
                    stroke={on ? "var(--color-marigold)" : "var(--color-cream)"}
                    strokeOpacity={on ? 0.9 : 0.2}
                    strokeWidth={on ? 2 : 1.500}
                    strokeDasharray="3 8"
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
          )}
          <div
            ref={token}
            aria-hidden="true"
            className={`absolute left-0 top-0 z-10 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-semibold opacity-0 ${fails !== undefined && step >= PROOF_STEP ? "bg-coral text-ink" : "bg-marigold text-ink"}`}
          >
            {now.token}
          </div>

          <div ref={hold("agent")} className={`${box("agent", "bg-[#2a241f]")} col-span-2 lg:col-span-1 lg:row-span-2`}>
            <div className="flex items-center gap-3 text-[17px] font-semibold"><Icon name="spark" size={24} className="text-marigold" /> Your agent</div>
            <div className="mt-4 flex items-baseline justify-between text-[14px]">
              <span className="text-cream/75">Spent today</span>
              <span className="tabular font-medium">{total.toFixed(2)} of {CAP.toFixed(2)}</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-cream/15">
              <div className="h-full origin-left rounded-full bg-marigold transition-transform duration-700" style={{ transform: `scaleX(${total / CAP})` }} />
            </div>
            <p className="mt-3 flex items-center gap-2 text-[13px] text-cream/75"><Icon name="hidden" size={16} /> Never shown to the API</p>
          </div>

          <div ref={hold("midnight")} className={`${box("midnight", "bg-night")} lg:mx-auto lg:w-[290px]`}>
            <div className="flex items-center gap-2.5 text-[17px] font-semibold"><MidnightMark size={24} /> Midnight</div>
            <ul className="mt-3 space-y-2 text-[14px] leading-snug">
              {CHECKS.map((check, i) => {
                const failed = isBlocked && i === fails;
                return (
                  <li key={check} className={`flex items-start gap-2 transition-colors duration-300 ${failed ? "text-[#ff9a82]" : proved ? "text-cream" : "text-cream/65"}`} style={{ transitionDelay: proved ? `${i * 110}ms` : "0ms" }}>
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                      {proved ? <Icon name={failed ? "close" : "check"} size={16} strokeWidth={2.6} className={failed ? "" : "text-marigold"} /> : <span className="h-1.5 w-1.5 rounded-full bg-cream/40" />}
                    </span>
                    {check}
                  </li>
                );
              })}
            </ul>
          </div>

          <div ref={hold("api")} className={`${box("api", "bg-[#2a241f]")} order-last col-span-2 lg:order-none lg:col-span-1 lg:row-span-2`}>
            <div className="flex items-center gap-3 text-[17px] font-semibold"><Icon name="bolt" size={24} className="text-marigold" /> Paid API</div>
            <p className="mt-3 text-[14px] text-cream/80">{finished < 0 ? "Ready" : steps[finished].api}</p>
          </div>

          <div ref={hold("xrpl")} className={`${box("xrpl", "bg-paper text-ink")} lg:mx-auto lg:w-[290px]`}>
            <div className="flex items-center gap-2.5 text-[17px] font-semibold"><XrplMark size={22} /> XRPL</div>
            <p className={`mt-3 text-[14px] font-medium ${paid ? "text-[#1c6a47]" : "text-ink-2"}`}>
              {paid ? "0.05 RLUSD paid" : isBlocked ? "No payment made" : "No payment yet"}
            </p>
            <p className="mt-1 text-[14px] leading-snug text-ink-2">Anyone can see payments here</p>
          </div>
        </div>
      </div>

      {/* On small screens the steps sit above the diagram, so the text stays in view. */}
      <div className="order-first mb-5 min-h-[92px] lg:hidden">
        <p className="font-display text-[21px] font-semibold tracking-tight text-indigo">{step + 1}. {now.title}</p>
        <p className="mt-1 text-[16px] leading-relaxed text-ink-2">{now.body}</p>
      </div>
      <ol className={`mt-5 grid gap-x-2 lg:gap-x-5 ${steps.length === 6 ? "grid-cols-6" : "grid-cols-4"}`}>
        {steps.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              aria-current={i === step ? "step" : undefined}
              aria-label={`${i + 1}. ${s.title}. ${s.body}`}
              onClick={() => { setPlaying(false); dispatch({ type: "go", step: i }); }}
              className="block min-h-11 w-full border-t-2 border-line py-3 text-center transition-colors lg:text-left hover:border-ink aria-[current]:border-indigo"
            >
              <span className={`font-display text-[19px] font-semibold tracking-tight ${i === step ? "text-indigo" : ""}`}>{i + 1}<span className="max-lg:hidden">. {s.title}</span></span>
              <span className="mt-1 block text-[15px] leading-relaxed text-ink-2 max-lg:hidden">{s.body}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
