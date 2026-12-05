/**
 * ModelCliff Zero-Server Client-Side On-Chain Payment Verifier
 * 100% non-custodial (ZERO private keys, ZERO backend required — runs directly on GitHub Pages!).
 * Verifies finalized USDC transfers on Base, Polygon (USDC + USDC.e), Arbitrum, Ethereum via PublicNode RPC
 * AND Solana Native SOL / SPL USDC via api.mainnet-beta.solana.com.
 */

export const EVM_WALLET = "0xa32816145ddB4c141E635022fE50917f3ec4b978";
export const SOL_WALLET = "7dhXhA8b3CPP8oZDK8kF74jPWmHnwK8ykDUNyFZecce4";

const TRANSFER_TOPIC =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export const EVM_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainIdHex: "0x2105",
    rpc: "https://base-rpc.publicnode.com",
    tokens: [
      { symbol: "USDC", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    ],
  },
  polygon: {
    name: "Polygon Mainnet",
    chainIdHex: "0x89",
    rpc: "https://polygon-bor-rpc.publicnode.com",
    tokens: [
      { symbol: "USDC", address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      { symbol: "USDC.e", address: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", decimals: 6 },
    ],
  },
  arbitrum: {
    name: "Arbitrum One",
    chainIdHex: "0xa4b1",
    rpc: "https://arb1.arbitrum.io/rpc",
    tokens: [
      { symbol: "USDC", address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
    ],
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainIdHex: "0x1",
    rpc: "https://ethereum-rpc.publicnode.com",
    tokens: [
      { symbol: "USDC", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
    ],
  },
};

const SOL_RPC = "https://api.mainnet-beta.solana.com";
const SOL_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

async function jsonRpc(url, method, params) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "RPC error");
  return data.result;
}

export async function verifyEvmUsdcTx({ chain = "base", txHash, minAmountUsd }) {
  const cfg = EVM_CHAINS[chain];
  if (!cfg) return { ok: false, error: `Unsupported EVM chain: ${chain}` };
  if (!/^0x[a-fA-F0-9]{64}$/.test(String(txHash || "").trim())) {
    return { ok: false, error: "Invalid EVM transaction hash format (expected 0x + 64 hex chars)." };
  }

  try {
    const receipt = await jsonRpc(cfg.rpc, "eth_getTransactionReceipt", [txHash.trim()]);
    if (!receipt) {
      return { ok: false, error: "Transaction not found yet on " + cfg.name + " (pending or wrong chain)." };
    }
    if (receipt.status !== "0x1") {
      return { ok: false, error: "Transaction reverted on-chain." };
    }

    const expectedTo = EVM_WALLET.toLowerCase();
    for (const log of receipt.logs || []) {
      const tok = cfg.tokens.find((t) => t.address.toLowerCase() === String(log.address || "").toLowerCase());
      if (!tok) continue;
      if ((log.topics?.[0] || "").toLowerCase() !== TRANSFER_TOPIC) continue;
      const toAddr = "0x" + String(log.topics?.[2] || "").slice(-40).toLowerCase();
      if (toAddr !== expectedTo) continue;
      const rawAmount = BigInt(log.data || "0x0");
      const amountUsd = Number(rawAmount) / Math.pow(10, tok.decimals);
      if (amountUsd >= Number(minAmountUsd) * 0.995) {
        return {
          ok: true,
          chain: cfg.name,
          token: tok.symbol,
          amountUsd,
          txHash: txHash.trim(),
        };
      }
      return {
        ok: false,
        error: `Transfer amount $${amountUsd.toFixed(2)} ${tok.symbol} is below required $${minAmountUsd}.`,
      };
    }
    return {
      ok: false,
      error: `No matching USDC transfer to ${EVM_WALLET} found in tx logs on ${cfg.name}.`,
    };
  } catch (err) {
    return { ok: false, error: `RPC check failed: ${err.message}` };
  }
}

export async function verifySolanaTx({ signature, minAmountUsd }) {
  const sig = String(signature || "").trim();
  if (sig.length < 64 || sig.length > 100) {
    return { ok: false, error: "Invalid Solana transaction signature." };
  }
  try {
    const tx = await jsonRpc(SOL_RPC, "getTransaction", [
      sig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
    if (!tx) return { ok: false, error: "Solana transaction not found (pending or invalid signature)." };
    if (tx.meta?.err) return { ok: false, error: "Solana transaction failed on-chain." };

    // 1. Check SPL USDC delta
    const preTok = tx.meta?.preTokenBalances || [];
    const postTok = tx.meta?.postTokenBalances || [];
    for (const post of postTok) {
      if (post.owner === SOL_WALLET && post.mint === SOL_USDC_MINT) {
        const pre = preTok.find((p) => p.accountIndex === post.accountIndex);
        const delta =
          Number(post.uiTokenAmount?.uiAmount || 0) -
          Number(pre?.uiTokenAmount?.uiAmount || 0);
        if (delta >= Number(minAmountUsd) * 0.995) {
          return { ok: true, chain: "Solana Mainnet", token: "USDC", amountUsd: delta, txHash: sig };
        }
      }
    }

    // 2. Check Native SOL lamports delta against live SOL price
    const keys = (tx.transaction?.message?.accountKeys || []).map((k) =>
      typeof k === "string" ? k : k.pubkey
    );
    const idx = keys.indexOf(SOL_WALLET);
    if (idx !== -1) {
      const preSol = Number(tx.meta?.preBalances?.[idx] || 0) / 1e9;
      const postSol = Number(tx.meta?.postBalances?.[idx] || 0) / 1e9;
      const solDelta = postSol - preSol;
      if (solDelta > 0) {
        let solPrice = 56.5;
        try {
          const p = await fetch("https://coins.llama.fi/prices/current/coingecko:solana").then((r) => r.json());
          solPrice = Number(p?.coins?.["coingecko:solana"]?.price) || solPrice;
        } catch {
          // fallback spot price
        }
        const usdVal = solDelta * solPrice;
        if (usdVal >= Number(minAmountUsd) * 0.96) {
          return {
            ok: true,
            chain: "Solana Mainnet",
            token: "SOL",
            amountUsd: Math.round(usdVal * 100) / 100,
            txHash: sig,
          };
        }
        return {
          ok: false,
          error: `Received ${solDelta.toFixed(4)} SOL (~$${usdVal.toFixed(2)}), below required $${minAmountUsd}.`,
        };
      }
    }
    return { ok: false, error: `No transfer to ${SOL_WALLET} found in Solana transaction.` };
  } catch (err) {
    return { ok: false, error: `Solana RPC check failed: ${err.message}` };
  }
}

/**
 * 1-Click Browser MetaMask / EIP-1193 ERC-20 USDC Transfer Helper
 */
export async function sendEvmUsdcWithWallet({ chain = "base", amountUsd }) {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("No browser EVM wallet detected — send USDC manually and paste the tx hash below.");
  }
  const cfg = EVM_CHAINS[chain] || EVM_CHAINS.base;
  const token = cfg.tokens[0];
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  const from = accounts[0];
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: cfg.chainIdHex }],
    });
  } catch {
    // ignore if user switches manually
  }
  const toPadded = EVM_WALLET.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const amtAtomic = BigInt(Math.round(Number(amountUsd) * 10 ** token.decimals));
  const amtHex = amtAtomic.toString(16).padStart(64, "0");
  const data = "0xa9059cbb" + toPadded + amtHex;
  const txHash = await window.ethereum.request({
    method: "eth_sendTransaction",
    params: [{ from, to: token.address, data }],
  });
  return txHash;
}
