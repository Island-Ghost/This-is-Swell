// Runs both contracts in the Compact runtime, with AgentBudget really calling
// KycRegistry. No node, no proofs.
import { readFileSync } from "node:fs";
import {
  type CircuitContext,
  ContractOperation,
  type ContractState,
  createCircuitContext,
  createConstructorContext,
  encodeContractAddress,
  jubjubSampleScalar,
  jubjubSchnorrSign,
  jubjubSchnorrVerifyingKey,
  sampleContractAddress,
  CompactTypeField,
  CompactTypeVector,
} from "@midnight-ntwrk/compact-runtime";
import * as Budget from "../build/AgentBudget/contract/index.js";
import * as Kyc from "../build/KycRegistry/contract/index.js";
import { SanctionsList } from "../src/sanctions.ts";

export const { pureCircuits: pure } = Budget;
export const DAY = 86_400;
export const NOW = 20_000 * DAY + 3_600;
export const INDIA = 356n;

const COIN_KEY = "0".repeat(64);
const messageType = new CompactTypeVector(5, CompactTypeField);
export const bytes = (n: number) => new Uint8Array(32).fill(n);

/** What the agent's machine holds. Tests tamper with it to play a cheating agent. */
export type Private = {
  ownerSecret: Uint8Array;
  agentSecret: Uint8Array;
  secrets: Budget.GrantSecrets;
  credential: Budget.Credential;
  signature: Budget.JubjubSchnorrSignature;
  list: SanctionsList;
  forgedGap?: ReturnType<SanctionsList["pathFor"]>;
};

const budgetContract = new Budget.Contract<Private>({
  ownerSecret: (c) => [c.privateState, c.privateState.ownerSecret],
  agentSecret: (c) => [c.privateState, c.privateState.agentSecret],
  grantSecrets: (c) => [c.privateState, c.privateState.secrets],
  signedCredential: (c) => [c.privateState, [c.privateState.credential, c.privateState.signature]],
  sanctionsGap: (c, subject) => [
    c.privateState,
    c.privateState.forgedGap ?? c.privateState.list.pathFor(subject),
  ],
});
const kycContract = new Kyc.Contract<Uint8Array>({
  adminSecret: (c) => [c.privateState, c.privateState],
});

function withKeys(state: ContractState, name: string, circuits: string[]) {
  for (const circuit of circuits) {
    const op = new ContractOperation();
    op.verifierKey = readFileSync(
      new URL(`../build/${name}/keys/${circuit}.verifier`, import.meta.url),
    );
    state.setOperation(circuit, op);
  }
  return state;
}

export type Deploy = (state: ContractState) => string | Promise<string>;

export class World {
  now = NOW;
  kycAddress = "";
  budgetAddress = "";
  readonly issuerKey = jubjubSampleScalar();
  readonly adminSecret = bytes(9);
  kycState!: ContractState;
  budgetState!: ContractState;

  static async create(list: SanctionsList, deploy: Deploy = sampleContractAddress) {
    const w = new World();
    const allowed = [INDIA, 840n, 0n, 0n, 0n, 0n, 0n, 0n];
    const kyc = await kycContract.initialState(
      createConstructorContext(w.adminSecret, COIN_KEY),
      jubjubSchnorrVerifyingKey(w.issuerKey), allowed, list.root, BigInt(NOW + 2 * DAY),
    );
    w.kycState = withKeys(kyc.currentContractState, "KycRegistry",
      ["currentRules", "publishSanctions", "setIssuer"]);
    w.kycAddress = await deploy(w.kycState);
    const budget = await budgetContract.initialState(
      createConstructorContext({} as Private, COIN_KEY),
      { bytes: encodeContractAddress(w.kycAddress) },
    );
    w.budgetState = withKeys(budget.currentContractState, "AgentBudget",
      ["createGrant", "revokeGrant", "authorize"]);
    w.budgetAddress = await deploy(w.budgetState);
    return w;
  }

  get ledger() {
    return Budget.ledger(this.budgetState.data);
  }

  sign(credential: Budget.Credential, key = this.issuerKey) {
    return jubjubSchnorrSign(messageType, pure.credentialMessage(credential), key);
  }

