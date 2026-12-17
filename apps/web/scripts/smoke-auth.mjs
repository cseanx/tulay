/**
 * Smoke-tests the passkey sign-up -> protected sender page -> sign-out ->
 * passkey sign-in flow with Chromium's virtual authenticator.
 *
 * Requires a running server at BASE_URL (default http://localhost:3000) and
 * DATABASE_URL in .env.local for cleanup.
 * Usage: npm run check:ui
 */
import { chromium } from "playwright-core";
import { Client } from "pg";

const baseUrl = process.env.BASE_URL || "http://localhost:3000";
const chromePath =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

const displayName = `Smoke Test ${Date.now()}`;
let smartAccountId = null;
let otherUserId = null;
let browser;
let page;
let dbClient = null;

try {
  browser = await chromium.launch({
    executablePath: chromePath,
    headless: process.env.HEADED ? false : true,
    args: ["--no-first-run", "--no-default-browser-check"],
  });
  const context = await browser.newContext();
  page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  if (process.env.DEBUG_UI) {
    page.on("console", (message) => console.log("[browser]", message.type(), message.text()));
    page.on("requestfailed", (request) =>
      console.log("[requestfailed]", request.method(), request.url(), request.failure()?.errorText),
    );
    page.on("response", (response) => {
      if (response.url().includes("/api/auth/") || response.status() >= 400) {
        console.log("[response]", response.status(), response.url());
      }
    });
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

  console.log(`Opening ${baseUrl}/sign-up`);
  await page.goto(`${baseUrl}/sign-up`, { waitUntil: "networkidle" });
  await page.getByPlaceholder("Juan Dela Cruz").fill(displayName);
  await page.getByRole("button", { name: /Create account with passkey/i }).click();

  await page.waitForURL("**/send", { timeout: 120_000 });
  await page.getByText("Passkey smart account connected").waitFor({ timeout: 15_000 });

  const me = await page.evaluate(async () => {
    const response = await fetch("/api/auth/me");
    return { status: response.status, body: await response.json() };
  });
  assert(me.status === 200 && me.body?.ok, "session established after sign-up");
  assert(
    me.body.user.displayName === displayName,
    "signed-in user matches registration",
  );
  smartAccountId = me.body.user.smartAccountId;
  assert(
    typeof smartAccountId === "string" && smartAccountId.startsWith("C"),
    "smart account contract address returned",
  );
  console.log(`  ok  sign-up + verified deployment (${smartAccountId})`);

  const unauthorizedBeforeLogout = await page.evaluate(async () => {
    const response = await fetch("/api/remittance/release?escrowId=missing");
    return response.status;
  });
  assert(unauthorizedBeforeLogout === 404, "authenticated user reaches release API");

  await page.getByRole("button", { name: /^Sign out$/ }).first().click();
  await page.waitForURL(`${baseUrl}/`, { timeout: 15_000 });

  const meAfterLogout = await page.evaluate(async () => {
    const response = await fetch("/api/auth/me");
    return response.status;
  });
  assert(meAfterLogout === 401, "session revoked after sign-out");
  console.log("  ok  sign-out revokes session");

  await page.goto(`${baseUrl}/sign-in`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Sign in with passkey/i }).click();
  await page.waitForURL("**/send", { timeout: 60_000 });
  await page.getByText("Passkey smart account connected").waitFor({ timeout: 15_000 });

  const meAfterLogin = await page.evaluate(async () => {
    const response = await fetch("/api/auth/me");
    return { status: response.status, body: await response.json() };
  });
  assert(
    meAfterLogin.status === 200 &&
      meAfterLogin.body?.user?.smartAccountId === smartAccountId,
    "passkey sign-in restores the same account",
  );
  console.log("  ok  passkey sign-in");

  if (process.env.DATABASE_URL) {
    dbClient = new Client({ connectionString: process.env.DATABASE_URL });
    await dbClient.connect();
    const stamp = Date.now();
    const ownEscrowId = `smoke-own-${stamp}`;
    const otherEscrowId = `smoke-other-${stamp}`;
    const [other] = (
      await dbClient.query(
        "insert into users (smart_account_id, display_name) values ($1, $2) returning id",
        [`C-SMOKE-OTHER-${stamp}`, "Other Smoke User"],
      )
    ).rows;
    otherUserId = other.id;
    const ownUserId = meAfterLogin.body.user.id;

    await dbClient.query(
      `insert into escrows (user_id, engagement_id, contract_id, title, sender, recipient, approver, total_usdc)
       values ($1, $2, $3, 'Smoke own escrow', $4, 'G-RECIPIENT', 'G-APPROVER', '5')`,
      [ownUserId, ownEscrowId, `C-SMOKE-OWN-${stamp}`, meAfterLogin.body.user.smartAccountId],
    );
    await dbClient.query(
      `insert into escrows (user_id, engagement_id, contract_id, title, sender, recipient, approver, total_usdc)
       values ($1, $2, $3, 'Smoke other escrow', $4, 'G-RECIPIENT', 'G-APPROVER', '5')`,
      [other.id, otherEscrowId, `C-SMOKE-OTHER-ESC-${stamp}`, `C-SMOKE-OTHER-${stamp}`],
    );
    await dbClient.query(
      `insert into released_tranches
         (escrow_id, milestone_index, contract_id, amount_usdc, released_at, tx_hash, custody_status,
          cashout_order_id, cashout_local_amount, cashout_local_currency, cashout_corridor, cashout_settled_at)
       values ($1, 0, $2, '5', now(), 'smoke-release-tx', 'MPC_VERIFIED',
          'smoke-order', '280.00', 'PHP', 'PH', now())`,
      [ownEscrowId, `C-SMOKE-OWN-${stamp}`],
    );
    await dbClient.query(
      `insert into released_tranches
         (escrow_id, milestone_index, contract_id, amount_usdc, released_at, tx_hash, custody_status)
       values ($1, 0, $2, '5', now(), 'smoke-release-other', 'MPC_VERIFIED')`,
      [otherEscrowId, `C-SMOKE-OTHER-ESC-${stamp}`],
    );

    const ownership = await page.evaluate(
      async ({ ownEscrowId, otherEscrowId }) => {
        const getOwn = await fetch(
          `/api/remittance/release?escrowId=${encodeURIComponent(ownEscrowId)}`,
        );
        const getOther = await fetch(
          `/api/remittance/release?escrowId=${encodeURIComponent(otherEscrowId)}`,
        );
        const settleOther = await fetch("/api/remittance/settle-qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrString: "00020101021226-smoke-test-qr-payload",
            amountLocal: 10,
            country: "PH",
            escrowId: otherEscrowId,
            milestoneIndex: 0,
            stepUpToken: "smoke-test-step-up-token-not-real",
          }),
        });
        const settleOwnSettled = await fetch("/api/remittance/settle-qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrString: "00020101021226-smoke-test-qr-payload",
            amountLocal: 10,
            country: "PH",
            escrowId: ownEscrowId,
            milestoneIndex: 0,
            stepUpToken: "smoke-test-step-up-token-not-real",
          }),
        });
        return {
          ownStatus: getOwn.status,
          ownBody: await getOwn.json(),
          otherStatus: getOther.status,
          settleOtherStatus: settleOther.status,
          settleOtherBody: await settleOther.json(),
          settleOwnStatus: settleOwnSettled.status,
          settleOwnBody: await settleOwnSettled.json(),
        };
      },
      { ownEscrowId, otherEscrowId },
    );

    assert(
      ownership.ownStatus === 200 && ownership.ownBody.tranches?.length === 1,
      "owner can list released tranches",
    );
    assert(
      ownership.otherStatus === 404,
      "another user's escrow is hidden",
    );
    assert(
      ownership.settleOtherStatus === 404,
      "another user's tranche cannot be cashed out",
    );
    assert(
      ownership.settleOwnStatus === 409 &&
        ownership.settleOwnBody.code === "TRANCH_ALREADY_CASHED_OUT",
      "owner reaches the tranche duplicate check without external calls",
    );
    console.log("  ok  ownership checks reject cross-user reads/cash-out");
  }

  const credentials = await cdp.send("WebAuthn.getCredentials", { authenticatorId });
  assert(credentials.credentials.length === 1, "one virtual passkey credential created");
  await cdp.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId });

  assert(pageErrors.length === 0, `no page errors (${pageErrors.join("; ")})`);
  console.log("Passkey UI smoke check passed.");
} catch (error) {
  console.error("Passkey UI smoke check failed:", error);
  if (page) {
    await page.screenshot({ path: "smoke-auth-failure.png", fullPage: true }).catch(() => null);
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (process.env.DATABASE_URL) {
    if (!dbClient) {
      dbClient = new Client({ connectionString: process.env.DATABASE_URL });
      await dbClient.connect().catch(() => null);
    }
    try {
      if (smartAccountId) {
        await dbClient.query("delete from users where smart_account_id = $1", [
          smartAccountId,
        ]);
      }
      if (otherUserId) {
        await dbClient.query("delete from users where id = $1", [otherUserId]);
      }
    } catch (cleanupError) {
      console.error("Could not clean up smoke-test users:", cleanupError);
    } finally {
      await dbClient.end().catch(() => null);
    }
  }
}
