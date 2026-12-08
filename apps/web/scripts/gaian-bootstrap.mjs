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

try {
  const markets = await client.getMarkets({ userId });
  console.log("Market status:");
  console.log(JSON.stringify(markets.data?.markets ?? markets.data, null, 2));
} catch (error) {
  console.error("Could not read market status:", error);
}

try {
  const balance = await client.getOrganizationBalance();
  console.log("Prefund balance:");
  console.log(JSON.stringify(balance.data, null, 2));
} catch (error) {
  console.log(
    "Prefund balance is not available yet. Ask Gaian to enable the prefund billing model on this tenant.",
  );
  console.log(String(error));
}

try {
  const kyc = await client.generateKycLink({
    userId,
    callbackUrl: "http://localhost:3000/status",
  });

  console.log("");
  console.log("Open this KYC link, complete the Philippines profile, then re-run:");
  console.log(kyc.data?.url ?? "(Gaian did not return a KYC URL)");
} catch (error) {
  console.error("Could not generate a KYC link:", error);
}
