// Zero-Server On-Chain USDC/SOL Payment Verifier for QuantumVault
// Verifies Base, Polygon, Arbitrum USDC OR Solana SPL-USDC/SOL directly in browser via CORS-* PublicNode RPCs!

export const EVM_WALLET = '0xa32816145ddB4c141E635022fE50917f3ec4b978';
export const SOLANA_WALLET = '7dhXhA8b3CPP8oZDK8kF74jPWmHnwK8ykDUNyFZecce4';

export const TIERS = {
  report: { id: 'report', name: 'Multi-Wallet Quantum Exposure Report', priceUsd: 9 },
  pack: { id: 'pack', name: 'Complete Multi-Wallet + DevOps PQC Survival Pack ZIP', priceUsd: 29 }
};

const EVM_CHAINS = {
  base: {
    label: 'Base USDC',
    chainIdHex: '0x2105',
    rpcs: ['https://base-rpc.publicnode.com', 'https://1rpc.io/base', 'https://base.drpc.org', 'https://mainnet.base.org'],
    primaryUsdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    tokens: {
      '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': { symbol: 'USDC', decimals: 6 },
      '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2': { symbol: 'USDT', decimals: 6 }
    }
  },
  polygon: {
    label: 'Polygon USDC',
    chainIdHex: '0x89',
    rpcs: ['https://polygon-bor-rpc.publicnode.com', 'https://1rpc.io/matic', 'https://polygon.drpc.org'],
    primaryUsdc: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
    tokens: {
      '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359': { symbol: 'USDC', decimals: 6 },
      '0x2791bca1f2de4661ed88a30c99a7a9449aa84174': { symbol: 'USDC.e', decimals: 6 },
      '0xc2132d05d31c914a87c6611c10748aeb04b58e8f': { symbol: 'USDT', decimals: 6 }
    }
  },
  arbitrum: {
    label: 'Arbitrum USDC',
    chainIdHex: '0xa4b1',
    rpcs: ['https://arbitrum-one-rpc.publicnode.com', 'https://1rpc.io/arb', 'https://arbitrum.drpc.org'],
    primaryUsdc: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
    tokens: {
      '0xaf88d065e77c8cc2239327c5edb3a432268e5831': { symbol: 'USDC', decimals: 6 },
      '0xff970a61a04b1ca14834a43f5de4533ebddb5cc8': { symbol: 'USDC.e', decimals: 6 }
    }
  }
};

const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const SOLANA_RPCS = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'];
const SOLANA_USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const STORAGE_KEY = 'quantumvault_unlock_v1';

export function loadUnlock() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveUnlock(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function encodeErc20Transfer(to, amountUsd) {
  const cleanTo = to.toLowerCase().replace(/^0x/, '').padStart(64, '0');
  const atomic = BigInt(Math.round(amountUsd * 1_000_000)).toString(16).padStart(64, '0');
  return `0xa9059cbb${cleanTo}${atomic}`;
}

export async function triggerBrowserWalletSend(chainId, amountUsd) {
  const cfg = EVM_CHAINS[chainId];
  if (!cfg) throw new Error('Select Base, Polygon, or Arbitrum for 1-click EVM wallet send.');
  if (!window.ethereum) throw new Error('No EVM wallet extension detected — transfer manually and paste the tx hash below.');
  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
  try {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: cfg.chainIdHex }] });
  } catch {}
  return window.ethereum.request({
    method: 'eth_sendTransaction',
    params: [
      {
        from: accounts[0],
        to: cfg.primaryUsdc,
        data: encodeErc20Transfer(EVM_WALLET, amountUsd),
        value: '0x0'
      }
    ]
  });
}

async function rpcCall(urls, method, params) {
  const list = Array.isArray(urls) ? urls : [urls];
  let lastErr;
  for (const url of list) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
      });
      if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || 'RPC error');
      return data.result;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('All RPC endpoints failed');
}

