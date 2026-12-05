/**
 * PipeExit — Client-Side UI Controller & Zero-Server On-Chain USDC/SOL Verifier
 * 100% Read-Only Public RPC Verification — ZERO wallet-connect, ZERO telemetry, ZERO key uploads.
 */
import { PROVIDERS, DEMO_PAYLOADS, analyzeBlastRadius, convertPipedreamToN8n } from "./providers.js";
import { createZipBlob, buildEmergencyKitFiles } from "./zip-builder.js";

const EVM_RECIPIENT = "0xa32816145ddB4c141E635022fE50917f3ec4b978";
const SOL_RECIPIENT = "7dhXhA8b3CPP8oZDK8kF74jPWmHnwK8ykDUNyFZecce4";
const MIN_USDC = 19; // $19 Emergency Incident & n8n Cutover Kit
const MIN_SOL = 0.08;
const ERC20_TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const SOL_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const EVM_CHAINS = {
  base: {
    name: "Base",
    rpcs: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"],
    tokens: {
      "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": { symbol: "USDC", decimals: 6 }
    }
  },
  polygon: {
    name: "Polygon",
    rpcs: ["https://polygon-bor-rpc.publicnode.com"],
    tokens: {
      "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359": { symbol: "USDC", decimals: 6 },
      "0x2791bca1f2de4661ed88a30c99a7a9449aa84174": { symbol: "USDC.e", decimals: 6 },
      "0xc2132d05d31c914a87c6611c10748aeb04b58e8f": { symbol: "USDT", decimals: 6 }
    }
  },
  arbitrum: {
    name: "Arbitrum",
    rpcs: ["https://arbitrum-one-rpc.publicnode.com"],
    tokens: {
      "0xaf88d065e77c8cc2239327c5edb3a432268e5831": { symbol: "USDC", decimals: 6 },
      "0xff970a61a04b1ca14834a43f5de4533ebddb5cc8": { symbol: "USDC.e", decimals: 6 },
      "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9": { symbol: "USDT", decimals: 6 }
    }
  },
  ethereum: {
    name: "Ethereum",
    rpcs: ["https://ethereum-rpc.publicnode.com"],
    tokens: {
      "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": { symbol: "USDC", decimals: 6 },
      "0xdac17f958d2ee523a2206206994597c13d831ec7": { symbol: "USDT", decimals: 6 }
    }
  }
};

const SOL_RPCS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com"
];

const state = {
  selectedProviders: new Set(DEMO_PAYLOADS.saasBilling.providers),
  rawInput: DEMO_PAYLOADS.saasBilling.raw,
  lastAudit: null,
  lastConversion: null,
  kitUnlocked: false
};

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateOutageClock() {
  const el = document.getElementById("outage-elapsed");
  if (!el) return;
  const outageStart = Date.parse("2026-12-04T17:27:00Z");
  const diffMs = Math.max(0, Date.now() - outageStart);
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  el.textContent = `${hrs}h ${String(mins).padStart(2, "0")}m since Dec 4 17:27 UTC outage`;
}

function renderProviderChips() {
  const grid = document.getElementById("provider-grid");
  if (!grid) return;
  grid.innerHTML = PROVIDERS.map((p) => {
    const sel = state.selectedProviders.has(p.id);
    const cls = sel ? `pe-chip selected ${p.authType === "OAUTH_TOKEN" ? "oauth" : ""}` : "pe-chip";
    const tagCls =
      p.authType === "STATIC_KEY"
        ? "tag-static"
        : p.authType === "PAT_WEBHOOK"
        ? "tag-pat"
        : "tag-oauth";
    const tagTxt =
      p.authType === "STATIC_KEY" ? "STATIC" : p.authType === "PAT_WEBHOOK" ? "PAT/WH" : "OAUTH";
    return `<button type="button" class="${cls}" data-provider="${escHtml(p.id)}">
      <span>${escHtml(p.name)}</span>
      <span class="pe-chip-tag ${tagCls}">${tagTxt}</span>
    </button>`;
  }).join("");

  grid.querySelectorAll("[data-provider]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-provider");
      if (state.selectedProviders.has(id)) state.selectedProviders.delete(id);
      else state.selectedProviders.add(id);
      renderProviderChips();
      runAuditAndConvert();
    });
  });
}

