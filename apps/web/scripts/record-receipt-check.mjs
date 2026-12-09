import {
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const rpcUrl = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const networkPassphrase =
  process.env.STELLAR_NETWORK_PASSPHRASE ??
  "Test SDF Network ; September 2015";
const contractId = process.env.TULAY_BRIDGE_CONTRACT_ID;
const sender = process.env.STELLAR_PLATFORM_ADDRESS;
const secret = process.env.STELLAR_PLATFORM_SECRET;
const recipient =
  process.env.TULAY_CHECK_RECIPIENT ??
  "GC5V4SCE6T77VRTTROYF7WRLPNSR35O5WRJ24TPIYWGZW4VOQTNUW26V";

if (!contractId || !sender || !secret) {
  console.error(
    "Missing TULAY_BRIDGE_CONTRACT_ID, STELLAR_PLATFORM_ADDRESS or STELLAR_PLATFORM_SECRET.",
  );
  process.exit(1);
}

const server = new rpc.Server(rpcUrl, {
  allowHttp: rpcUrl.startsWith("http://"),
});

const escrowId = `edge-check-${Date.now()}`;
const amountStroops = 15_000_000n; // 1.5 USDC, above the $1 contract minimum.

const account = await server.getAccount(sender);
const contract = new Contract(contractId);

const transaction = new TransactionBuilder(account, {
  fee: "1000000",
  networkPassphrase,
})
  .addOperation(
    contract.call(
      "lock_and_record",
      nativeToScVal(sender, { type: "address" }),
      nativeToScVal(recipient, { type: "address" }),
      nativeToScVal(escrowId, { type: "string" }),
      nativeToScVal(amountStroops, { type: "i128" }),
      nativeToScVal("QRPH", { type: "symbol" }),
    ),
  )
  .setTimeout(60)
  .build();

const prepared = await server.prepareTransaction(transaction);
prepared.sign(Keypair.fromSecret(secret));

const sent = await server.sendTransaction(prepared);
console.log("submitted", sent.status, sent.hash);

let result = await server.getTransaction(sent.hash);
for (let i = 0; i < 20 && String(result.status) === "NOT_FOUND"; i++) {
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  result = await server.getTransaction(sent.hash);
}

console.log("status", result.status);

if (String(result.status) !== "SUCCESS") {
  console.error(result);
  process.exit(1);
}

if ("returnValue" in result && result.returnValue) {
  const receipt = scValToNative(result.returnValue);
  console.log(
    "receipt",
    JSON.stringify(receipt, (_key, value) =>
      typeof value === "bigint" ? value.toString() : value,
    ),
  );
}

console.log(
  "explorer",
  `https://stellar.expert/explorer/testnet/tx/${sent.hash}`,
);
console.log("escrowId", escrowId);
