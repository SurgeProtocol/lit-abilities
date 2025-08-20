import { z } from "zod";

/**
 * Tool parameters schema - defines the input parameters for the ERC-7540 admin actions tool
 */
export const abilityParamsSchema = z.object({
  controller: z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid controller address"),
  amount: z
    .string()
    .regex(/^\d*\.?\d+$/, "Invalid amount format")
    .refine((val) => parseFloat(val) > 0, "Amount must be greater than 0"),
  action: z
    .string()
    .regex(
      /^(fulfillDeposit|fulfillRedeem|takeAssets|returnAssets|updateInvestedTotal|getValues)$/,
      "Must be one of: fulfillDeposit, fulfillRedeem, takeAssets, returnAssets, updateInvestedTotal, getValues"
    ),
  vault: z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid vault address"),
  rpcUrl: z
    .string()
    .url("Invalid RPC URL format")
    .optional()
    .default("https://yellowstone-rpc.litprotocol.com/"),
  chainId: z
    .number()
    .int()
    .positive("Chain ID must be a positive integer")
    .optional()
    .default(8453), // Default to Base mainnet
});

/**
 * Precheck success result schema
 */
export const precheckSuccessSchema = z.object({
  controllerValid: z.boolean(),
  amountValid: z.boolean(),
  vaultValid: z.boolean(),
  actionValid: z.boolean(),
  estimatedGas: z.number().optional(),
});

/**
 * Precheck failure result schema
 */
export const precheckFailSchema = z.object({
  error: z.string(),
});

/**
 * Execute success result schema
 */
export const executeSuccessSchema = z.object({
  txHash: z.string().optional(),
  controller: z.string(),
  amount: z.string(),
  action: z.string(),
  vault: z.string(),
  timestamp: z.number(),
  data: z.any().optional(), // For getValues action or other response data
});

/**
 * Execute failure result schema
 */
export const executeFailSchema = z.object({
  error: z.string(),
});

// Type exports 
export type ToolParams = z.infer<typeof abilityParamsSchema>;
export type PrecheckSuccess = z.infer<typeof precheckSuccessSchema>;
export type PrecheckFail = z.infer<typeof precheckFailSchema>;
export type ExecuteSuccess = z.infer<typeof executeSuccessSchema>;
export type ExecuteFail = z.infer<typeof executeFailSchema>;