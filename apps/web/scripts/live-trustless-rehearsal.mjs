/**
 * Live Stellar testnet rehearsal through the authenticated UI:
 * passkey sign-up -> create a 5 USDC Trustless Work escrow -> release the
 * milestone with a fresh WebAuthn step-up -> verify receipt, DB persistence,
 * reload, sign-out/sign-in history.
 *
 * This creates a real testnet escrow and moves real testnet USDC from the
 * platform wallet to the recipient. Set SMOKE_LIVE=1 to run it.
 * Usage: SMOKE_LIVE=1 npm run rehearsal:live
 */
import { chromium } from "playwright-core";
import { Client } from "pg";

const baseUrl = process.env.BASE_URL || "http://localhost:3000";
const chromePath =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";

if (process.env.SMOKE_LIVE !== "1") {
  console.error("Refusing to run: set SMOKE_LIVE=1 to create a live testnet escrow.");
  process.exit(1);
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

const startedAt = new Date();
const displayName = `Live Rehearsal ${Date.now()}`;
let smartAccountId = null;
let engagementId = null;
let browser;
let page;
let db = null;
let bridgeReceipt = null;
let releasePayload = null;

async function cleanup() {
  if (!process.env.DATABASE_URL) return;
  if (!db) {
    db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect().catch(() => null);
  }
  if (!db) return;
  try {
    if (smartAccountId) {
      await db.query("delete from users where smart_account_id = $1", [smartAccountId]);
    }
    if (engagementId) {
      await db.query("delete from escrow_receipts where escrow_id = $1", [engagementId]);
    }
    await db.query("delete from auth_challenges where created_at >= $1", [startedAt.toISOString()]);
  } catch (error) {
    console.error("Cleanup failed:", error);
  }
}

const cdpResponses = [];
try {
  browser = await chromium.launch({
    executablePath: chromePath,
    headless: !process.env.HEADED,
    args: ["--no-first-run", "--no-default-browser-check"],
  });
  const context = await browser.newContext();
  page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    const url = response.url();
    if (
      url.includes("/api/auth/step-up/") ||
      url.includes("/api/remittance/create-escrow") ||
      url.includes("/api/remittance/release")
    ) {
      cdpResponses.push({ status: response.status(), url: url.replace(baseUrl, "") });
    }
    if (process.env.DEBUG_UI && response.status() >= 400) {
      console.log("[response]", response.status(), url);
    }
  });
  if (process.env.DEBUG_UI) {
    page.on("requestfailed", (request) =>
      console.log("[requestfailed]", request.method(), request.url(), request.failure()?.errorText),
    );
    page.on("console", (message) => console.log("[browser]", message.type(), message.text()));
  }

  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      ctap2Version: "ctap2_1",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  console.log("1. Signing up with a virtual passkey...");
  await page.goto(`${baseUrl}/sign-up`, { waitUntil: "networkidle" });
  await page.getByPlaceholder("Juan Dela Cruz").fill(displayName);
  await page.getByRole("button", { name: /Create account with passkey/i }).click();
  await page.waitForURL("**/send", { timeout: 120_000 });
  await page.getByText("Passkey smart account connected").waitFor({ timeout: 15_000 });

  const me = await page.evaluate(async () => {
    const response = await fetch("/api/auth/me");
    return response.json();
  });
  smartAccountId = me.user.smartAccountId;
  assert(smartAccountId?.startsWith("C"), "smart account deployed");
  console.log(`   account ${smartAccountId}`);

  console.log("2. Creating a single-milestone 5 USDC escrow...");
  await page.getByRole("button", { name: "Remove milestone 3" }).click();
  await page.getByRole("button", { name: "Remove milestone 2" }).click();
  const titleInput = page.getByLabel(/Escrow title/i);
  await titleInput.fill("Live auth rehearsal");
  await page.getByLabel(/Milestone 1 description/i).fill("Live release rehearsal");
  await page.getByLabel(/Milestone 1 amount in USDC/i).fill("5");

  const createResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/remittance/create-escrow") &&
      response.request().method() === "POST",
    { timeout: 180_000 },
  );
  await page.getByRole("button", { name: /Lock USDC in escrow/i }).click();
  const createResponse = await createResponsePromise;
  const createPayload = await createResponse.json().catch(() => null);
  if (!createResponse.ok() || !createPayload?.escrow) {
    throw new Error(
      `create-escrow failed (${createResponse.status()}): ${JSON.stringify(createPayload)}`,
    );
  }
  const escrow = createPayload.escrow;
  engagementId = escrow.engagementId;
  bridgeReceipt = escrow.bridgeReceipt ?? null;
  console.log(
    `   escrow ${escrow.contractId} (engagement ${engagementId}) status=${escrow.status}${bridgeReceipt ? `, receipt tx ${bridgeReceipt.txHash}` : ", no bridge receipt"}`,
  );
  await page.getByText("Locked and visible").waitFor({ timeout: 15_000 });

  console.log("3. Releasing milestone 1 with a fresh passkey step-up...");
  const releaseResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/remittance/release") &&
      response.request().method() === "POST",
    { timeout: 180_000 },
  );
  await page.getByRole("button", { name: /^Release$/ }).click();
  const releaseResponse = await releaseResponsePromise;
  releasePayload = await releaseResponse.json().catch(() => null);
  if (!releaseResponse.ok() || !releasePayload?.ok) {
    throw new Error(
      `release failed (${releaseResponse.status()}): ${JSON.stringify(releasePayload)}`,
    );
  }
  assert(releasePayload.txHash, "release returned a transaction hash");
  console.log(
    `   release tx ${releasePayload.txHash} custody=${releasePayload.custodyStatus} fystack=${releasePayload.fystackSettlementId}`,
  );
  await page.getByText("Cash out this tranche").waitFor({ timeout: 30_000 });

  const stepUpCalls = cdpResponses.filter((entry) => entry.url.includes("/api/auth/step-up/"));
  assert(
    stepUpCalls.length === 2 && stepUpCalls.every((entry) => entry.status === 200),
    "release passed through step-up start + finish",
  );
  console.log("   step-up passkey confirmation succeeded (start 200, finish 200)");

  console.log("4. Verifying Neon persistence and receipt...");
  db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const userRows = await db.query(
    "select id, smart_account_id, display_name from users where smart_account_id = $1",
    [smartAccountId],
  );
  assert(userRows.rows.length === 1, "user persisted");
  const escrowRows = await db.query(
    "select * from escrows where engagement_id = $1 and user_id = $2",
    [engagementId, userRows.rows[0].id],
  );
  assert(escrowRows.rows.length === 1, "escrow persisted and owned by user");
  const milestoneRows = await db.query(
    "select index, status, amount_usdc from milestones where escrow_id = $1 order by index",
    [escrowRows.rows[0].id],
  );
  assert(
    milestoneRows.rows.length === 1 && milestoneRows.rows[0].status === "released",
    "milestone marked released",
  );
  const trancheRows = await db.query(
    "select * from released_tranches where escrow_id = $1 and milestone_index = 0",
    [engagementId],
  );
  assert(
    trancheRows.rows.length === 1 &&
      trancheRows.rows[0].tx_hash === releasePayload.txHash &&
      trancheRows.rows[0].cashout_order_id === null,
    "released tranche persisted as open with release tx hash",
  );
  const receiptRows = await db.query(
    "select * from escrow_receipts where escrow_id = $1",
    [engagementId],
  );
  assert(
    receiptRows.rows.length === 1 &&
      (!bridgeReceipt || receiptRows.rows[0].tx_hash === bridgeReceipt.txHash),
    "TulayBridge receipt pointer persisted",
  );
  console.log("   DB rows: user, escrow, released milestone, open tranche, receipt pointer");

  console.log("5. Reloading /send and checking saved escrow history...");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText("Locked and visible").waitFor({ timeout: 15_000 });
  await page.getByText("Released", { exact: true }).first().waitFor({ timeout: 15_000 });
  await page.getByRole("button", { name: /Live auth rehearsal/ }).first().waitFor({ timeout: 15_000 });

  console.log("6. Signing out and back in with the passkey...");
  await page.getByRole("button", { name: /^Sign out$/ }).first().click();
  await page.waitForURL(`${baseUrl}/`, { timeout: 15_000 });
  await page.goto(`${baseUrl}/sign-in`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sign in with passkey/i }).click();
  await page.waitForURL("**/send", { timeout: 60_000 });
  await page.getByText("Locked and visible").waitFor({ timeout: 15_000 });
  await page.getByText("Released", { exact: true }).first().waitFor({ timeout: 15_000 });

  const tranches = await page.evaluate(async (id) => {
    const response = await fetch(`/api/remittance/release?escrowId=${encodeURIComponent(id)}`);
    return { status: response.status, body: await response.json() };
  }, engagementId);
  assert(
    tranches.status === 200 &&
      tranches.body.tranches?.length === 1 &&
      tranches.body.tranches[0].txHash === releasePayload.txHash,
    "released tranche loads after sign-in",
  );

  await cdp.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId });
  assert(pageErrors.length === 0, `no page errors (${pageErrors.join("; ")})`);

  console.log("\nLive Trustless Work rehearsal PASSED");
  console.log(
    JSON.stringify(
      {
        smartAccountId,
        engagementId,
        escrowContractId: escrow.contractId,
        escrowStatus: escrow.status,
        releaseTxHash: releasePayload.txHash,
        releaseExplorerUrl: releasePayload.explorerUrl,
        fystackSettlementId: releasePayload.fystackSettlementId,
        custodyStatus: releasePayload.custodyStatus,
        bridgeReceiptTxHash: bridgeReceipt?.txHash ?? null,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error("Live Trustless Work rehearsal failed:", error);
  if (page) {
    await page.screenshot({ path: "live-rehearsal-failure.png", fullPage: true }).catch(() => null);
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (process.env.KEEP_LIVE_RECORD !== "1") {
    await cleanup();
  }
  if (db) {
    await db.end().catch(() => null);
  }
}
