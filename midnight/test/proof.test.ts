// Slow: makes real zero-knowledge proofs. Run with `npm run test:proof`.
import { Transaction } from "@midnightntwrk/ledger-v9";
import { beforeAll, describe, expect, it } from "vitest";
import { bytes, setup } from "./harness.ts";
import { ProofLedger, type Proven } from "./ledger.ts";

const timed = async <T>(label: string, run: () => T | Promise<T>) => {
  const start = performance.now();
  const value = await run();
  console.log(`${label}: ${((performance.now() - start) / 1000).toFixed(2)} s`);
  return value;
};

describe.skipIf(!process.env.PROOFS)("real proofs", { timeout: 600_000 }, () => {
  const ledger = new ProofLedger();
  let s: Awaited<ReturnType<typeof setup>>;
  let first: Proven;

  beforeAll(async () => {
    s = await setup({
      deploy: ledger.deploy,
      policy: { maxPerPayment: 0x1122334455667n, dailyCap: 0x7766554433221n },
      subjectKey: 0x1a2b3c4d5e6f70819203a4b5c6d7e8n,
    });
    const created = await timed("prove createGrant", () => ledger.prove(s.createTrace));
    ledger.apply(created);
  }, 600_000);

  it("accepts an honest payment, with the KYC call in the same transaction", async () => {
    const { context } = await s.pay();
    const trace = context.callProofDataTrace;
    expect(trace.map((c) => c.circuitId)).toEqual(["currentRules", "authorize"]);
    first = await timed("prove authorize + currentRules", () => ledger.prove(trace));
    expect(() => ledger.checkStructure(first)).not.toThrow();
    console.log(`transaction: ${first.serialize().length} bytes`);

    // If this ever fails, the WASM ledger has started verifying proofs. Until
    // then a Node.js gateway must never treat `wellFormed` as a proof check.
    const raw = Buffer.from(first.serialize());
    const call = [...first.intents!.values()][0].actions[0];
    if (!("proof" in call)) throw new Error("expected a contract call");
    const body = Buffer.from(call.proof.serialize()).subarray(60, -60);
    const at = raw.indexOf(body);
    expect(at).toBeGreaterThan(0);
    raw.fill(0, at, at + body.length);
    const forged = Transaction.deserialize("signature", "proof", "binding", raw) as Proven;
    expect(() => ledger.checkStructure(forged)).not.toThrow();

    ledger.apply(first);
  });

  it("puts nothing private in the transaction", () => {
    const tx = Buffer.from(first.serialize());
    const { policy, salt, spending } = s.priv.secrets;
    const c = s.priv.credential;
    const le = (n: bigint) => Buffer.from(n.toString(16).padStart(32, "0"), "hex").reverse()
      .subarray(0, Math.ceil(n.toString(16).length / 2));
    const hidden: Record<string, Buffer> = {
      ownerSecret: Buffer.from(s.priv.ownerSecret), agentSecret: Buffer.from(s.priv.agentSecret),
      salt: Buffer.from(salt), ownerId: Buffer.from(policy.ownerId),
      agentId: Buffer.from(policy.agentId), category: Buffer.from(policy.category),
      perPayment: le(policy.maxPerPayment), dailyCap: le(policy.dailyCap),
      remaining: le(policy.dailyCap - spending.spent), subjectKey: le(c.subjectKey),
      grantExpiry: le(policy.expiresAt), credentialExpiry: le(c.expiresAt),
      invoice: Buffer.from(bytes(10)), recipient: Buffer.from(bytes(6)), payer: Buffer.from(bytes(7)),
    };
    for (const [name, value] of Object.entries(hidden)) {
      expect(tx.includes(value), name).toBe(false);
      expect(tx.includes(Buffer.from(value).reverse()), `${name} reversed`).toBe(false);
    }
    // The search does find what is meant to be public.
    expect(tx.includes(Buffer.from(s.grantId))).toBe(true);
  });

  it("rejects a replay of an accepted transaction", () => {
    expect(() => ledger.apply(first)).toThrow();
  });

  it("cannot prove a changed amount, even when the JavaScript checks are skipped", async () => {
    const { context } = await s.pay();
    const trace = context.callProofDataTrace;
    const call = trace.at(-1)!;
    // input = grantId, then the payment: invoiceHash, amount, ...
    expect([...call.input.value[2]]).toEqual([0x50, 0xc3]); // 50,000
    call.input.value[2] = Uint8Array.of(0x51, 0xc3);
    const error = await ledger.prove(trace).then(() => undefined, String);
    console.log(`prover refused: ${error}`);
    expect(error).toBeDefined();
  });
});
