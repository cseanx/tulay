import "server-only";

import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import {
  TrustlessWorkClient,
  type DeployMultiReleaseEscrowPayload,
  type MultiReleaseMilestonePayload,
} from "@trustless-work/escrow-js";

import { env } from "./env";
import { AppError } from "./errors";
import { corridorConfig, type CorridorCode } from "./format";
import type { EscrowView, MilestoneInput } from "./types";

export function isTrustlessWorkConfigured(): boolean {
  return Boolean(env.trustlessWork.apiKey && env.stellar.platformAddress);
}

type CreateEscrowInput = {
  engagementId: string;
  title: string;
  description?: string;
  senderContractId: string;
  recipientAddress: string;
  corridor?: CorridorCode;
  milestones: MilestoneInput[];
};

function client(): TrustlessWorkClient {
  if (!isTrustlessWorkConfigured()) {
    throw new AppError("Trustless Work is not configured.", {
      code: "TRUSTLESS_WORK_NOT_CONFIGURED",
      status: 503,
      hint: "Set TRUSTLESS_WORK_API_KEY and STELLAR_PLATFORM_ADDRESS/SECRET, or keep TULAY_DEMO=1.",
    });
  }

  const tw = new TrustlessWorkClient({
    baseURL: env.trustlessWork.apiUrl,
    apiKey: env.trustlessWork.apiKey,
  });
  tw.setTimeoutMs(60_000);
  return tw;
}

async function signAndSubmit(
  tw: TrustlessWorkClient,
  unsignedXdr: string,
): Promise<string> {
  if (!env.stellar.platformSecret) {
    throw new AppError(
      "STELLAR_PLATFORM_SECRET is required to submit the Trustless Work transaction.",
      {
        code: "PLATFORM_SIGNER_MISSING",
        status: 503,
        hint: "Use a funded testnet keypair as the platform/relayer signer, or return the XDR to a client wallet.",
      },
    );
  }

  const transaction = TransactionBuilder.fromXDR(
    unsignedXdr,
    env.stellar.networkPassphrase,
  );

  if (!("sign" in transaction)) {
    throw new AppError("Unsupported Trustless Work transaction envelope.", {
      code: "UNSUPPORTED_XDR",
      status: 502,
    });
  }

  transaction.sign(Keypair.fromSecret(env.stellar.platformSecret));
  const response = await tw.rest.sendTransaction(transaction.toXDR());
  return response.txHash;
}

