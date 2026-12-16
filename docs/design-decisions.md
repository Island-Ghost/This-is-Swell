# Noct402 design decisions

Status: prototype, 17 December 2026. The two contracts in [`midnight/`](../midnight) are written and
tested locally. They are **not deployed yet**, and the gateway does not use them yet.

A payment works like this: the agent proves on Midnight that the payment is allowed, the gateway
checks that approval, and only then does the agent pay on XRPL.

## What the prototype showed

| Question | Answer | Evidence |
| --- | --- | --- |
| Can a proof check the KYC issuer's signature? | Yes | Edited, forged and borrowed credentials are all refused |
| Can it show the owner is not sanctioned without naming them? | Yes | A listed owner is refused, even with another person's valid list entry |
| Can a daily cap be enforced while staying private? | Yes | The fifth 0.05 payment under a 0.20 cap is refused, as is an agent that lies about its spending |
| Can KYC and budget be tied to the same owner and payment? | Yes | Both are checked in one circuit, against the owner named in the grant |
| How long does a proof take? | About 99 s in the slow prover | See [decision 2](#2-where-the-proof-is-verified) |

Run `npm test` in `midnight/` for the 20 contract tests, and `npm run test:proof` for the 4 tests that
make real proofs (about 2.5 minutes).

## 1. The running total

**Choice: a commitment per grant on Midnight, rewritten by every payment.**

- A grant's limits (per payment, per day, category, asset, agent, expiry) are stored only as a salted
  commitment. So is the pair "day, amount spent".
- To pay, the agent proves it knows what is behind both commitments, that
  `spent + amount <= daily cap`, and writes the new total's commitment.
- **Concurrency:** payments are serialised per grant. Two proofs made from the same total cannot both
  succeed, because the first changes the commitment the second relies on. The SDK must queue payments
  per grant. Different grants do not affect each other.
- **When it is debited:** when Midnight accepts the proof, before the XRPL payment. If the XRPL
  payment then fails, the amount still counts against that day. The alternative, refunding failures,
  would need a trusted party to report them.
- **Reset:** the day is a UTC day number checked against Midnight's block time, so an agent cannot
  claim another day. A proof made just before midnight UTC may have to be remade.

Rejected: a total kept by the gateway (the gateway would learn it and could change it), and one
pre-issued note per payment (allows concurrency, but needs fixed amounts).

The agent must save its new total only after Midnight confirms the payment. If that record is lost,
the grant cannot be used and the owner has to create a new one.

## 2. Where the proof is verified

**Choice: on-chain. The gateway reads the approval from Midnight's public state.**

A successful `authorize` call stores `nullifier -> payment hash`. The gateway recomputes the hash from
its own invoice and compares.

On-chain verification was preferred for its simplicity. The prototype added a stronger reason:
**the JavaScript ledger package does not verify contract proofs.** `wellFormed()` in
`@midnightntwrk/ledger-v9` 1.0.2 accepted a transaction whose proof had been overwritten with zeros,
even with `verifyContractProofs` set to true. The ledger's README says its WASM builds leave
verification out to save space. A Node.js gateway relying on that call would accept forged proofs.
`midnight/test/proof.test.ts` records this behaviour.

Consequences:

- Off-chain verification would need a native (Rust) verifier. Its latency has not been measured.
- The proofs made so far come from the official prover, which refused a tampered amount. They have
  **not** been checked by a verifier. `TODO(real):` the Preview network will be the first to do so.
- The gateway trusts the Midnight indexer it reads from.

Measured on an Apple M4 with 16 GB, using the WASM prover (`zkir-v3` 3.2.1):

| Circuit | Size (k) | Time |
| --- | --- | --- |
| `createGrant` | 15 | 40 to 45 s |
| `authorize` + `currentRules`, one payment | 16 + 8 | 96 to 99 s |
| `revokeGrant`, `publishSanctions`, `setIssuer` | 13 | not timed |

A payment is a transaction of about 12 KB. `TODO(real):` time the same proofs on the native proof
server, and measure Midnight confirmation time. Midnight Passport reports about 8 s for its own
circuits at k = 16 on the native server; that is their figure, not ours. Invoices must stay valid
longer than proving plus confirmation, so the expiry will be set from the native measurements.

## 3. Tying the proof to the XRPL payment

**Choice: one SHA-256 hash over every field the XRPL payment must match.**

| Field | Encoding (32 bytes unless noted) | Checked on XRPL against |
| --- | --- | --- |
| `invoiceHash` | SHA-256 of the invoice ID | `InvoiceID`, which `x402-xrpl` fills with the same hash |
| `amount` | Millionths of a unit, 64-bit integer | `delivered_amount`, so partial payments fail |
| `asset` | SHA-256 of network, currency and issuer | Currency and issuer delivered |
| `category` | SHA-256 of the category name | Not on XRPL; compared with the merchant's own policy |
| `recipient` | XRPL account ID, zero-padded | `Destination` |
| `payer` | XRPL account ID, zero-padded | `Account` |
| `expiresAt` | Unix seconds, 64-bit integer | The gateway refuses to settle after it |

- The contract treats these as opaque values. The encodings are the rule for the gateway and SDK,
  which are not built yet.
- `SourceTag` marks Noct402 traffic. It is not a security check.
- **Nullifier:** a hash of the agent's secret and the invoice. It is stored on Midnight, so an agent
  cannot authorise one invoice twice, and will also be unique in the gateway's database.
- A quoted amount with more than six decimal places must be refused, not rounded.

## 4. Sanctions and KYC

**Choice: a Merkle tree of the gaps in a sorted list.** The provider sorts the sanctioned keys and
publishes the root of a tree whose leaves are neighbouring pairs. Proving your key lies strictly
between a pair proves you are not on the list. The depth-16 tree holds up to 65,535 entries.

- **Updates:** the mock provider publishes daily. A new root applies to the next payment, and a proof
  made against the old root fails.
- **Freshness:** each root has an end date. After it, every payment is refused.
- **Jurisdiction:** the owner's country must be one of up to eight allowed codes. Which one is not
  revealed.
- The issuer and the sanctions provider are mocks. Signature and list checks are real.

**Two contracts, one proof of eligibility.** `KycRegistry` holds only public rules: issuer key, list
root and countries. `AgentBudget` calls it in the same transaction and checks the credential itself.
Passing the credential to the KYC contract was rejected: a called circuit cannot use private inputs,
and Compact requires every argument to be declared as disclosed.

## 5. What is still public

**On XRPL: payer, merchant, amount, asset and time of every payment. Noct402 does not hide who an
agent pays.** The `x402-xrpl` memo also carries the invoice ID.

**On Midnight:** a grant's ID, when it was created and revoked, how many payments it made and when, the
payment's expiry, and the day number. Anyone who knows an invoice ID and the payment details can
recompute the payment hash, and so link a grant to its XRPL payments.

**Kept private:** the limits, the remaining budget, the grant's expiry, and the owner's identity,
country and credential. A test searches a full payment transaction for these values and finds none.
However:

- The public payments add up to a lower bound on the daily cap.
- The agent's machine holds the credential, so it sees the owner's country and sanctions key.
- A remote proof server would see the private inputs too. It must run locally.

**Limits of enforcement:** the budget binds only at merchants that require Noct402. An agent holding
its own XRPL key can pay anyone else directly. A refused payment produces no proof, so the gateway
learns only that there was no approval. A revoked grant is the exception, as revocation is public.

## Versions

Checked against Midnight's support matrix on 16 December 2026.

| Component | Version | In use |
| --- | --- | --- |
| Compact compiler / language | 0.37.0 / 0.29.0 | Yes |
| `@midnight-ntwrk/compact-runtime` | 0.22.0 | Yes |
| `@midnightntwrk/ledger-v9` | 1.0.2 | Yes, tests only |
| `@midnightntwrk/zkir-v3` | 3.2.1 | Yes, tests only |
| Midnight.js | 6.0.0 | Planned |
| `@midnightntwrk/wallet-sdk` | 2.0.1 | Planned |
| Proof server | 9.0.2 | Planned |
| `x402-xrpl` | 0.3.4 | Yes, in `app/` |

What changed since this repository was written:

- Midnight moved to ledger 9. The older contracts in `contracts/` target ledger 8 and can no longer be
  deployed.
- The Preview network restarted on 7 November 2026, so earlier addresses no longer exist.
- The XRPL testnet was reset on 26 November 2026, and test RLUSD has a new issuer.

**Compiler bug to know about:** with 0.37.0, a call between contracts that returns a `JubjubPoint`
crashes key generation, and `--skip-zk` hides it. `KycRegistry` returns the issuer key as two
coordinates instead. Always compile with real keys before relying on a contract.
