import { GaianClient } from "@gaian-network/sdk";

const apiKey = process.env.GAIAN_API_KEY;
const secretKey = process.env.GAIAN_API_SECRET;

if (!apiKey || !secretKey) {
  console.error(
    "Missing GAIAN_API_KEY / GAIAN_API_SECRET. Add them to apps/web/.env.local first.",
  );
  process.exit(1);
}

const environment =
  process.env.GAIAN_ENV === "production" ? "production" : "sandbox";

const client = new GaianClient({
  apiKey,
  secretKey,
  environment,
  debug: true,
});

console.log(`Gaian environment: ${environment}`);

let userId = process.env.GAIAN_USER_ID?.trim();

if (userId) {
  console.log(`Using existing GAIAN_USER_ID=${userId}`);
} else {
  console.log("Creating a tenant user…");
  const created = await client.createUser();
  userId = created.data?.userId;

  if (!userId) {
    console.error("Gaian did not return a userId.");
    process.exit(1);
  }

  console.log("");
  console.log("Add this line to apps/web/.env.local:");
  console.log(`GAIAN_USER_ID=${userId}`);
  console.log("");
}

let phStatus = "UNKNOWN";

try {
  const markets = await client.getMarkets({ userId });
  phStatus = markets.data?.markets?.PH?.status ?? "UNKNOWN";
  console.log("Market status:");
  console.log(JSON.stringify(markets.data?.markets ?? markets.data, null, 2));
} catch (error) {
  console.error("Could not read market status:", error);
}

let prefundEnabled = false;

try {
  const balance = await client.getOrganizationBalance();
  prefundEnabled = true;
  console.log("Prefund balance:");
  console.log(JSON.stringify(balance.data, null, 2));
} catch (error) {
  console.log("");
  console.log("Prefund: NOT ENABLED (optional)");
  console.log(
    "The default on-chain Stellar flow does not need prefund. Gaian only enables prefund billing per tenant, and it is not a self-serve toggle.",
  );
  console.log("");
  console.log("If you specifically want prefund billing, send this to Gaian:");
  console.log("  Email: tech@gaian.network, info@gaian.network");
  console.log("  Telegram: @faynguyen071");
  console.log("  Subject: Enable prefund billing — Tuláy sandbox tenant");
  console.log("");
  console.log(
    `  Hi Gaian team, please enable prefund billing on our sandbox tenant for Tuláy (Stellar Build Your Bridge 2026). GAIAN_USER_ID=${userId}; PH KYC is ${phStatus}. We need quotePrefund, orders/prefund and organization balance for a USDC-to-PHP QR Ph remittance demo. The current balance endpoint returns "organization isn't prefund type". Thank you.`,
  );
  console.log("");
}

if (phStatus === "APPROVED" || phStatus === "PENDING") {
  console.log(`PH KYC status: ${phStatus}. No new KYC link is needed.`);
} else {
  try {
    const kyc = await client.generateKycLink({
      userId,
      callbackUrl: "http://localhost:3000/status",
    });

    console.log("");
    console.log("Open this KYC link, complete the Philippines profile, then re-run:");
    console.log(kyc.data?.url ?? "(Gaian did not return a KYC URL)");
  } catch (error) {
    if (error?.code === "CONFLICT") {
      console.log("KYC was already submitted. No new KYC link is needed.");
    } else {
      console.error("Could not generate a KYC link:", error);
    }
  }
}

if (prefundEnabled) {
  console.log("Gaian prefund is enabled. Both prefund and on-chain flows can run.");
} else {
  console.log(
    "On-chain Stellar settlement is ready. Prefund is optional and not a blocker.",
  );
}