export async function createEscrow(
  input: CreateEscrowInput,
): Promise<EscrowView> {
  if (input.milestones.length === 0) {
    throw new AppError("At least one milestone is required.", {
      code: "NO_MILESTONES",
      status: 400,
    });
  }

  const totalUsdc = input.milestones.reduce(
    (sum, milestone) => sum + milestone.amountUsdc,
    0,
  );

  const milestones: MultiReleaseMilestonePayload[] = input.milestones.map(
    (milestone, index) => ({
      description: milestone.description,
      amount: milestone.amountUsdc,
      receiver: input.recipientAddress,
      approvalsTarget: 1,
      status: "pending",
      evidence: `tulay://milestone/${index + 1}`,
    }),
  );

  const payload: DeployMultiReleaseEscrowPayload = {
    signer: env.stellar.platformAddress,
    engagementId: input.engagementId,
    title: input.title,
    description:
      input.description ??
      `Passkey-authorized USDC milestone settlement with ${corridorConfig(input.corridor ?? "PH").rail} cash-out.`,
    platformFee: env.trustlessWork.platformFee,
    roles: {
      // Trustless Work V2 validates approvers/releaseSigners as G... accounts.
      // The sender's C... smart account cannot fill these roles in V2 beta.
      // The platform G... executes the release; the passkey gates the action.
      approvers: [env.stellar.platformAddress],
      serviceProviders: [input.recipientAddress],
      platform: env.stellar.platformAddress,
      releaseSigners: [env.stellar.platformAddress],
      disputeResolvers: [env.trustlessWork.disputeResolverAddress],
      admin: env.trustlessWork.adminAddress,
      observers: [],
    },
    milestones,
    trustline: {
      contractId: env.stellar.usdcSac,
      symbol: "USDC",
    },
  };

  const tw = client();

  try {
    const deployment = await tw.rest.deployEscrow(payload, "multi-release");

    if (!deployment.contractId) {
      throw new AppError(
        "Trustless Work did not return a predicted escrow contract ID.",
        {
          code: "TRUSTLESS_WORK_NO_CONTRACT_ID",
          status: 502,
          hint: "Check the V2 beta API response shape. The V1 API uses unsignedTransaction, not unsignedXdr.",
        },
      );
    }

    let deployTxHash: string | undefined;
    let fundTxHash: string | undefined;
    let status: EscrowView["status"] = "awaiting_signature";

    if (env.stellar.platformSecret && deployment.unsignedXdr) {
      deployTxHash = await signAndSubmit(tw, deployment.unsignedXdr);

      const funding = await tw.rest.fundEscrow(
        {
          contractId: deployment.contractId,
          signer: env.stellar.platformAddress,
          amount: totalUsdc,
        },
        "multi-release",
      );

      if (funding.unsignedXdr) {
        fundTxHash = await signAndSubmit(tw, funding.unsignedXdr);
        status = "funded";
      }
    }

    return {
      engagementId: input.engagementId,
      contractId: deployment.contractId,
      title: input.title,
      description: payload.description,
      sender: input.senderContractId,
      recipient: input.recipientAddress,
      approver: env.stellar.platformAddress,
      totalUsdc,
      milestones: input.milestones.map((milestone, index) => ({
        index,
        description: milestone.description,
        amountUsdc: milestone.amountUsdc,
        status: "pending",
        receiver: input.recipientAddress,
      })),
      status,
      createdAt: new Date().toISOString(),
      simulated: false,
      corridor: input.corridor ?? "PH",
      unsignedXdr: status === "awaiting_signature" ? deployment.unsignedXdr : undefined,
      deployTxHash,
      fundTxHash,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;

    throw new AppError(
      error instanceof Error
        ? `Trustless Work escrow failed: ${error.message}`
        : "Trustless Work escrow failed.",
      {
        code: "TRUSTLESS_WORK_ESCROW_FAILED",
        status: 502,
        hint: "Use a V2 beta API key against beta.api.trustlesswork.com. If the API rejects a C... role, fall back to a G... approver and keep the passkey as the custody/auth layer.",
        cause: error,
      },
    );
  }
}

export async function getEscrow(contractId: string) {
  if (!isTrustlessWorkConfigured()) {
    throw new AppError("Trustless Work is not configured.", {
      code: "TRUSTLESS_WORK_NOT_CONFIGURED",
      status: 503,
    });
  }

  return client().rest.getEscrow(contractId);
}

export async function buildReleaseTransaction(input: {
  contractId: string;
  releaseSigner: string;
  milestoneIndexes: number[];
}) {
  if (!isTrustlessWorkConfigured()) {
    throw new AppError("Trustless Work is not configured.", {
      code: "TRUSTLESS_WORK_NOT_CONFIGURED",
      status: 503,
    });
  }

  const response = await client().rest.releaseMilestones({
    contractId: input.contractId,
    releaseSigner: input.releaseSigner,
    milestoneIndexes: input.milestoneIndexes,
  });

  return response;
}

/**
 * Builds the Trustless Work release and, when the platform signer is present,
 * submits it in the same request. The passkey gates the call from the sender
 * console; the platform G... remains the V2-compatible release signer.
 */
export async function releaseMilestone(input: {
  contractId: string;
  releaseSigner: string;
  milestoneIndexes: number[];
}): Promise<{ txHash?: string; unsignedXdr?: string }> {
  const tw = client();
  const response = await tw.rest.releaseMilestones({
    contractId: input.contractId,
    releaseSigner: input.releaseSigner,
    milestoneIndexes: input.milestoneIndexes,
  });

  if (env.stellar.platformSecret && response.unsignedXdr) {
    const txHash = await signAndSubmit(tw, response.unsignedXdr);
    return { txHash };
  }

  return { unsignedXdr: response.unsignedXdr };
}

export async function submitSignedXdr(signedXdr: string) {
  if (!isTrustlessWorkConfigured()) {
    throw new AppError("Trustless Work is not configured.", {
      code: "TRUSTLESS_WORK_NOT_CONFIGURED",
      status: 503,
    });
  }

  return client().rest.sendTransaction(signedXdr);
}