function runAuditAndConvert() {
  const textarea = document.getElementById("raw-input");
  state.rawInput = textarea ? textarea.value : state.rawInput;
  const selectedArr = Array.from(state.selectedProviders);

  const audit = analyzeBlastRadius(state.rawInput, selectedArr);
  const conversion = convertPipedreamToN8n(state.rawInput, selectedArr);
  state.lastAudit = audit;
  state.lastConversion = conversion;

  renderAuditResults(audit);
  renderConversionResults(conversion);
}

function renderAuditResults(audit) {
  const gradeEl = document.getElementById("risk-grade");
  const headEl = document.getElementById("risk-headline");
  const subEl = document.getElementById("risk-subline");
  const mCrit = document.getElementById("m-critical");
  const mStatic = document.getElementById("m-static");
  const mOauth = document.getElementById("m-oauth");
  const mHooks = document.getElementById("m-hooks");
  const listEl = document.getElementById("findings-list");

  if (gradeEl) {
    gradeEl.textContent = audit.riskGrade;
    gradeEl.className = `pe-grade grade-${audit.riskGrade}`;
  }
  if (headEl) headEl.textContent = audit.riskHeadline;
  if (subEl) {
    const flags = [];
    if (audit.migrationFlags.usesPerplexity) flags.push("Perplexity Connector Impacted");
    if (audit.migrationFlags.usesRespond) flags.push("Uses $.respond()");
    if (audit.migrationFlags.usesFlowExit) flags.push("Uses $.flow.exit()");
    if (audit.migrationFlags.usesCheckpoint) flags.push("Uses $checkpoint");
    subEl.textContent = `Blast Score ${audit.riskScore}/100 · ${audit.counts.total} provider(s) inventoried${
      flags.length ? " · " + flags.join(" · ") : ""
    }`;
  }
  if (mCrit) mCrit.textContent = String(audit.counts.critical);
  if (mStatic) mStatic.textContent = String(audit.counts.staticKeys);
  if (mOauth) mOauth.textContent = String(audit.counts.oauthTokens);
  if (mHooks) mHooks.textContent = String(audit.counts.pipedreamWebhooks);

  if (!listEl) return;
  if (audit.findings.length === 0) {
    listEl.innerHTML = `<div class="pe-finding"><div class="pe-finding-meta">Select your connected Pipedream providers above or paste a workflow JSON / <code>.env</code> snippet to generate your prioritized key-rotation plan.</div></div>`;
    return;
  }

  listEl.innerHTML = audit.findings
    .map((f, idx) => {
      const authLabel =
        f.effectiveAuth === "STATIC_KEY"
          ? "STATIC API KEY — ROTATE IMMEDIATELY"
          : f.effectiveAuth === "PAT_WEBHOOK"
          ? "PAT / WEBHOOK SECRET — ROTATE TODAY"
          : "OAUTH 2.0 — REVOKE & RE-AUTH";
      return `<div class="pe-finding ${escHtml(f.effectiveSeverity)}">
        <div class="pe-finding-top">
          <div class="pe-finding-title">
            <span class="mono">#${idx + 1}</span>
            <span>${escHtml(f.name)}</span>
            <span class="pe-badge badge-${escHtml(f.effectiveSeverity)}">${escHtml(f.effectiveSeverity)} · ${escHtml(authLabel)}</span>
          </div>
          <a class="pe-btn sm" href="${escHtml(f.revokeUrl)}" target="_blank" rel="noopener noreferrer">Open Revoke Portal ↗</a>
        </div>
        <div class="pe-finding-meta">
          <p><strong>Rotation Action:</strong> ${escHtml(f.rotationSteps)}</p>
          <p><strong>Forensic Log Check (Dec 3–5):</strong> ${escHtml(f.auditLogHint)}</p>
          <p class="pe-reason">Trigger: ${escHtml(f.reasons.join(" | "))}</p>
        </div>
      </div>`;
    })
    .join("");
}

