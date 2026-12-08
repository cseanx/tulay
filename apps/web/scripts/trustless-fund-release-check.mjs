import { TrustlessWorkClient } from "@trustless-work/escrow-js";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";

const apiKey = process.env.TRUSTLESS_WORK_API_KEY;
const platformSecret = process.env.STELLAR_PLATFORM_SECRET;
const platformAddress = process.env.STELLAR_PLATFORM_ADDRESS;
const contractId =
  process.env.TULAY_LIVE_ESCROW_ID ??
  "CDPVIUQ2ITGW36SU6HPQHMEO7KWFEWKS6MIBHLUUDAPJRQEQHAPSUCNN";
const escrowTotal = 15;
const milestoneIndex = 0;

if (!apiKey || !platformSecret || !platformAddress) {
  console.error(
    "Missing TRUSTLESS_WORK_API_KEY, STELLAR_PLATFORM_ADDRESS or STELLAR_PLATFORM_SECRET.",
  );
  process.exit(1);
}

const keypair = Keypair.fromSecret(platformSecret);
const client = new TrustlessWorkClient({
  baseURL:
    process.env.TRUSTLESS_WORK_API_URL ?? "https://beta.api.trustlesswork.com",
  apiKey,
});
client.setTimeoutMs(60_000);

async function signAndSubmit(label, unsignedXdr) {
  const transaction = TransactionBuilder.fromXDR(
    unsignedXdr,
    "Test SDF Network ; September 2015",
  );

  if (!("sign" in transaction)) {
    throw new Error("Unexpected fee-bump envelope.");
  }

  transaction.sign(keypair);
  console.log(`Submitting ${label}…`);
  const sent = await client.rest.sendTransaction(transaction.toXDR());
  console.log(`${label} tx:`, sent.txHash);
  return sent;
}

try {
  console.log("Escrow:", contractId);
  console.log("Funding", escrowTotal, "USDC…");
  const funding = await client.rest.fundEscrow(
    {
      contractId,
      signer: platformAddress,
      amount: escrowTotal,
    },
    "multi-release",
  );
  await signAndSubmit("fund", funding.unsignedXdr);

  console.log("Approving milestone", milestoneIndex, "…");
  const approval = await client.rest.approveMilestones(
    {
      contractId,
      approver: platformAddress,
      milestoneIndexes: [milestoneIndex],
    },
    "multi-release",
  );
  await signAndSubmit("approve", approval.unsignedXdr);

  console.log("Releasing milestone", milestoneIndex, "…");
  const release = await client.rest.releaseMilestones({
    contractId,
    releaseSigner: platformAddress,
    milestoneIndexes: [milestoneIndex],
  });
  await signAndSubmit("release", release.unsignedXdr);

  const escrow = await client.rest.getEscrow(contractId);
  console.log(
    "Escrow after release:",
    JSON.stringify(
      {
        status: escrow.escrow.status,
        balance: escrow.escrow.balance,
        totalAmount: escrow.escrow.totalAmount,
        milestones: escrow.escrow.milestones,
      },
      (_, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );
} catch (error) {
  console.error("Fund/release check failed.");
  console.error(error);
  process.exit(1);
}
