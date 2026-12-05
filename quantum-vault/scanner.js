// QuantumVault — 100% Read-Only Multi-Chain Exposed-Pubkey & DevOps PQC Scanner
// Uses strictly CORS-enabled public mainnet RPCs & mempool.space. Zero wallet-connect, zero backend telemetry.

const EVM_NETWORKS = [
  { id: 'ethereum', name: 'Ethereum', symbol: 'ETH', rpcs: ['https://ethereum-rpc.publicnode.com', 'https://1rpc.io/eth', 'https://eth.drpc.org'] },
  { id: 'base', name: 'Base', symbol: 'ETH', rpcs: ['https://base-rpc.publicnode.com', 'https://1rpc.io/base', 'https://base.drpc.org', 'https://mainnet.base.org'] },
  { id: 'arbitrum', name: 'Arbitrum', symbol: 'ETH', rpcs: ['https://arbitrum-one-rpc.publicnode.com', 'https://1rpc.io/arb', 'https://arbitrum.drpc.org'] },
  { id: 'polygon', name: 'Polygon', symbol: 'POL', rpcs: ['https://polygon-bor-rpc.publicnode.com', 'https://1rpc.io/matic', 'https://polygon.drpc.org'] }
];

const SOLANA_RPCS = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'];
const GENESIS_P2PK_ADDR = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';

export function detectAddressChain(raw) {
  const addr = String(raw || '').trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(addr)) return 'evm';
  if (/^(bc1p[a-z0-9]{58}|bc1q[a-z0-9]{38,59}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(addr)) return 'bitcoin';
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return 'solana';
  return 'unknown';
}