export async function verifyOnChainPayment({ chain, txHash, minAmountUsd }) {
  const hash = String(txHash || '').trim();
  if (chain === 'solana') {
    if (!/^[1-9A-HJ-NP-Za-km-z]{64,96}$/.test(hash)) {
      return { verified: false, error: 'Invalid Solana signature (expected base58).' };
    }
    const tx = await rpcCall(SOLANA_RPCS, 'getTransaction', [
      hash,
      { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }
    ]);
    if (!tx) return { verified: false, error: 'Solana transaction not found or not yet confirmed.' };
    if (tx.meta?.err) return { verified: false, error: 'Solana transaction failed on-chain.' };

    const preTok = tx.meta?.preTokenBalances || [];
    const postTok = tx.meta?.postTokenBalances || [];
    for (const post of postTok) {
      if (post.mint !== SOLANA_USDC_MINT || post.owner !== SOLANA_WALLET) continue;
      const pre = preTok.find((p) => p.accountIndex === post.accountIndex);
      const delta = Number(post.uiTokenAmount?.uiAmount || 0) - Number(pre?.uiTokenAmount?.uiAmount || 0);
      if (delta >= minAmountUsd * 0.995) {
        return { verified: true, chain: 'solana', txHash: hash, amountUsd: Number(delta.toFixed(2)), token: 'USDC' };
      }
    }

    const keys = (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === 'string' ? k : k.pubkey));
    const idx = keys.indexOf(SOLANA_WALLET);
    if (idx >= 0 && tx.meta?.postBalances && tx.meta?.preBalances) {
      const sol = (tx.meta.postBalances[idx] - tx.meta.preBalances[idx]) / 1e9;
      if (sol > 0) {
        const priceRes = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd').then((r) => r.json()).catch(() => null);
        const solUsd = priceRes?.solana?.usd;
        if (!solUsd) return { verified: false, error: 'Detected SOL transfer, but spot price lookup failed — retry in 5s.' };
        const usd = sol * solUsd;
        if (usd >= minAmountUsd * 0.96) {
          return { verified: true, chain: 'solana', txHash: hash, amountUsd: Number(usd.toFixed(2)), token: 'SOL' };
        }
        return { verified: false, error: `Underpaid SOL transfer (~$${usd.toFixed(2)}), required $${minAmountUsd}.` };
      }
    }
    return { verified: false, error: `No qualifying SOL or SPL-USDC transfer to ${SOLANA_WALLET} found.` };
  }

  const cfg = EVM_CHAINS[chain];
  if (!cfg) return { verified: false, error: `Unsupported chain: ${chain}` };
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) {
    return { verified: false, error: 'Invalid EVM transaction hash (expected 0x + 64 hex chars).' };
  }
  const receipt = await rpcCall(cfg.rpcs, 'eth_getTransactionReceipt', [hash]);
  if (!receipt) return { verified: false, error: `Transaction not found yet on ${chain} mainnet. Wait a few seconds and retry.` };
  if (receipt.status !== '0x1') return { verified: false, error: 'Transaction reverted on-chain.' };

  const target = EVM_WALLET.toLowerCase();
  for (const log of receipt.logs || []) {
    const tokenInfo = cfg.tokens[(log.address || '').toLowerCase()];
    if (!tokenInfo || !Array.isArray(log.topics) || log.topics.length < 3) continue;
    if ((log.topics[0] || '').toLowerCase() !== TRANSFER_TOPIC) continue;
    const to = '0x' + log.topics[2].slice(-40).toLowerCase();
    if (to !== target) continue;
    const usd = Number(BigInt(log.data || '0x0')) / Math.pow(10, tokenInfo.decimals);
    if (usd >= minAmountUsd * 0.995) {
      return { verified: true, chain, txHash: hash, amountUsd: Number(usd.toFixed(2)), token: tokenInfo.symbol };
    }
    return { verified: false, error: `Underpaid transfer: $${usd.toFixed(2)} ${tokenInfo.symbol}, required $${minAmountUsd}.` };
  }
  return { verified: false, error: `No USDC/USDT Transfer to ${EVM_WALLET} found in this ${chain} tx.` };
}