function renderConversionResults(conversion) {
  const codeEl = document.getElementById("n8n-json-output");
  const notesEl = document.getElementById("n8n-notes");
  const countEl = document.getElementById("n8n-node-count");
  if (codeEl) codeEl.textContent = JSON.stringify(conversion.workflow, null, 2);
  if (countEl) countEl.textContent = `${conversion.nodeCount} n8n nodes generated (0 plaintext secrets)`;
  if (notesEl) {
    notesEl.innerHTML = conversion.notes.map((n) => `<li>${escHtml(n)}</li>`).join("");
  }
}

function buildMarkdownChecklist(audit) {
  const lines = [
    `# PipeExit Prioritized Key-Rotation Checklist (${audit.generatedAt})`,
    `Blast-Radius Grade: **${audit.riskGrade}** (${audit.riskScore}/100) — ${audit.riskHeadline}`,
    "",
    "| # | Severity | Provider | Auth Type | Revoke URL | Action |",
    "|---|---|---|---|---|---|"
  ];
  audit.findings.forEach((f, i) => {
    lines.push(
      `| ${i + 1} | ${f.effectiveSeverity} | ${f.name} | ${f.effectiveAuth} | ${f.revokeUrl} | ${f.rotationSteps} |`
    );
  });
  lines.push("", "Generated 100% locally in browser by PipeExit (https://spleyapp.github.io/pipe-exit/).");
  return lines.join("\n");
}

function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function rpcCall(urls, method, params) {
  let lastErr;
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || "RPC error");
      return data.result;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("All public RPC endpoints failed");
}

async function verifyEvmPayment(chainKey, txHash) {
  const cfg = EVM_CHAINS[chainKey];
  if (!cfg) throw new Error("Unsupported EVM chain");
  const cleanHash = txHash.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(cleanHash)) {
    throw new Error("Invalid EVM transaction hash (expected 0x + 64 hex chars).");
  }
  const receipt = await rpcCall(cfg.rpcs, "eth_getTransactionReceipt", [cleanHash]);
  if (!receipt) {
    throw new Error(`Transaction not found on ${cfg.name} yet. Wait ~5s for block confirmation and retry.`);
  }
  if (receipt.status !== "0x1") {
    throw new Error(`Transaction failed/reverted on ${cfg.name} (status=${receipt.status}).`);
  }

  const targetTopic = "0x" + EVM_RECIPIENT.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  let paidUsd = 0;
  let matchedSymbol = "USDC";

  for (const log of receipt.logs || []) {
    const tokenAddr = String(log.address || "").toLowerCase();
    const tokenMeta = cfg.tokens[tokenAddr];
    if (!tokenMeta) continue;
    const topics = (log.topics || []).map((t) => String(t).toLowerCase());
    if (topics[0] !== ERC20_TRANSFER_TOPIC || topics[2] !== targetTopic) continue;
    const rawVal = BigInt(log.data || "0x0");
    const human = Number(rawVal) / 10 ** tokenMeta.decimals;
    if (human > 0) {
      paidUsd += human;
      matchedSymbol = tokenMeta.symbol;
    }
  }

  if (paidUsd < MIN_USDC) {
    throw new Error(
      `Found ${paidUsd.toFixed(2)} ${matchedSymbol} to ${EVM_RECIPIENT} on ${cfg.name}, but minimum is $${MIN_USDC} USDC/USDT.`
    );
  }
  return { chain: cfg.name, amount: `${paidUsd.toFixed(2)} ${matchedSymbol}`, txHash: cleanHash };
}