async function rpcJson(urls, method, params) {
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

export async function scanBitcoinAddress(addr) {
  const res = await fetch(`https://mempool.space/api/address/${encodeURIComponent(addr)}`);
  if (!res.ok) throw new Error(`mempool.space HTTP ${res.status} — verify address format`);
  const info = await res.json();

  const cs = info.chain_stats || {};
  const ms = info.mempool_stats || {};
  const fundedSats = (cs.funded_txo_sum || 0) + (ms.funded_txo_sum || 0);
  const spentSats = (cs.spent_txo_sum || 0) + (ms.spent_txo_sum || 0);
  const balanceSats = Math.max(0, fundedSats - spentSats);
  const balanceBtc = balanceSats / 1e8;
  const spentCount = (cs.spent_txo_count || 0) + (ms.spent_txo_count || 0);
  const fundedCount = (cs.funded_txo_count || 0) + (ms.funded_txo_count || 0);

  let scriptType = 'P2PKH (Legacy)';
  if (addr.startsWith('bc1p')) scriptType = 'P2TR (Taproot v1)';
  else if (addr.startsWith('bc1q')) scriptType = addr.length > 44 ? 'P2WSH (SegWit Script)' : 'P2WPKH (Native SegWit)';
  else if (addr.startsWith('3')) scriptType = 'P2SH (Script Hash)';

  const isGenesisP2pk = addr === GENESIS_P2PK_ADDR;
  const isTaproot = addr.startsWith('bc1p');
  const isReused = spentCount > 0;

  let exposed = false;
  let grade = 'A';
  let riskScore = 10;
  let status = 'HASH-SHIELDED';
  let summary = '';
  let remediation = '';

  if (isGenesisP2pk) {
    scriptType = 'P2PK (Block 0 Coinbase) + P2PKH Tributes';
    exposed = true;
    grade = 'F';
    riskScore = 96;
    status = 'PUBKEY EXPOSED ON-CHAIN (P2PK)';
    summary =
      'Block 0 coinbase encodes the raw 65-byte uncompressed secp256k1 public key directly in scriptPubKey (unspendable by consensus; later tribute UTXOs sit on P2PKH and share the same keypair).';
    remediation =
      'Legacy P2PK outputs expose raw secp256k1 coordinates permanently. Never hold spendable treasury funds on P2PK or reused legacy scripts.';
  } else if (isTaproot) {
    exposed = true;
    grade = balanceBtc > 0 ? 'D' : 'B';
    riskScore = balanceBtc > 0 ? 74 : 28;
    status = 'TAPROOT X-ONLY PUBKEY EXPOSED';
    summary = `P2TR (bc1p) encodes a tweaked 32-byte x-only secp256k1 public key directly in the witness program — exposed on-chain even with ${spentCount} outgoing spends.`;
    remediation =
      'For maximum long-term quantum-hygiene on cold storage today, prefer single-use native SegWit P2WPKH (bc1q) addresses where the pubkey stays hidden behind RIPEMD160(SHA256) until spent.';
  } else if (isReused) {
    exposed = true;
    grade = balanceBtc > 0 ? 'F' : 'C';
    riskScore = balanceBtc > 0 ? 92 : 45;
    status = balanceBtc > 0 ? 'REUSED ADDRESS — PUBKEY EXPOSED' : 'REUSED (EMPTY — DO NOT RE-FUND)';
    summary = `Detected ${spentCount.toLocaleString()} outgoing spend(s) from this ${scriptType} address. Spending permanently reveals the raw secp256k1 public key (and/or redeemScript) in witness/scriptSig${
      balanceBtc > 0 ? ` while ${balanceBtc.toFixed(4)} BTC still sits at this address!` : '.'
    }`;
    remediation =
      balanceBtc > 0
        ? 'Sweep remaining UTXOs in a single transaction to a brand-new, never-spent P2WPKH (bc1q) address and retire this address permanently.'
        : 'Balance is 0 BTC — mark this address retired in your wallet/invoicing stack and never deposit to it again.';
  } else {
    exposed = false;
    grade = 'A';
    riskScore = 8;
    status = 'HASH-SHIELDED (CLEAN)';
    summary = `0 outgoing spends detected across ${fundedCount.toLocaleString()} funded UTXO(s). Your raw secp256k1 public key remains hidden behind HASH160 (RIPEMD160(SHA256)) until first spend.`;
    remediation =
      'Keep this address single-use. When you eventually spend from it, sweep 100% of remaining change to a fresh unspent bc1q address in the same transaction.';
  }

  return {
    chain: 'bitcoin',
    chainLabel: 'Bitcoin Mainnet',
    address: addr,
    scriptType,
    balanceDisplay: `${balanceBtc.toLocaleString(undefined, { maximumFractionDigits: 6 })} BTC`,
    hasBalance: balanceBtc > 0,
    exposed,
    grade,
    riskScore,
    status,
    metrics: {
      fundedTxos: fundedCount,
      spentTxos: spentCount,
      txCount: (cs.tx_count || 0) + (ms.tx_count || 0)
    },
    summary,
    remediation
  };
}

export async function scanEvmAddress(addr) {
  const results = await Promise.all(
    EVM_NETWORKS.map(async (net) => {
      try {
        const [nonceHex, balHex, codeHex] = await Promise.all([
          rpcJson(net.rpcs, 'eth_getTransactionCount', [addr, 'latest']),
          rpcJson(net.rpcs, 'eth_getBalance', [addr, 'latest']),
          rpcJson(net.rpcs, 'eth_getCode', [addr, 'latest'])
        ]);
        const nonce = parseInt(nonceHex, 16) || 0;
        const balWei = BigInt(balHex || '0x0');
        const balNative = Number(balWei) / 1e18;
        const isContract = Boolean(codeHex && codeHex !== '0x' && codeHex.length > 4);
        return { ...net, nonce, balNative, isContract, ok: true };
      } catch (err) {
        return { ...net, nonce: 0, balNative: 0, isContract: false, ok: false, error: err.message };
      }
    })
  );

  const totalNonce = results.reduce((s, r) => s + r.nonce, 0);
  const exposedChains = results.filter((r) => r.nonce > 0 && !r.isContract);
  const contractChains = results.filter((r) => r.isContract);
  const fundedChains = results.filter((r) => r.balNative > 0.00001);
  const balSummary =
    fundedChains.length > 0
      ? fundedChains.map((c) => `${c.balNative.toFixed(4)} ${c.symbol} (${c.name})`).join(' • ')
      : '0.0000 native gas across ETH/Base/Arb/Poly';

  let exposed = false;
  let grade = 'A';
  let riskScore = 10;
  let status = 'KECCAK-256 HASH-SHIELDED';
  let summary = '';
  let remediation = '';

  if (contractChains.length > 0 && exposedChains.length === 0) {
    exposed = false;
    grade = 'B';
    riskScore = 24;
    status = 'SMART CONTRACT / MULTISIG ACCOUNT';
    summary = `Detected deployed smart-contract bytecode on ${contractChains.map((c) => c.name).join(', ')}. Contract addresses do not sign directly; quantum exposure depends on underlying EOA signer nonces.`;
    remediation =
      'Audit every Safe/Multisig owner EOA address individually below (paste all signer 0x addresses in batch) and track ERC-4337 / EIP-7702 PQC signature validation modules.';
  } else if (exposedChains.length > 0) {
    exposed = true;
    grade = fundedChains.length > 0 ? 'F' : 'D';
    riskScore = fundedChains.length > 0 ? 90 : 68;
    status = 'SECP256K1 PUBKEY EXPOSED ON-CHAIN';
    summary = `Detected ${totalNonce.toLocaleString()} outgoing transaction(s) across ${exposedChains
      .map((c) => `${c.name} (nonce=${c.nonce})`)
      .join(', ')}. Any signed EVM transaction allows trivial ECDSA ecrecover() recovery of your full uncompressed 64-byte secp256k1 public key across ALL EVM chains sharing this address!`;
    remediation =
      'Move long-term cold-storage holdings to a fresh never-transacted (nonce=0) cold EOA whose public key stays shielded behind Keccak-256, or migrate to an upgradeable Smart Account (Safe / ERC-4337).';
  } else {
    exposed = false;
    grade = 'A';
    riskScore = 8;
    status = 'KECCAK-256 HASH-SHIELDED (NONCE=0)';
    summary =
      'Nonce is 0 across Ethereum, Base, Arbitrum, and Polygon. No outgoing ECDSA signature exists on these chains, keeping your raw secp256k1 public key hidden behind Keccak-256.';
    remediation =
      'Maintain receive-only hygiene for cold vaults. Remember: sending even 1 transaction on ANY EVM L1/L2 (even a testnet or dust tx with the same private key) reveals the pubkey globally.';
  }

  return {
    chain: 'evm',
    chainLabel: 'EVM (ETH / Base / Arb / Poly)',
    address: addr,
    scriptType: contractChains.length > 0 ? 'Smart Contract Account' : 'EOA (secp256k1 / ECDSA)',
    balanceDisplay: balSummary,
    hasBalance: fundedChains.length > 0,
    exposed,
    grade,
    riskScore,
    status,
    metrics: {
      totalNonce,
      chainsChecked: results.filter((r) => r.ok).length,
      perChain: results.map((r) => ({ name: r.name, nonce: r.nonce, balance: Number(r.balNative.toFixed(5)), isContract: r.isContract }))
    },
    summary,
    remediation
  };
}

export async function scanSolanaAddress(addr) {
  let lamports = 0;
  let executable = false;
  let owner = '11111111111111111111111111111111';
  try {
    const res = await rpcJson(SOLANA_RPCS, 'getAccountInfo', [addr, { encoding: 'base64' }]);
    if (res?.value) {
      lamports = res.value.lamports || 0;
      executable = Boolean(res.value.executable);
      owner = res.value.owner || owner;
    }
  } catch (err) {
    throw new Error(`Solana RPC error: ${err.message}`);
  }

  const sol = lamports / 1e9;
  const isProgram = executable;
  const exposed = !isProgram;
  const grade = isProgram ? 'B' : sol > 0 ? 'D' : 'C';
  const riskScore = isProgram ? 20 : sol > 0 ? 78 : 52;

  return {
    chain: 'solana',
    chainLabel: 'Solana Mainnet',
    address: addr,
    scriptType: isProgram ? 'Executable Program / PDA' : 'Raw Ed25519 Public Key Account',
    balanceDisplay: `${sol.toLocaleString(undefined, { maximumFractionDigits: 5 })} SOL`,
    hasBalance: sol > 0,
    exposed,
    grade,
    riskScore,
    status: isProgram ? 'PROGRAM / PDA (NO DIRECT ED25519 KEY)' : 'RAW ED25519 PUBKEY EXPOSED BY DESIGN',
    metrics: {
      lamports,
      executable,
      owner
    },
    summary: isProgram
      ? 'This account is an executable program. Quantum exposure depends on its upgrade authority keypair.'
      : 'Unlike Bitcoin P2WPKH or zero-nonce EVM, every standard Solana address IS its literal 32-byte Ed25519 public key (no address hash layer). Any funded Solana address has its Ed25519 key permanently visible.',
    remediation:
      'Compartmentalize hot spending keys vs. multisig vaults (Squads v4), rotate authority keys when Solana PQC Winternitz / ML-DSA vault primitives ship, and avoid keeping dormant multi-year treasuries in single-sig Ed25519 hot accounts.'
  };
}

export async function scanAnyAddress(raw) {
  const addr = String(raw || '').trim();
  const kind = detectAddressChain(addr);
  if (kind === 'bitcoin') return scanBitcoinAddress(addr);
  if (kind === 'evm') return scanEvmAddress(addr);
  if (kind === 'solana') return scanSolanaAddress(addr);
  throw new Error(`Unrecognized address format: "${addr}". Supports Bitcoin (1/3/bc1q/bc1p), EVM (0x...), and Solana (base58).`);
}

// Local 100% client-side DevOps PQC Config Auditor (SSH, Nginx/TLS, JWT)
export function auditDevopsPqcConfig(rawText) {
  const text = String(rawText || '').trim();
  const findings = [];
  let detectedKind = 'General Config';

  // 1. Check if raw JWT token (header.payload.sig)
  const jwtMatch = text.match(/^([A-Za-z0-9_-]{8,})\.([A-Za-z0-9_-]{8,})\.([A-Za-z0-9_-]*)$/);
  if (jwtMatch) {
    detectedKind = 'JWT Token';
    try {
      const hdrJson = JSON.parse(atob(jwtMatch[1].replace(/-/g, '+').replace(/_/g, '/')));
      const alg = String(hdrJson.alg || 'unknown').toUpperCase();
      if (/^(ES256|ES384|ES512|RS256|RS384|RS512|PS256|EDDSA)$/.test(alg)) {
        findings.push({
          severity: 'HIGH',
          rule: `JWT Asymmetric Algorithm (${alg})`,
          detail: `Detected classical asymmetric JWT signature "${alg}" (${alg.startsWith('ES') ? 'NIST P-256/384 ECC' : 'RSA/EdDSA'}). Long-lived JWTs or static JWKS keys face Harvest-Now-Forge/Decrypt risk.`,
          fix: 'Shorten access-token TTLs to <=15 min, rotate JWKS signing keys automatically every 30 days, or use symmetric HS256/HS512 with 256-bit KMS secrets for internal microservices until ML-DSA-65 JOSE lands.'
        });
      } else {
        findings.push({
          severity: 'OK',
          rule: `JWT Algorithm (${alg})`,
          detail: `Symmetric/non-ECC algorithm "${alg}" detected.`,
          fix: 'Ensure >=256-bit secret entropy and strict alg allowlisting.'
        });
      }
    } catch {
      findings.push({ severity: 'WARN', rule: 'JWT Header Parse', detail: 'Could not base64url-decode JWT header cleanly.', fix: 'Paste valid 3-segment JWT or decoded JSON header.' });
    }
  }

  // 2. Check SSH config / ssh-keygen output
  if (/KexAlgorithms|HostKeyAlgorithms|ecdsa-sha2-nistp256|ssh-rsa|PubkeyAccepted|Host\s+/i.test(text)) {
    detectedKind = 'OpenSSH / Git SSH Config';
    if (/ecdsa-sha2-nistp256|nistp256/i.test(text)) {
      findings.push({
        severity: 'CRITICAL',
        rule: 'Legacy NIST P-256 Key/Host Algorithm',
        detail: 'Found ecdsa-sha2-nistp256 in SSH config or key fingerprint. NIST P-256 is directly targeted in the Dec 2026 PQC/ECC advisories.',
        fix: 'Rotate user/host keys to ssh-ed25519 (short-term) and enforce hybrid post-quantum key exchange below.'
      });
    }
    if (/ssh-rsa|diffie-hellman-group14|curve25519-sha256(?!.*mlkem|.*sntrup)/i.test(text)) {
      findings.push({
        severity: 'HIGH',
        rule: 'Classical-Only Key Exchange / Legacy RSA',
        detail: 'SSH session negotiation lacks hybrid Post-Quantum KEX (vulnerable to Harvest-Now-Decrypt-Later traffic recording).',
        fix: 'Set KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256 (OpenSSH 9.9+).'
      });
    }
    if (!/mlkem768x25519|sntrup761x25519/i.test(text)) {
      findings.push({
        severity: 'HIGH',
        rule: 'Missing Hybrid PQC KEX (ML-KEM-768 / sntrup761)',
        detail: 'No ML-KEM-768 or Streamlined NTRU Prime hybrid KEX declared.',
        fix: 'Add KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256 with per-host fallback for older Git/bastion servers so Git push does not break.'
      });
    }
  }

  // 3. Check Nginx / OpenSSL TLS config
  if (/ssl_protocols|ssl_ecdh_curve|ssl_ciphers|listen\s+443/i.test(text)) {
    detectedKind = 'Nginx / OpenSSL TLS Config';
    if (/TLSv1\.2\b/i.test(text) && !/TLSv1\.3/i.test(text)) {
      findings.push({
        severity: 'CRITICAL',
        rule: 'Missing TLS 1.3 (Required for Hybrid PQC)',
        detail: 'Hybrid X25519MLKEM768 key exchange requires TLS 1.3.',
        fix: 'Set ssl_protocols TLSv1.3 TLSv1.2; and prefer TLSv1.3.'
      });
    }
    if (/prime256v1|secp384r1/i.test(text) && !/X25519MLKEM768/i.test(text)) {
      findings.push({
        severity: 'HIGH',
        rule: 'Classical-Only ECDH Curve (prime256v1 / P-256)',
        detail: 'TLS handshakes rely purely on classical ECC curves, exposing recorded HTTPS sessions to Harvest-Now-Decrypt-Later.',
        fix: 'Upgrade to OpenSSL 3.5+ / BoringSSL and configure: ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;'
      });
    }
    if (!/X25519MLKEM768/i.test(text)) {
      findings.push({
        severity: 'WARN',
        rule: 'No Hybrid X25519MLKEM768 Curve Configured',
        detail: 'Add X25519MLKEM768 as top-priority TLS 1.3 key-share group.',
        fix: 'ssl_ecdh_curve X25519MLKEM768:X25519;'
      });
    }
  }

  if (findings.length === 0) {
    findings.push({
      severity: 'OK',
      rule: 'No Legacy P-256 / Classical-Only Traps Detected',
      detail: 'Your snippet already declares hybrid PQC algorithms or contains no classical-only SSH/TLS/JWT directives.',
      fix: 'Verify runtime negotiation live via `ssh -vv` (confirm kex: mlkem768x25519-sha256) and `openssl s_client -groups X25519MLKEM768`.'
    });
  }

  const hasCrit = findings.some((f) => f.severity === 'CRITICAL');
  const hasHigh = findings.some((f) => f.severity === 'HIGH');
  const grade = hasCrit ? 'F' : hasHigh ? 'D' : findings.some((f) => f.severity === 'WARN') ? 'C' : 'A';

  const patchSnippet =
    detectedKind === 'Nginx / OpenSSL TLS Config'
      ? `# Drop-in Nginx + OpenSSL 3.5+ Hybrid PQC TLS 1.3 Config\nssl_protocols TLSv1.3 TLSv1.2;\nssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;\nssl_prefer_server_ciphers off;\n# Verify live: openssl s_client -connect yourdomain.com:443 -groups X25519MLKEM768`
      : detectedKind === 'JWT Token'
      ? `# Short-Term JWT Quantum Hygiene Guardrails\n1. Enforce access token TTL <= 900s (15 min) + rotating opaque refresh tokens.\n2. Replace static long-lived ES256/RS256 service-to-service tokens with HS512 (256-bit KMS key) or mTLS + X25519MLKEM768.\n3. Track IETF JOSE ML-DSA-65 (FIPS 204) for public asymmetric verification.`
      : `# Drop-in OpenSSH 9.9+ Hybrid Post-Quantum ~/.ssh/config (Safe Git Fallback)\nHost *\n  KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256\n  HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256\n  PubkeyAcceptedAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256\n  IdentitiesOnly yes\n\n# Rotate legacy NIST P-256 key:\n# ssh-keygen -t ed25519 -a 100 -C "pqc-hygiene-2026"`;

  return { detectedKind, grade, findings, patchSnippet };
}
