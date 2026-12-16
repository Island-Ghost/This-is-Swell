// The mock sanctions provider: a sorted list turned into a Merkle tree of the
// gaps between neighbours. Being inside a gap proves you are not on the list.
import {
  CompactTypeMerkleTreeDigest,
  CompactTypeMerkleTreePath,
  CompactTypeUnsignedInteger,
  type CompactType,
  type MerkleTreeDigest,
  type MerkleTreePath,
  StateBoundedMerkleTree,
} from "@midnight-ntwrk/compact-runtime";

export type SanctionsGap = { low: bigint; high: bigint };

const DEPTH = 16;
const MAX_KEY = (1n << 128n) - 1n;
const key = new CompactTypeUnsignedInteger(MAX_KEY, 16);

const gapType: CompactType<SanctionsGap> = {
  alignment: () => key.alignment().concat(key.alignment()),
  fromValue: (value) => ({ low: key.fromValue(value), high: key.fromValue(value) }),
  toValue: (gap) => key.toValue(gap.low).concat(key.toValue(gap.high)),
};
const pathType = new CompactTypeMerkleTreePath(DEPTH, gapType);

export class SanctionsList {
  readonly root: MerkleTreeDigest;
  readonly #gaps: SanctionsGap[];
  readonly #tree: StateBoundedMerkleTree;

  constructor(sanctionedKeys: Iterable<bigint>) {
    const keys = [...new Set(sanctionedKeys)].sort((a, b) => (a < b ? -1 : 1));
    if (keys.some((k) => k <= 0n || k >= MAX_KEY)) throw new Error("sanctions key out of range");
    const edges = [0n, ...keys, MAX_KEY];
    this.#gaps = edges.slice(1).map((high, i) => ({ low: edges[i], high }));
    if (this.#gaps.length > 2 ** DEPTH) throw new Error("sanctions list is too long");

    let tree = new StateBoundedMerkleTree(DEPTH);
    this.#gaps.forEach((gap, i) => {
      tree = tree.update(BigInt(i), aligned(gap));
    });
    this.#tree = tree.rehash();
    this.root = CompactTypeMerkleTreeDigest.fromValue([...this.#tree.root()!.value]);
  }

  /** The gap around `subject`, or for a listed person the gap that starts at them. */
  pathFor(subject: bigint): MerkleTreePath<SanctionsGap> {
    const i = this.#gaps.findIndex((g) => g.low <= subject && subject < g.high);
    if (i < 0) throw new Error("subject key out of range");
    const path = this.#tree.pathForLeaf(BigInt(i), aligned(this.#gaps[i]));
    return pathType.fromValue([...path.value]);
  }
}

const aligned = (gap: SanctionsGap) => ({
  value: gapType.toValue(gap),
  alignment: gapType.alignment(),
});
