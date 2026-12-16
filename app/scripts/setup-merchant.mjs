// Creates and funds the testnet wallet that receives demo payments, opens its RLUSD trust line,
// and saves it to .env.local. Testnet only. The seed is written to the file and never printed.
import { appendFileSync, chmodSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client, Wallet } from "xrpl";

const file = fileURLToPath(new URL("../.env.local", import.meta.url));
const RLUSD = { currency: "524C555344000000000000000000000000000000", issuer: "rpcFL7MzZvGYFCihoUx9nrhhgAp4nSDdvG" };

const env = existsSync(file) ? readFileSync(file, "utf8") : "";
const saved = env.match(/^XRPL_PAY_TO_SEED=(\S+)$/m)?.[1];
const address = env.match(/^XRPL_PAY_TO=(\S+)$/m)?.[1];
if (address && !saved) {
  console.log(`.env.local already sets XRPL_PAY_TO=${address}, but not its seed. Open that wallet's RLUSD trust line yourself.`);
  process.exit(0);
}

const wallet = saved ? Wallet.fromSeed(saved) : Wallet.generate();
if (!saved) {
  appendFileSync(file, `${env && !env.endsWith("\n") ? "\n" : ""}XRPL_PAY_TO=${wallet.classicAddress}\nXRPL_PAY_TO_SEED=${wallet.seed}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
}

const client = new Client("wss://s.altnet.rippletest.net:51233", { connectionTimeout: 15_000 });
await client.connect();
try {
  const funded = await client
    .request({ command: "account_info", account: wallet.classicAddress, ledger_index: "validated" })
    .then(() => true, (e) => { if (e?.data?.error === "actNotFound") return false; throw e; });
  if (!funded) {
    console.log("Asking the XRPL testnet faucet for XRP…");
    await client.fundWallet(wallet);
  }
  const lines = await client.request({ command: "account_lines", account: wallet.classicAddress, peer: RLUSD.issuer });
  if (!lines.result.lines.some((l) => l.currency === RLUSD.currency)) {
    const res = await client.submitAndWait(
      { TransactionType: "TrustSet", Account: wallet.classicAddress, LimitAmount: { ...RLUSD, value: "1000000" } },
      { wallet, autofill: true },
    );
    if (res.result.meta?.TransactionResult !== "tesSUCCESS") throw new Error(`Trust line failed: ${res.result.meta?.TransactionResult}`);
    console.log(`RLUSD trust line opened: https://testnet.xrpl.org/transactions/${res.result.hash}`);
  }
  console.log(`Demo payments go to ${wallet.classicAddress} (saved in app/.env.local).`);
} finally {
  await client.disconnect();
}