async function verifySolanaPayment(sig) {
  const cleanSig = sig.trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,96}$/.test(cleanSig)) {
    throw new Error("Invalid Solana transaction signature.");
  }
  const tx = await rpcCall(SOL_RPCS, "getTransaction", [
    cleanSig,
    { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }
  ]);
  if (!tx) throw new Error("Solana transaction not found yet. Wait a few seconds and retry.");
  if (tx.meta?.err) throw new Error("Solana transaction failed on-chain.");

  // Check SPL USDC delta to SOL_RECIPIENT
  const preMap = new Map();
  for (const b of tx.meta?.preTokenBalances || []) {
    if (b.mint === SOL_USDC_MINT && b.owner === SOL_RECIPIENT) {
      preMap.set(b.accountIndex, Number(b.uiTokenAmount?.uiAmount || 0));
    }
  }
  let usdcDelta = 0;
  for (const b of tx.meta?.postTokenBalances || []) {
    if (b.mint === SOL_USDC_MINT && b.owner === SOL_RECIPIENT) {
      const pre = preMap.get(b.accountIndex) || 0;
      const post = Number(b.uiTokenAmount?.uiAmount || 0);
      if (post > pre) usdcDelta += post - pre;
    }
  }
  if (usdcDelta >= MIN_USDC) {
    return { chain: "Solana", amount: `${usdcDelta.toFixed(2)} USDC`, txHash: cleanSig };
  }

  // Fallback check native SOL delta to SOL_RECIPIENT
  const keys = (tx.transaction?.message?.accountKeys || []).map((k) =>
    typeof k === "string" ? k : k.pubkey
  );
  const idx = keys.indexOf(SOL_RECIPIENT);
  let solDelta = 0;
  if (idx >= 0) {
    const preLamports = Number(tx.meta?.preBalances?.[idx] || 0);
    const postLamports = Number(tx.meta?.postBalances?.[idx] || 0);
    solDelta = (postLamports - preLamports) / 1e9;
  }
  if (solDelta >= MIN_SOL) {
    return { chain: "Solana", amount: `${solDelta.toFixed(4)} SOL`, txHash: cleanSig };
  }

  throw new Error(
    `Verified Solana tx did not transfer >= $${MIN_USDC} USDC (or >= ${MIN_SOL} SOL) to ${SOL_RECIPIENT}.`
  );
}

function setVerifyStatus(kind, msg) {
  const box = document.getElementById("verify-status");
  if (!box) return;
  box.className = `pe-status show ${kind}`;
  box.textContent = msg;
}

function triggerEmergencyKitZipDownload() {
  const files = buildEmergencyKitFiles(state.lastAudit, state.lastConversion);
  const blob = createZipBlob(files);
  downloadFile("pipeexit-emergency-kit-v1.zip", blob, "application/zip");
}

