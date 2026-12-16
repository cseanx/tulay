/**
 * Exercises the Neon Postgres-backed settlement store end to end.
 * Usage: npm run check:db
 */
import { eq } from "drizzle-orm";

import { closeDb, getDb } from "../lib/db";
import { escrowReceipts, releasedTranches } from "../lib/db/schema";
import {
  clearTrancheCashoutPending,
  getEscrowReceipt,
  getReleasedTranche,
  listReleasedTranches,
  markTrancheCashedOut,
  recordReleasedTranche,
  rememberEscrowReceipt,
  reserveTrancheCashout,
} from "../lib/settlement-store";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

const escrowId = `db-check-${Date.now()}`;

async function cleanup() {
  const db = getDb();
  await db.delete(releasedTranches).where(eq(releasedTranches.escrowId, escrowId));
  await db.delete(escrowReceipts).where(eq(escrowReceipts.escrowId, escrowId));
}

async function main() {
  try {
    console.log(`Testing Neon Postgres settlement store with ${escrowId}`);

    await rememberEscrowReceipt(escrowId, {
      txHash: "db-check-receipt-tx",
      explorerUrl: "https://stellar.expert/explorer/testnet/tx/db-check-receipt-tx",
      recordedAt: new Date().toISOString(),
    });
    const receipt = await getEscrowReceipt(escrowId);
    assert(receipt?.txHash === "db-check-receipt-tx", "receipt round-trips");
    console.log("  ok  receipt insert/read");

    const tranche = await recordReleasedTranche({
      escrowId,
      contractId: "C-DB-CHECK-CONTRACT",
      milestoneIndex: 0,
      amountUsdc: 5,
      releasedAt: new Date().toISOString(),
      txHash: "db-check-release-tx",
      explorerUrl: null,
      fystackSettlementId: "fst_db_check",
      custodyStatus: "MPC_VERIFIED",
      treasuryUsdc: 9.97,
    });
    assert(tranche.milestoneIndex === 0 && tranche.amountUsdc === 5, "tranche insert");
    console.log("  ok  tranche insert");

    const fetched = await getReleasedTranche(escrowId, 0);
    assert(fetched?.fystackSettlementId === "fst_db_check", "tranche read");
    const listed = await listReleasedTranches(escrowId);
    assert(listed.length === 1 && listed[0].escrowId === escrowId, "tranche list");
    console.log("  ok  tranche read/list");

    const firstReserve = await reserveTrancheCashout(escrowId, 0);
    assert(firstReserve.ok, "first cash-out reservation succeeds");
    const pendingReserve = await reserveTrancheCashout(escrowId, 0);
    assert(
      !pendingReserve.ok && pendingReserve.reason === "pending",
      "second reserve is rejected while pending",
    );
    console.log("  ok  cash-out reservation blocks duplicate");

    await clearTrancheCashoutPending(escrowId, 0);
    const [raceA, raceB] = await Promise.all([
      reserveTrancheCashout(escrowId, 0),
      reserveTrancheCashout(escrowId, 0),
    ]);
    assert(
      [raceA, raceB].filter((result) => result.ok).length === 1,
      "only one concurrent reservation wins",
    );
    console.log("  ok  concurrent reservations: exactly one wins");

    await clearTrancheCashoutPending(escrowId, 0);
    const settled = await markTrancheCashedOut(escrowId, 0, {
      orderId: "ord_db_check",
      txHash: "db-check-cashout-tx",
      localAmount: "317.92",
      localCurrency: "PHP",
      corridor: "PH",
      settledAt: new Date().toISOString(),
    });
    assert(settled?.cashout?.orderId === "ord_db_check", "tranche marked cashed out");
    const afterSettle = await getReleasedTranche(escrowId, 0);
    assert(afterSettle?.cashout?.orderId === "ord_db_check", "cash-out persists");
    assert(afterSettle?.cashoutPending === null, "pending marker cleared");
    const duplicate = await reserveTrancheCashout(escrowId, 0);
    assert(
      !duplicate.ok && duplicate.reason === "already_cashed_out",
      "settled tranche cannot be re-reserved",
    );
    console.log("  ok  settle + duplicate rejection persisted");

    await cleanup();
    console.log("Neon Postgres settlement store check passed.");
  } catch (error) {
    console.error("Neon Postgres settlement store check failed:", error);
    try {
      await cleanup();
    } catch {
      // best-effort cleanup
    }
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

void main();