export function buildSurvivalPackFiles(walletReports, devopsReport) {
  const now = new Date().toISOString();
  const mdLines = [
    `# QuantumVault — Multi-Chain Exposed-Pubkey & PQC Audit Report`,
    `Generated: ${now} (100% Client-Side Read-Only Verification)`,
    ``,
    `## Audited Wallets (${walletReports.length})`,
    ...walletReports.map(
      (r, idx) =>
        `### ${idx + 1}. ${r.address} (${r.chainLabel})\n- **Grade:** ${r.grade} (Risk ${r.riskScore}/100)\n- **Status:** ${r.status}\n- **Script / Key Type:** ${r.scriptType}\n- **Balance:** ${r.balanceDisplay}\n- **Finding:** ${r.summary}\n- **Remediation:** ${r.remediation}\n`
    )
  ];
  if (devopsReport) {
    mdLines.push(
      `## DevOps PQC Config Audit (${devopsReport.detectedKind}) — Grade ${devopsReport.grade}`,
      ...devopsReport.findings.map((f) => `- **[${f.severity}] ${f.rule}:** ${f.detail} -> _Fix:_ ${f.fix}`),
      ``,
      '```',
      devopsReport.patchSnippet,
      '```'
    );
  }

  return [
    { name: 'quantumvault-pqc-survival-pack/01-portfolio-exposure-audit.md', content: mdLines.join('\n') + '\n' },
    {
      name: 'quantumvault-pqc-survival-pack/01-portfolio-exposure-audit.json',
      content: JSON.stringify({ generatedAt: now, wallets: walletReports, devops: devopsReport || null }, null, 2) + '\n'
    },
    {
      name: 'quantumvault-pqc-survival-pack/02-openssh-9.9-mlkem.ssh_config',
      content: `# QuantumVault — OpenSSH 9.9+ Hybrid Post-Quantum Client Config (~/.ssh/config)\n# Prioritizes ML-KEM-768 + X25519 (NIST FIPS 203), falls back safely for legacy Git/bastion hosts.\n\nHost *\n  KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256\n  HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256\n  PubkeyAcceptedAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256\n  Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com\n  MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com\n  IdentitiesOnly yes\n\n# Server-side (/etc/ssh/sshd_config.d/99-quantumvault-pqc.conf):\n# KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256\n# HostKey /etc/ssh/ssh_host_ed25519_key\n`
    },
    {
      name: 'quantumvault-pqc-survival-pack/03-nginx-openssl35-pqc.conf',
      content: `# QuantumVault — Nginx + OpenSSL 3.5+ / BoringSSL Hybrid PQC TLS 1.3 Config\n# Protects HTTPS traffic against Harvest-Now-Decrypt-Later (HNDL) capture.\n\nssl_protocols TLSv1.3 TLSv1.2;\nssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;\nssl_prefer_server_ciphers off;\nssl_session_tickets off;\n\n# Verification command:\n# openssl s_client -connect yourdomain.com:443 -groups X25519MLKEM768 -tls1_3 </dev/null 2>/dev/null | grep -i "Peer Temp Key\\|Server Temp Key"\n`
    },
    {
      name: 'quantumvault-pqc-survival-pack/04-jwt-pqc-migration-checklist.md',
      content: `# JWT & API Signing Post-Quantum Hygiene Checklist (Dec 2026)\n\n1. **Audit Long-Lived Asymmetric Tokens:** Eliminate >15-minute ES256 / RS256 access tokens; move session persistence to opaque rotating DB/Redis refresh tokens.\n2. **Internal Service-to-Service Auth:** Switch internal ES256/RS256 microservices to symmetric HS512 (256-bit KMS keys, Grover-resistant) + mTLS with X25519MLKEM768.\n3. **Strict JWKS Rotation:** Automate 30-day signing key rotation and enforce strict \`alg\` allowlists to prevent algorithm-confusion attacks.\n4. **FIPS 204 (ML-DSA-65) Roadmap:** Pin JWT library upgrades supporting draft-ietf-jose-pqc-signatures once IdP consumers roll out ML-DSA-65.\n`
    },
    {
      name: 'quantumvault-pqc-survival-pack/05-btc-evm-fresh-address-rotation-runbook.md',
      content: `# Zero-Mistake BTC & EVM Cold-Storage Quantum Hygiene Runbook\n\n## Bitcoin (Retiring P2PK / P2TR / Reused Addresses)\n1. Generate a **brand-new hardware wallet seed / Native SegWit P2WPKH (\`bc1q\`) receive address** — verify \`spent_txo_count === 0\` on mempool.space.\n2. Sweep 100% of UTXOs from exposed P2PK, Taproot (\`bc1p\`), or reused addresses in a single consolidation transaction.\n3. **NEVER send a partial spend leaving change on the same address** — always ensure wallet change goes to a fresh unspent \`bc1q\` change address.\n4. Mark old addresses as RETIRED in invoicing, exchange whitelists, and monitoring tools.\n\n## Ethereum / Base / Arbitrum / Polygon (Retiring Nonce > 0 EOAs)\n1. Any signed EVM tx on ANY L1/L2 exposes your full secp256k1 public key globally via \`ecrecover()\`.\n2. Create a dedicated **receive-only cold EOA (\`nonce === 0\` across all EVM networks)** for dormant treasury storage, OR deploy a **Safe Multisig / ERC-4337 Smart Account** whose verification logic can upgrade to PQC (ML-DSA / Falcon) without changing the vault address.\n3. Never sign test txs, Permit2 approvals, or dust sweeps from a receive-only cold EOA.\n\n## Solana\n1. Every Solana address IS its raw Ed25519 public key. Split hot operational wallets from **Squads v4 Multisig** treasury vaults and track Solana Winternitz/ML-DSA vault primitives.\n`
    },
    {
      name: 'quantumvault-pqc-survival-pack/06-verify-pqc-hygiene.sh',
      content: `#!/usr/bin/env bash\n# QuantumVault — Local OpenSSH & TLS Hybrid PQC Verification Script\nset -euo pipefail\necho "=== 1. OpenSSH Version & Hybrid PQC KEX Support ==="\nssh -V\nssh -Q kex | grep -E "mlkem|sntrup" || echo "WARN: Upgrade to OpenSSH 9.9+ for mlkem768x25519-sha256"\necho "=== 2. Local ~/.ssh Legacy NIST P-256 / RSA Key Scan ==="\nfor f in "$HOME"/.ssh/*.pub; do\n  [ -f "$f" ] || continue\n  if grep -qE "ecdsa-sha2-nistp256|ssh-rsa" "$f"; then\n    echo "WARN: Legacy key found -> $f"\n  else\n    echo "OK: $f"\n  fi\ndone\nif [ -n "\${1:-}" ]; then\n  echo "=== 3. Remote TLS 1.3 Hybrid PQC Check ($1) ==="\n  openssl s_client -connect "$1:443" -groups X25519MLKEM768 -tls1_3 </dev/null 2>/dev/null | grep -iE "Protocol|Cipher|Temp Key" || echo "WARN: X25519MLKEM768 not negotiated"\nfi\n`
    },
    {
      name: 'quantumvault-pqc-survival-pack/COMMERCIAL-LICENSE.txt',
      content: `QuantumVault Commercial & Team License (v1.0)\nCopyright (c) 2026 Spley Ventures (spleyapp.github.io/quantum-vault / or@spley.app)\nPermitted for unlimited internal team, treasury, and client security audits.\nInformational cryptographic hygiene tooling; not formal compliance certification.\n`
    }
  ];
}
