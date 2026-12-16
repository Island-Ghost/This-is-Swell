// An in-memory Midnight ledger fed with real proofs from the WASM prover. Fees
// are off and no node is involved. It replays every contract rule on the public
// transcript, but it does NOT verify the proofs: the ledger's WASM build leaves
// that out (README of midnight-ledger, feature `proof-verifying`). Only a
// Midnight node does.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import type { CallProofData, ContractState as RuntimeState } from "@midnight-ntwrk/compact-runtime";
import {
  ContractDeploy, ContractState, CostModel, Intent, LedgerParameters, LedgerState,
  PrePartitionContractCall, PreTranscript, QueryContext, Transaction, TransactionContext,
  WellFormedStrictness, communicationCommitmentRandomness,
} from "@midnightntwrk/ledger-v9";
import { provingProvider } from "@midnightntwrk/zkir-v3";
import { NOW } from "./harness.ts";

const NETWORK = "undeployed";
const PARAMS = process.env.MIDNIGHT_ZK_PARAMS ?? `${homedir()}/.cache/midnight/zk-params`;
const cost = CostModel.initialCostModel();
const limits = LedgerParameters.initialParameters();
const strictness = new WellFormedStrictness();
strictness.enforceBalancing = false;

const contractOf: Record<string, string> = {
  currentRules: "KycRegistry", publishSanctions: "KycRegistry", setIssuer: "KycRegistry",
  createGrant: "AgentBudget", revokeGrant: "AgentBudget", authorize: "AgentBudget",
};
const artifact = (circuit: string, kind: string) =>
  readFileSync(new URL(`../build/${contractOf[circuit]}/${kind}`, import.meta.url));

const provider = provingProvider({
  lookupKey: async (circuit) => ({
    proverKey: artifact(circuit, `keys/${circuit}.prover`),
    verifierKey: artifact(circuit, `keys/${circuit}.verifier`),
    ir: artifact(circuit, `zkir/${circuit}.bzkir`),
  }),
  getParams: async (k) => readFileSync(`${PARAMS}/bls_midnight_2p${k}`),
});

export type Proven = Awaited<ReturnType<ProofLedger["prove"]>>;

export class ProofLedger {
  state = LedgerState.blank(NETWORK);
  readonly now = new Date(NOW * 1000);
  readonly #ttl = new Date(NOW * 1000 + 3_600_000);

  deploy = async (runtimeState: RuntimeState) => {
    const deploy = new ContractDeploy(ContractState.deserialize(runtimeState.serialize()));
    const tx = await Transaction.fromParts(
      NETWORK, undefined, undefined, Intent.new(this.#ttl).addDeploy(deploy),
    ).prove(provider, cost);
    this.apply(tx.bind());
    return deploy.address;
  };

  /** One transaction holding the call and every call it made to other contracts. */
  async prove(trace: CallProofData[]) {
    const calls = trace.map((call) => {
      const op = this.state.index(call.contractAddress)!.operation(call.circuitId)!;
      const context = new QueryContext(
        this.state.index(call.contractAddress)!.data, call.contractAddress);
      const block = context.block;
      block.secondsSinceEpoch = BigInt(NOW);
      context.block = block;
      return new PrePartitionContractCall(
        call.contractAddress, call.circuitId, op,
        new PreTranscript(context, call.publicTranscript, call.commCommData?.commComm),
        call.privateTranscriptOutputs, call.input, call.output,
        call.commCommData?.commCommRand ?? communicationCommitmentRandomness(), call.circuitId,
      );
    });
    const tx = Transaction.fromParts(NETWORK).addCalls({ tag: "first" }, calls, limits, this.#ttl);
    return (await tx.prove(provider, cost)).bind();
  }

  /** Checks the transaction's structure. Accepts forged proofs, see above. */
  checkStructure(tx: Proven) {
    return tx.wellFormed(this.state, strictness, this.now);
  }

  apply(tx: Proven) {
    const block = {
      secondsSinceEpoch: BigInt(NOW), secondsSinceEpochErr: 0,
      parentBlockHash: "00".repeat(32), lastBlockTime: BigInt(NOW),
    };
    const [next, result] = this.state.apply(this.checkStructure(tx), new TransactionContext(this.state, block));
    if (result.type !== "success") throw new Error(result.toString());
    this.state = next;
  }
}
