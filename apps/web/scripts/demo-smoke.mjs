#!/usr/bin/env node
/**
 * Sandbox end-to-end smoke test for the Tuláy API lifecycle.
 *
 * Starts `next dev` with TULAY_DEMO=1 on a random port and a temporary state
 * file, then walks: create escrow -> release -> quote -> settle -> unified
 * receipt -> duplicate-settlement rejection -> durable store check.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(scriptDir, "..");
const nextBin = path.join(webDir, "node_modules", "next", "dist", "bin", "next");

const DEMO_SENDER = "CBSI53OUVDKG2VPIPQSD3RMBMZYD4P43QNE3DXAKPSOOJQOUYL3WW2Y5";
const DEMO_RECIPIENT = "GC5V4SCE6T77VRTTROYF7WRLPNSR35O5WRJ24TPIYWGZW4VOQTNUW26V";
const DEMO_QR =
  "351CENTURY6006MAKATI62560014com.paymaya.qr0522WDCgPhz9nBDmiwXCC47XLe0708222859336304E411";
const HOUSE_ESCROW_ID = "smoke-test-escrow";

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function log(message) {
  console.log(`  ok  ${message}`);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, child, timeoutMs = 120_000) {
  const startedAt = Date.now();
  let output = "";

  const onData = (chunk) => {
    output = `${output}${chunk}`.slice(-8000);
  };
  child.stdout?.on("data", onData);
  child.stderr?.on("data", onData);

  while (Date.now() - startedAt < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`next dev exited early (${child.exitCode}):\n${output}`);
    }

    try {
      const response = await fetch(`${baseUrl}/api/remittance/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(`next dev did not become ready in ${timeoutMs}ms:\n${output}`);
}

async function main() {
  if (!existsSync(nextBin)) {
    throw new Error(`Next.js binary not found at ${nextBin}. Run npm install in apps/web first.`);
  }

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const stateFile = path.join(
    os.tmpdir(),
    `tulay-demo-smoke-${process.pid}-${Date.now()}.json`,
  );

  const child = spawn(
    process.execPath,
    [nextBin, "dev", "--turbopack", "--port", String(port)],
    {
      cwd: webDir,
      env: {
        ...process.env,
        TULAY_DEMO: "1",
        NEXT_PUBLIC_TULAY_DEMO: "1",
        TULAY_STATE_FILE: stateFile,
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );

  async function api(pathname, init) {
    const response = await fetch(`${baseUrl}${pathname}`, init);
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, json, text };
  }

  function post(pathname, body) {
    return api(pathname, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  try {
    await waitForHealth(baseUrl, child);
    console.log(`Demo smoke test against ${baseUrl}`);

    const health = await api("/api/remittance/health");
    assert(health.status === 200 && health.json?.ok, "health endpoint responds");
    assert(health.json.demoMode === true, "health reports demo mode");
    log("health endpoint reports demo mode");

    const access = await api("/api/remittance/access");
    assert(
      access.status === 200 &&
        access.json?.required === false &&
        access.json?.authorized === true,
      "demo mode is not gated by the stage access code",
    );
    log("demo mode does not require a stage access code");

    const create = await post("/api/remittance/create-escrow", {
      engagementId: HOUSE_ESCROW_ID,
      title: "Smoke test milestone escrow",
      description: "End-to-end demo smoke test",
      senderContractId: DEMO_SENDER,
      recipientAddress: DEMO_RECIPIENT,
      corridor: "PH",
      milestones: [
        { description: "First tranche", amountUsdc: 150 },
        { description: "Second tranche", amountUsdc: 100 },
      ],
    });
    assert(create.status === 200 && create.json?.ok, `create-escrow succeeds (${create.status} ${create.text})`);
    const escrow = create.json.escrow;
    assert(escrow?.simulated === true, "demo escrow is labelled simulated");
    assert(
      String(escrow?.bridgeReceipt?.txHash ?? "").startsWith("sim_"),
      "demo bridge receipt uses a sim_ reference",
    );
    assert(escrow?.bridgeReceipt?.explorerUrl === null, "demo receipt has no explorer link");
    log("create-escrow returns a simulated escrow and receipt");

    const releaseBody = {
      contractId: escrow.contractId,
      escrowId: escrow.engagementId,
      milestoneIndex: 0,
      amountUsdc: 150,
      releaseSigner: escrow.approver,
    };
    const release = await post("/api/remittance/release", releaseBody);
    assert(release.status === 200 && release.json?.ok, `release succeeds (${release.status} ${release.text})`);
    assert(release.json.simulated === true, "demo release is labelled simulated");
    assert(release.json.tranche?.milestoneIndex === 0, "tranche is recorded");
    log("release records the first tranche");

    const releaseRetry = await post("/api/remittance/release", releaseBody);
    assert(
      releaseRetry.status === 200 &&
        releaseRetry.json?.ok === true &&
        releaseRetry.json?.alreadyReleased === true,
      "release retry is idempotent",
    );
    log("repeat release is idempotent");

    const tranches = await api(
      `/api/remittance/release?escrowId=${encodeURIComponent(escrow.engagementId)}`,
    );
    assert(
      tranches.status === 200 &&
        tranches.json?.tranches?.length === 1 &&
        tranches.json.tranches[0].milestoneIndex === 0,
      "tranche list returns the released milestone once",
    );
    log("tranche list returns one released milestone");

    const quote = await post("/api/remittance/quote", {
      qrString: DEMO_QR,
      amountLocal: 1000,
      country: "PH",
    });
    assert(quote.status === 200 && quote.json?.ok, `quote succeeds (${quote.status} ${quote.text})`);
    assert(quote.json.quote?.simulated === true, "demo quote is labelled simulated");
    assert(quote.json.quote?.fiatCurrency === "PHP", "quote currency is PHP");
    log("quote returns a simulated PHP quote");

    const quoteVn = await post("/api/remittance/quote", {
      qrString: "TULAY-SANDBOX-VN-VIETQR-DEMO-PAYLOAD-000000",
      amountLocal: 250000,
      country: "VN",
    });
    assert(
      quoteVn.status === 200 &&
        quoteVn.json?.quote?.fiatCurrency === "VND" &&
        quoteVn.json?.quote?.simulated === true,
      "VietQR corridor returns a simulated VND quote",
    );
    log("multi-corridor quote returns VND for VietQR");

    const settle = await post("/api/remittance/settle-qr", {
      qrString: DEMO_QR,
      amountLocal: 1000,
      country: "PH",
      escrowId: escrow.engagementId,
      milestoneIndex: 0,
      waitForCompletion: true,
    });
    assert(settle.status === 200 && settle.json?.ok, `settle-qr succeeds (${settle.status} ${settle.text})`);
    assert(settle.json.simulated === true, "demo payout is labelled simulated");
    assert(settle.json.payout?.completed === true, "demo payout is completed");
    const receipt = settle.json.receipt;
    assert(receipt && receipt.simulated === true, "unified receipt is simulated");
    assert(receipt.onChain?.simulated === true, "unified receipt includes the demo on-chain receipt");
    assert(Boolean(receipt.fystackSettlementId), "unified receipt links the Fystack settlement ID");
    assert(receipt.gaian?.orderId === settle.json.payout.orderId, "unified receipt links the Gaian order");
    log("settle-qr returns payout and unified proof");

    const secondSettle = await post("/api/remittance/settle-qr", {
      qrString: DEMO_QR,
      amountLocal: 1000,
      country: "PH",
      escrowId: escrow.engagementId,
      milestoneIndex: 0,
    });
    assert(
      secondSettle.status === 409 &&
        secondSettle.json?.code === "TRANCH_ALREADY_CASHED_OUT",
      `second settlement is rejected with 409 (${secondSettle.status} ${secondSettle.text})`,
    );
    log("second cash-out of the same tranche returns 409");

    const after = await api(
      `/api/remittance/release?escrowId=${encodeURIComponent(escrow.engagementId)}`,
    );
    assert(
      after.json?.tranches?.[0]?.cashout?.simulated === true &&
        after.json?.tranches?.[0]?.cashoutPending == null,
      "tranche is marked cashed out and has no pending marker",
    );
    log("tranche is persisted as cashed out");

    assert(existsSync(stateFile), "durable state file was written");
    const persisted = JSON.parse(readFileSync(stateFile, "utf8"));
    assert(
      persisted.releases?.some(
        (tranche) =>
          tranche.escrowId === escrow.engagementId &&
          tranche.milestoneIndex === 0 &&
          tranche.cashout?.orderId === settle.json.payout.orderId,
      ),
      "durable state file contains the settled tranche",
    );
    log("durable state file contains the settled tranche");

    console.log("Demo smoke test passed.");
  } finally {
    child.kill();
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (child.exitCode === null) child.kill("SIGKILL");
    try {
      rmSync(stateFile, { force: true });
    } catch {
      // Best-effort cleanup.
    }
  }
}

main().catch((error) => {
  console.error(`Demo smoke test failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
