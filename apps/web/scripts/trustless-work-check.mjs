import { TrustlessWorkClient } from "@trustless-work/escrow-js";

const apiKey = process.env.TRUSTLESS_WORK_API_KEY;
const baseURL =
  process.env.TRUSTLESS_WORK_API_URL ?? "https://beta.api.trustlesswork.com";

if (!apiKey) {
  console.error(
    "Missing TRUSTLESS_WORK_API_KEY. Create a V2 beta key at https://backoffice.trustlesswork.com/ and add it to apps/web/.env.local.",
  );
  process.exit(1);
}

console.log(`Trustless Work base URL: ${baseURL}`);

if (!baseURL.includes("beta.api.trustlesswork.com")) {
  console.warn(
    "This app is wired for the V2 beta API. A V1 key/host will return different shapes.",
  );
}

const client = new TrustlessWorkClient({
  baseURL,
  apiKey,
});

try {
  const page = await client.rest.listEscrows({ limit: 1 });

  console.log("V2 API key works.");
  console.log(`Visible escrows in this page: ${page.data.length}`);
  if (page.data[0]) {
    console.log(`Example contract: ${page.data[0].contractId}`);
  }
} catch (error) {
  console.error("Trustless Work check failed.");
  console.error(String(error));
  console.error("");
  console.error(
    "Common fixes: generate a V2 key in the BackOffice (not a V1 key), confirm the key is for testnet, and confirm the host is https://beta.api.trustlesswork.com.",
  );
  process.exit(1);
}
