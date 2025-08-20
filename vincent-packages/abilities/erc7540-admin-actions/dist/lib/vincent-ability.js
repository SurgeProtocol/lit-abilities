import { createVincentAbility, createVincentAbilityPolicy, supportedPoliciesForAbility, } from "@lit-protocol/vincent-ability-sdk";
import { bundledVincentPolicy } from "../../../../policies/send-counter-limit/dist/index.js";
import { executeFailSchema, executeSuccessSchema, precheckFailSchema, precheckSuccessSchema, abilityParamsSchema, } from "./schemas";
import { laUtils } from "@lit-protocol/vincent-scaffold-sdk";
import { ERC7540_VAULT_ABI, ERC20_ABI, isValidAddress, isValidAmount, isValidAction, parseTokenAmount, getActionCallData, } from "./helpers";
import { commitAllowedPolicies } from "./helpers/commit-allowed-policies";
const SendLimitPolicy = createVincentAbilityPolicy({
    abilityParamsSchema,
    bundledVincentPolicy,
    abilityParameterMappings: {
        controller: "to",
        amount: "amount",
    },
});
export const vincentAbility = createVincentAbility({
    packageName: "@maxosllc/vincent-ability-erc7540-admin-actions",
    abilityDescription: "An ERC-7540 admin actions ability that provides functionality for vault administrative operations",
    abilityParamsSchema,
    supportedPolicies: supportedPoliciesForAbility([SendLimitPolicy]),
    precheckSuccessSchema,
    precheckFailSchema,
    executeSuccessSchema,
    executeFailSchema,
    precheck: async ({ abilityParams }, { succeed, fail }) => {
        console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] 🔍 Starting validation");
        console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] 📋 params:", {
            abilityParams,
        });
        const { controller, amount, action, vault, rpcUrl, chainId } = abilityParams;
        // Validate controller address
        if (!isValidAddress(controller)) {
            return fail({
                error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Invalid controller address format",
            });
        }
        // Validate vault address
        if (!isValidAddress(vault)) {
            return fail({
                error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Invalid vault address format",
            });
        }
        // Validate action
        if (!isValidAction(action)) {
            return fail({
                error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Invalid action. Must be one of: fulfillDeposit, fulfillRedeem, takeAssets, returnAssets, updateInvestedTotal, getValues",
            });
        }
        // Validate amount (not required for getValues action)
        if (action !== "getValues" && !isValidAmount(amount)) {
            return fail({
                error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Invalid amount format or amount must be greater than 0",
            });
        }
        // Validate RPC URL if provided
        if (rpcUrl && typeof rpcUrl === "string") {
            try {
                new URL(rpcUrl);
            }
            catch {
                return fail({
                    error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Invalid RPC URL format",
                });
            }
        }
        // Validate chain ID if provided
        if (chainId && (typeof chainId !== "number" || chainId <= 0)) {
            return fail({
                error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Invalid chain ID - must be a positive integer",
            });
        }
        // Additional validation: check if amount is reasonable (prevent very large transfers)
        if (action !== "getValues") {
            const amountFloat = parseFloat(amount);
            if (amountFloat > 1000000) {
                return fail({
                    error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ❌ Amount too large (maximum 1,000,000 tokens per transaction)",
                });
            }
        }
        // Precheck succeeded
        const successResult = {
            controllerValid: true,
            amountValid: action === "getValues" || isValidAmount(amount),
            vaultValid: true,
            actionValid: true,
        };
        console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/precheck] ✅ Success result:", successResult);
        const successResponse = succeed(successResult);
        console.log("[ERC7540AdminActionsTool/precheck] ✅ Success response:", JSON.stringify(successResponse, null, 2));
        return successResponse;
    },
    execute: async ({ abilityParams }, { succeed, fail, delegation, policiesContext }) => {
        try {
            const { controller, amount, action, vault, rpcUrl, chainId } = abilityParams;
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🚀 Executing ERC-7540 Admin Actions Tool", {
                controller,
                amount,
                action,
                vault,
                rpcUrl,
                chainId,
            });
            // Get provider - configurable by user via rpcUrl and chainId parameters
            const finalRpcUrl = rpcUrl;
            const finalChainId = chainId;
            const provider = new ethers.providers.JsonRpcProvider(finalRpcUrl, finalChainId);
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🔗 Using RPC URL:", finalRpcUrl);
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ⛓️ Using Chain ID:", finalChainId);
            // Get PKP public key from delegation context
            const pkpPublicKey = delegation.delegatorPkpInfo.publicKey;
            if (!pkpPublicKey) {
                return fail({
                    error: "[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ PKP public key not available from delegation context",
                });
            }
            // Get the PKP address to use as callerAddress
            const callerAddress = laUtils.helpers.toEthAddress(pkpPublicKey);
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🔑 PKP wallet address:", callerAddress);
            // Handle read-only action (getValues)
            if (action === "getValues") {
                console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 📖 Executing read-only action: getValues");
                try {
                    const vaultContract = new ethers.Contract(vault, ERC7540_VAULT_ABI, provider);
                    const [vaultDecimals, assetAddress, pendingDeposits, pendingRedeems] = await Promise.all([
                        vaultContract.decimals(),
                        vaultContract.asset(),
                        vaultContract.totalPendingDepositAssets(),
                        vaultContract.totalPendingRedeemShares()
                    ]);
                    const assetContract = new ethers.Contract(assetAddress, ERC20_ABI, provider);
                    const [assetDecimals, vaultAssetBalance] = await Promise.all([
                        assetContract.decimals(),
                        assetContract.balanceOf(vault),
                    ]);
                    const pendingRedeemAssets = await vaultContract.convertToAssets(pendingRedeems);
                    const vaultData = {
                        pendingDeposits: ethers.utils.formatUnits(pendingDeposits, assetDecimals),
                        pendingRedeems: ethers.utils.formatUnits(pendingRedeems, vaultDecimals),
                        vaultAssetBalance: ethers.utils.formatUnits(vaultAssetBalance, assetDecimals),
                        pendingRedeemAssets: ethers.utils.formatUnits(pendingRedeemAssets, assetDecimals)
                    };
                    console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ✅ Vault data retrieved:", vaultData);
                    return succeed({
                        controller,
                        amount: "0",
                        action,
                        vault,
                        timestamp: Date.now(),
                        data: vaultData,
                    });
                }
                catch (readError) {
                    console.error("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ Failed to read vault data:", readError);
                    return fail({
                        error: `[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ Failed to read vault data: ${readError instanceof Error ? readError.message : "Unknown error"}`,
                    });
                }
            }
            // For write operations, get asset decimals and parse amount
            const vaultContract = new ethers.Contract(vault, ERC7540_VAULT_ABI, provider);
            const asset = await vaultContract.asset();
            const assetContract = new ethers.Contract(asset, ERC20_ABI, provider);
            const decimals = await assetContract.decimals();
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🔢 Using asset decimals:", decimals);
            // Parse amount to token units using decimals
            const tokenAmountInWei = parseTokenAmount(amount, decimals);
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 💰 Action amount:", ethers.utils.formatUnits(tokenAmountInWei, decimals));
            // Check native balance for gas fees
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🔍 Checking native balance for gas...");
            try {
                const nativeBalance = await provider.getBalance(callerAddress);
                console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 💰 Native balance (wei):", nativeBalance.toString());
                console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 💰 Native balance (ETH):", ethers.utils.formatEther(nativeBalance));
                // Estimate gas needed for vault operation (approximate)
                const estimatedGasLimit = 150000; // Conservative estimate for vault operations
                const gasPrice = await provider.getGasPrice();
                const estimatedGasCost = gasPrice.mul(estimatedGasLimit);
                console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ⛽ Estimated gas cost (wei):", estimatedGasCost.toString());
                console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ⛽ Estimated gas cost (ETH):", ethers.utils.formatEther(estimatedGasCost));
                if (nativeBalance.lt(estimatedGasCost)) {
                    return fail({
                        error: `[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ Insufficient native balance for gas. Need ${ethers.utils.formatEther(estimatedGasCost)} ETH, but only have ${ethers.utils.formatEther(nativeBalance)} ETH`,
                    });
                }
            }
            catch (balanceError) {
                console.error("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ Failed to check native balance:", balanceError);
                return fail({
                    error: `[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ Failed to check native balance: ${balanceError instanceof Error
                        ? balanceError.message
                        : "Unknown error"}`,
                });
            }
            // Get function call data for the action
            const { functionName, args } = getActionCallData(action, controller, tokenAmountInWei);
            // Prepare contract call data for ERC-7540 vault operation
            const contractCallData = {
                provider,
                pkpPublicKey,
                callerAddress,
                contractAddress: vault,
                abi: ERC7540_VAULT_ABI,
                functionName,
                args,
                chainId: finalChainId,
            };
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 📋 Contract call parameters:", {
                contractAddress: vault,
                functionName,
                args,
                callerAddress,
                chainId: finalChainId,
            });
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🔧 Full contractCallData:", JSON.stringify(contractCallData, null, 2));
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] 🚀 Attempting contract call...");
            // Execute the ERC-7540 vault operation using laUtils
            const txHash = await laUtils.transaction.handler.contractCall(contractCallData);
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ✅ Contract call completed, txHash:", txHash);
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ✅ ERC-7540 admin action successful", {
                txHash,
                controller,
                amount,
                action,
                vault,
            });
            const policyCommitResults = await commitAllowedPolicies(policiesContext, "[@agentic-ai/vincent-tool-erc7540-admin-actions/execute]");
            console.log("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ✅ Policy commit results:", policyCommitResults);
            return succeed({
                txHash,
                controller,
                amount,
                action,
                vault,
                timestamp: Date.now(),
            });
        }
        catch (error) {
            console.error("[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ ERC-7540 admin action failed", error);
            // Provide more specific error messages for common vault failures
            let errorMessage = "[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ Unknown error occurred";
            if (error instanceof Error) {
                errorMessage = `[@agentic-ai/vincent-tool-erc7540-admin-actions/execute] ❌ ${error.message}`;
            }
            return fail({
                error: errorMessage,
            });
        }
    },
});
