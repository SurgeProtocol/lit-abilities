/**
 * ERC-7540 helper functions and ABI definitions
 */
/**
 * ERC-7540 Vault ABI for administrative actions
 */
export const ERC7540_VAULT_ABI = [
    {
        name: "fulfillDeposit",
        type: "function",
        inputs: [
            { name: "controller", type: "address", internalType: "address" },
            { name: "assets", type: "uint256", internalType: "uint256" }
        ],
        outputs: [
            { name: "shares", type: "uint256", internalType: "uint256" }
        ],
        stateMutability: "nonpayable"
    },
    {
        name: "fulfillRedeem",
        type: "function",
        inputs: [
            { name: "controller", type: "address", internalType: "address" },
            { name: "shares", type: "uint256", internalType: "uint256" }
        ],
        outputs: [
            { name: "assets", type: "uint256", internalType: "uint256" }
        ],
        stateMutability: "nonpayable"
    },
    {
        name: "takeAssets",
        type: "function",
        inputs: [
            { name: "_assets", type: "uint256", internalType: "uint256" }
        ],
        outputs: [],
        stateMutability: "nonpayable"
    },
    {
        name: "returnAssets",
        type: "function",
        inputs: [
            { name: "_assets", type: "uint256", internalType: "uint256" }
        ],
        outputs: [],
        stateMutability: "nonpayable"
    },
    {
        name: "updateInvestedTotal",
        type: "function",
        inputs: [
            { name: "_investedTotal", type: "uint256", internalType: "uint256" }
        ],
        outputs: [],
        stateMutability: "nonpayable"
    },
    {
        name: "asset",
        type: "function",
        inputs: [],
        outputs: [
            { name: "", type: "address", internalType: "contract ERC20" }
        ],
        stateMutability: "view"
    },
    {
        name: "totalAssets",
        type: "function",
        inputs: [],
        outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
        stateMutability: "view"
    },
    {
        name: "totalSupply",
        type: "function",
        inputs: [],
        outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
        stateMutability: "view"
    },
    {
        name: "balanceOf",
        type: "function",
        inputs: [{ name: "", type: "address", internalType: "address" }],
        outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
        stateMutability: "view"
    },
    {
        name: "decimals",
        type: "function",
        inputs: [],
        outputs: [{ name: "", type: "uint8", internalType: "uint8" }],
        stateMutability: "view"
    },
    {
        name: "totalPendingDepositAssets",
        type: "function",
        inputs: [],
        outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
        stateMutability: "view"
    },
    {
        name: "totalPendingRedeemShares",
        type: "function",
        inputs: [],
        outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
        stateMutability: "view"
    },
    {
        name: "convertToAssets",
        type: "function",
        inputs: [
            { name: "shares", type: "uint256", internalType: "uint256" }
        ],
        outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
        stateMutability: "view"
    }
];
/**
 * ERC-20 ABI for asset token operations
 */
export const ERC20_ABI = [
    {
        constant: true,
        inputs: [
            {
                name: "_owner",
                type: "address"
            }
        ],
        name: "balanceOf",
        outputs: [
            {
                name: "balance",
                type: "uint256"
            }
        ],
        payable: false,
        stateMutability: "view",
        type: "function"
    },
    {
        constant: true,
        inputs: [],
        name: "decimals",
        outputs: [
            {
                name: "",
                type: "uint8"
            }
        ],
        payable: false,
        stateMutability: "view",
        type: "function"
    }
];
/**
 * Parse amount string to wei units for tokens
 * @param amount - Amount as string (e.g., "1.5")
 * @param decimals - Token decimals (default 18)
 * @returns Amount in wei as string
 */
export function parseTokenAmount(amount, decimals = 18) {
    const amountFloat = parseFloat(amount);
    const multiplier = Math.pow(10, decimals);
    const weiAmount = Math.floor(amountFloat * multiplier);
    return weiAmount.toString();
}
/**
 * Validate Ethereum address format
 * @param address - Address to validate
 * @returns True if valid, false otherwise
 */
export function isValidAddress(address) {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
}
/**
 * Validate amount format and ensure it's positive
 * @param amount - Amount string to validate
 * @returns True if valid, false otherwise
 */
export function isValidAmount(amount) {
    if (!amount || typeof amount !== "string")
        return false;
    if (!/^\d*\.?\d+$/.test(amount))
        return false;
    const parsed = parseFloat(amount);
    return !isNaN(parsed) && parsed > 0;
}
/**
 * Validate ERC-7540 action type
 * @param action - Action string to validate
 * @returns True if valid, false otherwise
 */
export function isValidAction(action) {
    const validActions = [
        "fulfillDeposit",
        "fulfillRedeem",
        "takeAssets",
        "returnAssets",
        "updateInvestedTotal",
        "getValues"
    ];
    return validActions.includes(action);
}
/**
 * Get function name and arguments for the specified action
 * @param action - The ERC-7540 action to perform
 * @param controller - Controller address (for actions that need it)
 * @param amount - Amount in wei
 * @returns Object with function name and arguments
 */
export function getActionCallData(action, controller, amount) {
    switch (action) {
        case "fulfillDeposit":
        case "fulfillRedeem":
            if (!controller || !amount) {
                throw new Error(`${action} requires both controller and amount parameters`);
            }
            return {
                functionName: action,
                args: [controller, amount]
            };
        case "takeAssets":
        case "returnAssets":
            if (!amount) {
                throw new Error(`${action} requires amount parameter`);
            }
            return {
                functionName: action,
                args: [amount]
            };
        case "updateInvestedTotal":
            if (!amount) {
                throw new Error(`${action} requires amount parameter`);
            }
            return {
                functionName: "updateInvestedTotal",
                args: [amount]
            };
        case "getValues":
            return {
                functionName: "totalAssets", // For read-only operations
                args: []
            };
        default:
            throw new Error(`Unknown action: ${action}`);
    }
}