  async budget<R>(
    circuitId: "createGrant" | "revokeGrant" | "authorize",
    priv: Private,
    run: (c: Budget.Contract<Private>["provableCircuits"], ctx: CircuitContext<Private>) =>
      Promise<{ result: R; context: CircuitContext<Private> }>,
  ) {
    const context = createCircuitContext({
      circuitId, contractAddress: this.budgetAddress, coinPublicKeyOrZswapState: COIN_KEY,
      contractState: this.budgetState, privateState: priv, time: this.now,
      parentBlockHash: "0".repeat(64),
      crossContract: {
        stateProvider: { getContractState: async (_, a) => a === this.kycAddress ? this.kycState : undefined },
        moduleProvider: { resolve: (a) => a === this.kycAddress ? async () => Kyc : undefined },
      },
    });
    const out = await run(budgetContract.provableCircuits, context);
    this.budgetState.data = out.context.callContext.currentQueryContext.state;
    return out;
  }

  async publishSanctions(list: SanctionsList, validUntil: number, secret = this.adminSecret) {
    const context = createCircuitContext({
      circuitId: "publishSanctions", contractAddress: this.kycAddress,
      coinPublicKeyOrZswapState: COIN_KEY, contractState: this.kycState,
      privateState: secret, time: this.now,
    });
    const out = await kycContract.provableCircuits.publishSanctions(context, list.root, BigInt(validUntil));
    this.kycState.data = out.context.callContext.currentQueryContext.state;
  }
}

/** The brief's demo numbers: 0.05 RLUSD per call, 0.20 a day. */
export async function setup(options: {
  jurisdiction?: bigint; subjectKey?: bigint; listed?: bigint[];
  policy?: Partial<Budget.Policy>; credentialExpiresAt?: number; deploy?: Deploy;
} = {}) {
  const list = new SanctionsList(options.listed ?? [100n, 5_000n, 1n << 100n]);
  const world = await World.create(list, options.deploy);
  const ownerSecret = bytes(1), agentSecret = bytes(2), salt = bytes(3);
  const ownerId = pure.ownerIdOf(ownerSecret);
  const policy: Budget.Policy = {
    ownerId, agentId: pure.agentIdOf(agentSecret), asset: bytes(4), category: bytes(5),
    maxPerPayment: 100_000n, dailyCap: 200_000n, expiresAt: BigInt(NOW + 30 * DAY),
    ...options.policy,
  };
  const credential: Budget.Credential = {
    ownerId, subjectKey: options.subjectKey ?? 4_000n,
    jurisdiction: options.jurisdiction ?? INDIA,
    expiresAt: BigInt(options.credentialExpiresAt ?? NOW + 60 * DAY),
  };
  const priv: Private = {
    ownerSecret, agentSecret, list, credential, signature: world.sign(credential),
    secrets: { policy, salt, spending: { day: 0n, spent: 0n } },
  };
  const { result: grantId, context: created } = await world.budget("createGrant", priv, (c, x) =>
    c.createGrant(x, policy, salt));

  let invoice = 10;
  const payment = (change: Partial<Budget.Payment> = {}): Budget.Payment => ({
    invoiceHash: bytes(invoice++), amount: 50_000n, asset: bytes(4), category: bytes(5),
    recipient: bytes(6), payer: bytes(7), expiresAt: BigInt(world.now + 300), ...change,
  });
  const today = () => BigInt(Math.floor(world.now / DAY));

  /** An honest agent: proves, then updates its private running total. */
  const pay = async (p = payment(), day = today()) => {
    const out = await world.budget("authorize", priv, (c, x) => c.authorize(x, grantId, p, day));
    const before = priv.secrets.spending;
    priv.secrets.spending = { day, spent: (before.day === day ? before.spent : 0n) + p.amount };
    return out;
  };
  const revoke = (secret = ownerSecret) =>
    world.budget("revokeGrant", { ...priv, ownerSecret: secret }, (c, x) =>
      c.revokeGrant(x, grantId, salt));
  return { world, priv, grantId, policy, payment, pay, revoke, today,
    createTrace: created.callProofDataTrace };
}
