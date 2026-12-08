import { TrustlessWorkClient } from "@trustless-work/escrow-js";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";

const apiKey = process.env.TRUSTLESS_WORK_API_KEY;
const platformSecret = process.env.STELLAR_PLATFORM_SECRET;
const platformAddress = process.env.STELLAR_PLATFORM_ADDRESS;
const adminAddress =
  process.env.TRUSTLESS_WORK_ADMIN_ADDRESS ??
  "GBABIEOHAE4HW6444YQHYYSYK3YKOD5GL46P3RR6ZJY6PLQO2BYMNTJG";
const disputeResolverAddress =
  process.env.TRUSTLESS_WORK_DISPUTE_RESOLVER_ADDRESS ??
  "GAPFAYIEUB5LZ6ZWHKJ5LOZ2FYMOKOKM2HNDUTEJKLSEGLYLJB4MNT6C";

if (!apiKey || !platformSecret || !platformAddress) {
  console.error(
    "Missing TRUSTLESS_WORK_API_KEY, STELLAR_PLATFORM_ADDRESS or STELLAR_PLATFORM_SECRET.",
  );
  process.exit(1);
}

const sender = "CBSI53OUVDKG2VPIPQSD3RMBMZYD4P43QNE3DXAKPSOOJQOUYL3WW2Y5";
const recipient =
  process.env.TULAY_RECIPIENT_ADDRESS ??
  "GC5V4SCE6T77VRTTROYF7WRLPNSR35O5WRJ24TPIYWGZW4VOQTNUW26V";
const usdcSac = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

const client = new TrustlessWorkClient({
  baseURL:
    process.env.TRUSTLESS_WORK_API_URL ?? "https://beta.api.trustlesswork.com",
  apiKey,
});
client.setTimeoutMs(60_000);

const payload = {
  signer: platformAddress,
  engagementId: `tulay-live-check-${Date.now()}`,
  title: "Tulay live escrow check",
  description:
    "Live V2 beta deploy check with a C... approver, a G... receiver, and an admin distinct from the platform role.",
  platformFee: 0,
  roles: {
    // V2 beta requires G... for approvers and releaseSigners.
    // The smart account C... is not accepted in these role fields.
    approvers: [platformAddress],
    serviceProviders: [recipient],
    platform: platformAddress,
    releaseSigners: [platformAddress],
    disputeResolvers: [disputeResolverAddress],
    admin: adminAddress,
    observers: [],
  },
  milestones: [
    {
      description: "Live check tranche 1",
      amount: 10,
      receiver: recipient,
      approvalsTarget: 1,
      status: "pending",
    },
    {
      description: "Live check tranche 2",
      amount: 5,
      receiver: recipient,
      approvalsTarget: 1,
      status: "pending",
    },
  ],
  trustline: {
    contractId: usdcSac,
    symbol: "USDC",
  },
};

try {
  console.log("Building the live V2 deploy transaction…");
  const deployment = await client.rest.deployEscrow(payload, "multi-release");

  console.log("Predicted escrow contract:", deployment.contractId);
  console.log("Prepared tx hash:", deployment.txHash);

  const transaction = TransactionBuilder.fromXDR(
    deployment.unsignedXdr,
    "Test SDF Network ; September 2015",
  );

  if (!("sign" in transaction)) {
    throw new Error("Unexpected fee-bump envelope from Trustless Work.");
  }

  transaction.sign(Keypair.fromSecret(platformSecret));

  console.log("Submitting…");
  const sent = await client.rest.sendTransaction(transaction.toXDR());

  console.log("Sent tx hash:", sent.txHash);
  console.log("Escrow contract:", sent.contractId ?? deployment.contractId);
  console.log(
    "Explorer:",
    `https://stellar.expert/explorer/testnet/contract/${sent.contractId ?? deployment.contractId}`,
  );
  console.log("");
  console.log(
    "Deploy check passed. No funds were moved; funding needs testnet USDC in the platform account.",
  );
} catch (error) {
  console.error("Live escrow deploy check failed.");
  console.error(error);
  process.exit(1);
}
