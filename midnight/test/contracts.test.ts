import { jubjubSampleScalar } from "@midnight-ntwrk/compact-runtime";
import { describe, expect, it } from "vitest";
import { SanctionsList } from "../src/sanctions.ts";
import { DAY, NOW, bytes, pure, setup } from "./harness.ts";

describe("daily budget", () => {
  it("allows four payments of 0.05 under a 0.20 cap and blocks the fifth", async () => {
    const { world, pay } = await setup();
    for (let i = 0; i < 4; i++) await pay();
    const before = [...world.ledger.authorizations].length;
    await expect(pay()).rejects.toThrow("over the daily cap");
    expect(before).toBe(4);
    expect([...world.ledger.authorizations]).toHaveLength(4);
  });

  it("resets the next day", async () => {
    const { world, pay } = await setup();
    for (let i = 0; i < 4; i++) await pay();
    world.now += DAY;
    await pay();
    expect(world.ledger.authorizations.size()).toBe(5n);
  });

  it("blocks an agent that claims a different day to get a fresh budget", async () => {
    const { pay, payment, today } = await setup();
    for (let i = 0; i < 4; i++) await pay();
    await expect(pay(payment(), today() + 1n)).rejects.toThrow("wrong day");
    await expect(pay(payment(), today() - 1n)).rejects.toThrow("wrong day");
  });

  it("blocks an agent that lies about what it has spent", async () => {
    const { pay, priv } = await setup();
    for (let i = 0; i < 4; i++) await pay();
    priv.secrets.spending = { ...priv.secrets.spending, spent: 0n };
    await expect(pay()).rejects.toThrow("wrong running total");
  });

  it("blocks an agent that lies about its limits", async () => {
    const { pay, priv } = await setup();
    priv.secrets.policy = { ...priv.secrets.policy, dailyCap: 10n ** 12n };
    await expect(pay()).rejects.toThrow("wrong policy");
  });

  it("enforces the per-payment limit and rejects zero", async () => {
    const { pay, payment } = await setup();
    await expect(pay(payment({ amount: 100_001n }))).rejects.toThrow("over the per-payment limit");
    await expect(pay(payment({ amount: 0n }))).rejects.toThrow("amount is zero");
  });

  it("cannot be overflowed past the cap", async () => {
    const max = (1n << 64n) - 1n;
    const { pay, payment } = await setup({ policy: { maxPerPayment: max, dailyCap: 200_000n } });
    await pay();
    await expect(pay(payment({ amount: max }))).rejects.toThrow("over the daily cap");
  });
});

describe("grant", () => {
  it("is blocked once revoked, and only its owner can revoke it", async () => {
    const { pay, revoke } = await setup();
    await expect(revoke(bytes(99))).rejects.toThrow("not the grant owner");
    await pay();
    await revoke();
    await expect(pay()).rejects.toThrow("grant revoked");
  });

  it("is blocked when it ends before the payment does", async () => {
    const { pay } = await setup({ policy: { expiresAt: BigInt(NOW + 10) } });
    await expect(pay()).rejects.toThrow("grant expired");
  });

  it("only works for its own agent, asset and category", async () => {
    const { pay, payment, priv } = await setup();
    await expect(pay(payment({ asset: bytes(40) }))).rejects.toThrow("asset not allowed");
    await expect(pay(payment({ category: bytes(50) }))).rejects.toThrow("category not allowed");
    priv.agentSecret = bytes(20);
    await expect(pay()).rejects.toThrow("not the grant's agent");
  });
});

describe("owner credential", () => {
  it("blocks a sanctioned owner", async () => {
    const { pay } = await setup({ subjectKey: 5_000n });
    await expect(pay()).rejects.toThrow("owner is sanctioned");
  });

  it("blocks a sanctioned owner who shows any other real gap or a made-up one", async () => {
    const { pay, priv } = await setup({ subjectKey: 5_000n });
    for (const other of [50n, 4_000n, 6_000n]) {
      priv.forgedGap = priv.list.pathFor(other);
      await expect(pay()).rejects.toThrow("owner is sanctioned");
    }
    priv.forgedGap = { ...priv.list.pathFor(4_000n), leaf: { low: 100n, high: 9_000n } };
    await expect(pay()).rejects.toThrow("gap is not from the current sanctions list");
  });

  it("blocks an owner as soon as a new list names them", async () => {
    const { world, pay, priv } = await setup();
    await pay();
    const updated = new SanctionsList([100n, 4_000n, 5_000n]);
    await world.publishSanctions(updated, NOW + DAY);
    await expect(pay()).rejects.toThrow("gap is not from the current sanctions list");
    priv.list = updated;
    await expect(pay()).rejects.toThrow("owner is sanctioned");
  });

  it("stops everyone when the list is stale, and only the admin can publish", async () => {
    const { world, pay, priv } = await setup();
    await expect(world.publishSanctions(priv.list, NOW + 9 * DAY, bytes(8)))
      .rejects.toThrow("not the registry admin");
    world.now += 2 * DAY;
    await expect(pay()).rejects.toThrow("sanctions list is stale");
  });

  it("blocks a jurisdiction that is not allowed, and an empty one", async () => {
    await expect((await setup({ jurisdiction: 408n })).pay()).rejects.toThrow("jurisdiction not allowed");
    await expect((await setup({ jurisdiction: 0n })).pay()).rejects.toThrow("no jurisdiction");
  });

  it("blocks an expired credential", async () => {
    const { pay } = await setup({ credentialExpiresAt: NOW + 10 });
    await expect(pay()).rejects.toThrow("credential expired");
  });

  it("blocks a credential that was edited, forged, or issued to someone else", async () => {
    const { world, pay, priv } = await setup({ jurisdiction: 408n });
    const real = priv.credential;
    const bad = "credential not signed by the trusted issuer";
    priv.credential = { ...real, jurisdiction: 356n };
    await expect(pay()).rejects.toThrow(bad);
    priv.signature = world.sign(priv.credential, jubjubSampleScalar());
    await expect(pay()).rejects.toThrow(bad);
    priv.credential = { ...real, jurisdiction: 356n, ownerId: pure.ownerIdOf(bytes(77)) };
    priv.signature = world.sign(priv.credential);
    await expect(pay()).rejects.toThrow("credential belongs to someone else");
  });
});

describe("binding", () => {
  it("records a hash that changes with every field of the payment", async () => {
    const { world, pay, payment, priv } = await setup();
    const p = payment();
    await pay(p);
    const recorded = world.ledger.authorizations.lookup(
      pure.nullifierOf(priv.agentSecret, p.invoiceHash));
    expect(recorded).toEqual(pure.bindingOf(p));
    const changes = {
      invoiceHash: bytes(200), amount: p.amount + 1n, asset: bytes(201), category: bytes(202),
      recipient: bytes(203), payer: bytes(204), expiresAt: p.expiresAt + 1n,
    };
    for (const [field, value] of Object.entries(changes)) {
      expect(pure.bindingOf({ ...p, [field]: value }), field).not.toEqual(recorded);
    }
  });

  it("refuses to authorize the same invoice twice", async () => {
    const { pay, payment } = await setup();
    const p = payment();
    await pay(p);
    await expect(pay(p)).rejects.toThrow("invoice already authorized");
    await expect(pay({ ...p, recipient: bytes(66) })).rejects.toThrow("invoice already authorized");
  });

  it("refuses an expired payment", async () => {
    const { pay, payment } = await setup();
    await expect(pay(payment({ expiresAt: BigInt(NOW) }))).rejects.toThrow("payment expired");
  });
});
