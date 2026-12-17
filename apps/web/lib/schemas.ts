import { z } from "zod";

import { CORRIDOR_CODES } from "./format";

const stellarAddress = z
  .string()
  .regex(/^[CG][A-Z2-7]{55}$/, "Expected a 56-character Stellar C... or G... address");

export const corridorCodeSchema = z.enum(CORRIDOR_CODES);

export const milestoneSchema = z.object({
  description: z.string().min(2).max(100),
  amountUsdc: z.number().positive().max(10_000),
});

export const createEscrowSchema = z.object({
  engagementId: z.string().min(3).max(80),
  title: z.string().min(3).max(120),
  description: z.string().max(500).optional(),
  recipientAddress: stellarAddress,
  corridor: corridorCodeSchema.default("PH"),
  milestones: z.array(milestoneSchema).min(1).max(5),
});

const quoteFields = {
  qrString: z.string().min(8).max(2048),
  /** Local fiat amount for the selected corridor. */
  amountLocal: z.number().positive().max(1_000_000_000).optional(),
  /** Legacy field name retained for existing clients; treated as amountLocal. */
  amountPhp: z.number().positive().max(1_000_000_000).optional(),
  country: corridorCodeSchema.default("PH"),
};

function hasAmount(value: { amountLocal?: number; amountPhp?: number }): boolean {
  return value.amountLocal !== undefined || value.amountPhp !== undefined;
}

export const quoteSchema = z
  .object(quoteFields)
  .refine(hasAmount, {
    message: "amountLocal is required",
    path: ["amountLocal"],
  });

export const settleQrSchema = z
  .object({
    ...quoteFields,
    waitForCompletion: z.boolean().optional(),
    escrowId: z.string().min(3).max(200).optional(),
    milestoneIndex: z.number().int().min(0).max(49).optional(),
  })
  .refine(hasAmount, {
    message: "amountLocal is required",
    path: ["amountLocal"],
  });

const releaseSelectionFields = {
  contractId: stellarAddress,
  escrowId: z.string().min(3).max(200).optional(),
  milestoneIndex: z.number().int().min(0).max(49),
};

export const releaseStepUpStartSchema = z.object(releaseSelectionFields);

const stepUpTokenSchema = z.string().min(20).max(500);

export const releaseSchema = z.object({
  ...releaseSelectionFields,
  amountUsdc: z.number().positive().max(10_000).optional(),
  releaseSigner: stellarAddress.optional(),
  stepUpToken: stepUpTokenSchema,
});

export const settleQrRequestSchema = settleQrSchema.extend({
  stepUpToken: stepUpTokenSchema,
});

export const probeFystackSchema = z.object({
  walletId: z.string().min(1).max(200).optional(),
});