function setupUi() {
  // Tabs
  document.querySelectorAll(".pe-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-tab");
      if (target === "kit") {
        document.getElementById("kit-checkout")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      document.querySelectorAll(".pe-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".pe-tab-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`pane-${target}`)?.classList.add("active");
    });
  });

  // Textarea live audit
  const textarea = document.getElementById("raw-input");
  if (textarea) {
    textarea.value = state.rawInput;
    textarea.addEventListener("input", () => runAuditAndConvert());
  }

  // Local File Input (100% browser FileReader — zero upload)
  const fileInput = document.getElementById("local-file-input");
  if (fileInput) {
    fileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      if (textarea) textarea.value = text;
      runAuditAndConvert();
    });
  }

  // Demo loaders
  document.getElementById("demo-saas")?.addEventListener("click", () => {
    state.selectedProviders = new Set(DEMO_PAYLOADS.saasBilling.providers);
    if (textarea) textarea.value = DEMO_PAYLOADS.saasBilling.raw;
    renderProviderChips();
    runAuditAndConvert();
  });
  document.getElementById("demo-perplexity")?.addEventListener("click", () => {
    state.selectedProviders = new Set(DEMO_PAYLOADS.perplexityAgent.providers);
    if (textarea) textarea.value = DEMO_PAYLOADS.perplexityAgent.raw;
    renderProviderChips();
    runAuditAndConvert();
  });
  document.getElementById("clear-all")?.addEventListener("click", () => {
    state.selectedProviders.clear();
    if (textarea) textarea.value = "";
    renderProviderChips();
    runAuditAndConvert();
  });

  // Free checklist copy / download
  document.getElementById("copy-md-btn")?.addEventListener("click", async () => {
    if (!state.lastAudit) return;
    await navigator.clipboard.writeText(buildMarkdownChecklist(state.lastAudit));
    const btn = document.getElementById("copy-md-btn");
    if (btn) {
      const old = btn.textContent;
      btn.textContent = "Copied Markdown ✓";
      setTimeout(() => (btn.textContent = old), 1800);
    }
  });
  document.getElementById("dl-md-btn")?.addEventListener("click", () => {
    if (!state.lastAudit) return;
    downloadFile("pipeexit-rotation-checklist.md", buildMarkdownChecklist(state.lastAudit), "text/markdown;charset=utf-8");
  });

  // n8n JSON copy / download
  document.getElementById("copy-n8n-btn")?.addEventListener("click", async () => {
    if (!state.lastConversion) return;
    await navigator.clipboard.writeText(JSON.stringify(state.lastConversion.workflow, null, 2));
    const btn = document.getElementById("copy-n8n-btn");
    if (btn) {
      const old = btn.textContent;
      btn.textContent = "Copied n8n JSON ✓";
      setTimeout(() => (btn.textContent = old), 1800);
    }
  });
  document.getElementById("dl-n8n-btn")?.addEventListener("click", () => {
    if (!state.lastConversion) return;
    downloadFile(
      "migrated-workflow.n8n.json",
      JSON.stringify(state.lastConversion.workflow, null, 2),
      "application/json;charset=utf-8"
    );
  });

  // Copy wallet buttons
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const val = btn.getAttribute("data-copy");
      if (!val) return;
      await navigator.clipboard.writeText(val);
      const old = btn.textContent;
      btn.textContent = "Copied ✓";
      setTimeout(() => (btn.textContent = old), 1500);
    });
  });

  // On-chain verification button
  document.getElementById("verify-tx-btn")?.addEventListener("click", async () => {
    const chain = document.getElementById("pay-chain")?.value || "base";
    const txHash = document.getElementById("pay-tx-hash")?.value || "";
    if (!txHash.trim()) {
      setVerifyStatus("err", "Paste your Base/Polygon/Arbitrum/ETH tx hash or Solana signature first.");
      return;
    }
    setVerifyStatus("info", `Verifying transaction on ${chain.toUpperCase()} via public RPC (read-only)...`);
    try {
      const res =
        chain === "solana" ? await verifySolanaPayment(txHash) : await verifyEvmPayment(chain, txHash);
      state.kitUnlocked = true;
      setVerifyStatus(
        "ok",
        `VERIFIED ON-CHAIN (${res.chain}: ${res.amount}) — Generating your tailored 12-file pipeexit-emergency-kit-v1.zip now!`
      );
      const dlBtn = document.getElementById("dl-kit-zip-btn");
      if (dlBtn) dlBtn.style.display = "inline-flex";
      triggerEmergencyKitZipDownload();
    } catch (err) {
      setVerifyStatus("err", `Verification failed: ${err.message}`);
    }
  });

  document.getElementById("dl-kit-zip-btn")?.addEventListener("click", () => {
    if (state.kitUnlocked) triggerEmergencyKitZipDownload();
  });

  updateOutageClock();
  setInterval(updateOutageClock, 30000);
  renderProviderChips();
  runAuditAndConvert();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", setupUi);
}
