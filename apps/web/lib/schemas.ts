import { z } from "zod";

const stellarAddress = z
  .string()
  .regex(/^[CG][A-Z2-7]{55}$/, "Expected a 56-character Stellar C... or G... address");

export const milestoneSchema = z.object({
  description: z.string().min(2).max(100),
  amountUsdc: z.number().positive().max(10_000),
});

export const createEscrowSchema = z.object({
  engagementId: z.string().min(3).max(80),
  title: z.string().min(3).max(120),
  description: z.string().max(500).optional(),
  senderContractId: stellarAddress,
  recipientAddress: stellarAddress,
  milestones: z.array(milestoneSchema).min(1).max(5),
});

export const quoteSchema = z.object({
  qrString: z.string().min(8).max(2048),
  amountPhp: z.number().positive().max(1_000_000),
});

export const settleQrSchema = quoteSchema.extend({
  waitForCompletion: z.boolean().optional(),
});

export const walletSchema = z.object({
  signedTx: z.string().min(20).max(100_000),
});

export const releaseSchema = z.object({
  contractId: stellarAddress,
  milestoneIndex: z.number().int().min(0).max(49),
  releaseSigner: stellarAddress,
});

export const probeFystackSchema = z.object({
  walletId: z.string().min(1).max(200).optional(),
});
