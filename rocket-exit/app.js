/**
 * RocketExit Frontend Controller + Zero-Server Browser On-Chain USDC/SOL Verifier.
 * Verifies Base / Polygon / Arbitrum USDC Transfer logs directly via CORS-* PublicNode RPCs
 * and Solana SOL/SPL USDC directly via mainnet RPC, then builds & downloads the personalized PKZIP in-browser!
 */

import { auditRocketExport, DEMO_PRESETS } from "./auditor.js";
import { buildEscapeKitFiles, buildZipBytes } from "./zip-builder.js";

const KIT_PRICE_USD = 19;
const EVM_RECIPIENT = "0xa32816145ddB4c141E635022fE50917f3ec4b978";
const SOL_RECIPIENT = "7dhXhA8b3CPP8oZDK8kF74jPWmHnwK8ykDUNyFZecce4";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const SOL_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const CHAINS = {
  base: {
    name: "Base",
    recipient: EVM_RECIPIENT,
    rpcs: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"],
    tokens: {
      "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": {
        symbol: "USDC",
        decimals: 6,
        address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      },
    },
    explorer: "https://basescan.org/tx/",
  },
  polygon: {
    name: "Polygon",
    recipient: EVM_RECIPIENT,
    rpcs: ["https://polygon-bor-rpc.publicnode.com", "https://polygon-rpc.com"],
    tokens: {
      "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359": {
        symbol: "USDC",
        decimals: 6,
        address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      },
      "0x2791bca1f2de4661ed88a30c99a7a9449aa84174": {
        symbol: "USDC.e",
        decimals: 6,
        address: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
      },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  arbitrum: {
    name: "Arbitrum",
    recipient: EVM_RECIPIENT,
    rpcs: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com"],
    tokens: {
      "0xaf88d065e77c8cc2239327c5edb3a432268e5831": {
        symbol: "USDC",
        decimals: 6,
        address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  solana: {
    name: "Solana",
    recipient: SOL_RECIPIENT,
    rpcs: ["https://api.mainnet-beta.solana.com"],
    explorer: "https://solscan.io/tx/",
  },
};

let currentAudit = null;
let droppedFileNames = [];
let selectedChain = "base";
let solSpotUsd = null;

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// --- Live Countdown to Dec 31, 2026 23:59:59 UTC ---
const SHUTDOWN_TS = Date.UTC(2026, 11, 31, 23, 59, 59);
function updateCountdown() {
  const el = document.getElementById("countdown-pill");
  if (!el) return;
  const diff = Math.max(0, SHUTDOWN_TS - Date.now());
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  el.textContent = `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}
updateCountdown();
setInterval(updateCountdown, 1000);

// --- Auditor UI ---
const inputPkg = document.getElementById("input-pkg");
const inputEnv = document.getElementById("input-env");
const inputDomain = document.getElementById("input-domain");
const inputHasRouting = document.getElementById("input-has-routing");
const resultsEl = document.getElementById("audit-results");
const hostMatrixEl = document.getElementById("host-matrix");
const freePreviewEl = document.getElementById("free-config-preview");
const droppedStatusEl = document.getElementById("dropped-files-status");

function renderHosts(recommendations) {
  hostMatrixEl.innerHTML = recommendations
    .map(
      (h, idx) => `
      <article class="card host-card ${idx === 0 ? "host-best" : ""}">
        <div>
          <div class="host-top">
            <span class="badge-cyan" style="margin:0;">${esc(h.badge)}</span>
            <span class="mono small" style="color:#6ee7b7;">${esc(h.monthlyUsd)}</span>
          </div>
          <h3>${esc(h.name)}</h3>
          <p class="small muted">${esc(h.why)}</p>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
          <span class="mono small muted">Fit: ${h.fitScore}/100</span>
          <a href="${esc(h.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-xs">Open Host &rarr;</a>
        </div>
      </article>
    `
    )
    .join("");
}

function renderAudit(audit) {
  currentAudit = audit;
  renderHosts(audit.recommendations);

  // Update free sample vercel.json preview
  const kitFiles = buildEscapeKitFiles(audit);
  const vercelPreview = kitFiles.find((f) => f.name.endsWith("vercel.json"))?.content || "";
  freePreviewEl.textContent = vercelPreview.trim();

  const findingsHtml =
    audit.findings.length > 0
      ? audit.findings
          .map(
            (f) => `
          <div class="finding finding-${esc(f.severity)}">
            <div class="finding-head">
              <span>${esc(f.title)}</span>
              <span class="sev-pill">${esc(f.severity)} (+${f.points})</span>
            </div>
            <div class="small muted">${esc(f.detail)}</div>
            <div class="small" style="margin-top:5px;color:#a7f3d0;"><strong>Fix:</strong> ${esc(f.fix)}</div>
          </div>
        `
          )
          .join("")
      : `<div class="finding" style="border-left-color:var(--emerald);"><strong>Clean Export!</strong> No Rocket.new lock-in URLs or exposed client secrets found. Ready to deploy on ${esc(
          audit.recommendations[0].name
        )}.</div>`;

  resultsEl.classList.remove("hidden");
  resultsEl.innerHTML = `
    <div class="summary-bar">
      <div class="grade-box grade-${esc(audit.grade)}">
        <div style="font-size:26px;line-height:1;">${esc(audit.grade)}</div>
        <div class="small">RISK ${audit.riskScore}/100</div>
      </div>
      <div>
        <div class="mono small" style="color:var(--amber);font-weight:700;">${esc(audit.verdict)}</div>
        <div style="font-weight:700;font-size:15px;">
          ${esc(audit.projectName)} &bull; ${esc(audit.framework)} (output: <code>${esc(audit.outputDir)}</code>)
        </div>
        <div class="small muted">
          Best Target Host: <strong style="color:#6ee7b7;">${esc(audit.recommendations[0].name)} (${esc(
            audit.recommendations[0].monthlyUsd
          )})</strong> &bull; ${audit.findings.length} migration issue${audit.findings.length === 1 ? "" : "s"} flagged
        </div>
      </div>
      <div>
        <a href="#kit" class="btn btn-amber btn-sm">Download Tailored $19 Kit &darr;</a>
      </div>
    </div>
    ${findingsHtml}
  `;
}

function runAuditNow() {
  const res = auditRocketExport({
    packageJsonText: inputPkg.value,
    envAndConfigText: inputEnv.value,
    customDomain: inputDomain.value,
    hasRoutingConfig: inputHasRouting.checked,
    droppedFileNames,
  });
  renderAudit(res);
}

function loadDemo(key) {
  const preset = DEMO_PRESETS[key];
  if (!preset) return;
  droppedFileNames = [];
  droppedStatusEl.textContent = `Loaded preset: ${preset.label}`;
  inputPkg.value = preset.packageJson;
  inputEnv.value = preset.envAndConfig;
  inputDomain.value = preset.customDomain;
  inputHasRouting.checked = preset.hasRoutingConfig;
  runAuditNow();
}

document.getElementById("load-demo-vite").addEventListener("click", () => loadDemo("viteSupabase"));
document.getElementById("load-demo-next").addEventListener("click", () => loadDemo("nextFirebase"));
document.getElementById("hero-demo-btn").addEventListener("click", () => {
  loadDemo("viteSupabase");
  document.getElementById("auditor").scrollIntoView({ behavior: "smooth" });
});
document.getElementById("audit-form").addEventListener("submit", (e) => {
  e.preventDefault();
  runAuditNow();
});

// --- Local Multi-File Drag & Drop (Zero Upload) ---
async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (files.length === 0) return;
  droppedFileNames = files.map((f) => f.name);
  let envAppend = "";

  for (const f of files.slice(0, 15)) {
    const lower = f.name.toLowerCase();
    if (lower.endsWith("package.json")) {
      inputPkg.value = await f.text();
    } else if (/\.(env|example|html|js|ts|tsx|jsx|toml|json|txt)$/i.test(lower) && f.size < 250_000) {
      const txt = await f.text();
      envAppend += `\n# --- ${f.name} ---\n${txt.slice(0, 12_000)}\n`;
    }
  }
  if (envAppend.trim()) {
    inputEnv.value = envAppend.trim();
  }
  droppedStatusEl.textContent = `Loaded ${files.length} local file(s): ${droppedFileNames.join(", ")}`;
  runAuditNow();
}

const dropzone = document.getElementById("dropzone");
const filePicker = document.getElementById("file-picker");
dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  handleFiles(e.dataTransfer?.files);
});
filePicker.addEventListener("change", (e) => handleFiles(e.target.files));

// --- Zero-Server On-Chain USDC & SOL Verification ---
const railBox = document.getElementById("rail-instructions");
const txInput = document.getElementById("tx-hash-input");
const txBtn = document.getElementById("verify-tx-btn");
const feedbackEl = document.getElementById("verify-feedback");

async function fetchSolPrice() {
  if (solSpotUsd) return solSpotUsd;
  try {
    const r = await fetch("https://coins.llama.fi/prices/current/coingecko:solana");
    const d = await r.json();
    const p = d?.coins?.["coingecko:solana"]?.price;
    if (typeof p === "number" && p > 0) solSpotUsd = p;
  } catch {
    // non-fatal
  }
  return solSpotUsd;
}

function renderRailBox() {
  const cfg = CHAINS[selectedChain];
  txInput.placeholder = selectedChain === "solana" ? "Base58 Solana tx signature..." : "0x...";
  const solHint =
    selectedChain === "solana" && solSpotUsd
      ? ` or <strong>~${(KIT_PRICE_USD / solSpotUsd).toFixed(4)} SOL</strong> (spot $${solSpotUsd.toFixed(2)})`
      : "";
  const tokenInfo =
    selectedChain === "solana"
      ? `SPL USDC Mint: <code>${SOL_USDC_MINT}</code>`
      : Object.values(cfg.tokens)
          .map((t) => `${t.symbol}: <code>${t.address}</code>`)
          .join("<br/>");

  railBox.innerHTML = `
    <div>Send <strong>$${KIT_PRICE_USD}.00 ${selectedChain === "solana" ? "SPL USDC" : `${cfg.name} USDC`}</strong>${solHint} to:</div>
    <div class="addr-row mono">
      <span>${esc(cfg.recipient)}</span>
      <button type="button" class="btn btn-ghost btn-xs" id="copy-addr-btn">Copy</button>
    </div>
    <div class="small muted">${tokenInfo}</div>
  `;

  railBox.querySelector("#copy-addr-btn").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(cfg.recipient);
      e.target.textContent = "Copied!";
      setTimeout(() => (e.target.textContent = "Copy"), 1400);
    } catch {}
  });
}

document.querySelectorAll("[data-chain]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    selectedChain = btn.dataset.chain;
    document.querySelectorAll("[data-chain]").forEach((b) => b.classList.toggle("active", b === btn));
    if (selectedChain === "solana") await fetchSolPrice();
    renderRailBox();
  });
});

async function rpcCall(urls, method, params) {
  let lastErr;
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data.error) {
        lastErr = new Error(data.error.message || "RPC error");
        continue;
      }
      return data.result;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("All public RPCs failed");
}

async function verifyEvmTx(chainKey, txHash) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    throw new Error("Invalid EVM transaction hash format (expected 0x + 64 hex chars).");
  }
  const cfg = CHAINS[chainKey];
  const receipt = await rpcCall(cfg.rpcs, "eth_getTransactionReceipt", [txHash]);
  if (!receipt) throw new Error(`Transaction not found on ${cfg.name} (pending or wrong network).`);
  if (receipt.status !== "0x1") throw new Error("Transaction reverted/failed on-chain.");

  const targetLower = cfg.recipient.toLowerCase();
  let matchedUsd = 0;
  let matchedSymbol = "USDC";

  for (const log of receipt.logs || []) {
    if (!Array.isArray(log.topics) || log.topics.length < 3) continue;
    if (String(log.topics[0]).toLowerCase() !== TRANSFER_TOPIC) continue;
    const to = "0x" + String(log.topics[2]).toLowerCase().slice(26);
    if (to !== targetLower) continue;
    const tokenMeta = cfg.tokens[String(log.address).toLowerCase()];
    if (!tokenMeta) continue;
    const raw = BigInt(!log.data || log.data === "0x" ? "0x0" : log.data);
    const usd = Number(raw) / 10 ** tokenMeta.decimals;
    if (usd > matchedUsd) {
      matchedUsd = usd;
      matchedSymbol = tokenMeta.symbol;
    }
  }

  if (matchedUsd < KIT_PRICE_USD) {
    throw new Error(
      matchedUsd > 0
        ? `Insufficient ${matchedSymbol} amount: received $${matchedUsd.toFixed(2)}, need >= $${KIT_PRICE_USD}.00.`
        : `No qualifying ${cfg.name} USDC transfer to ${cfg.recipient} found in tx.`
    );
  }
  return { chain: cfg.name, txHash, amountUsd: matchedUsd.toFixed(2), token: matchedSymbol };
}

async function verifySolanaTx(signature) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,96}$/.test(signature)) {
    throw new Error("Invalid Solana transaction signature format.");
  }
  const tx = await rpcCall(CHAINS.solana.rpcs, "getTransaction", [
    signature,
    { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
  ]);
  if (!tx || !tx.meta) throw new Error("Solana transaction not found or not yet confirmed.");
  if (tx.meta.err !== null) throw new Error("Solana transaction failed on-chain.");

  // 1. Check SPL USDC delta
  const preMap = new Map();
  for (const b of tx.meta.preTokenBalances || []) {
    if (b.mint === SOL_USDC_MINT && b.owner === SOL_RECIPIENT) {
      preMap.set(b.accountIndex, BigInt(b.uiTokenAmount?.amount || "0"));
    }
  }
  let usdcRaw = 0n;
  for (const b of tx.meta.postTokenBalances || []) {
    if (b.mint === SOL_USDC_MINT && b.owner === SOL_RECIPIENT) {
      const post = BigInt(b.uiTokenAmount?.amount || "0");
      const pre = preMap.get(b.accountIndex) ?? 0n;
      if (post > pre) usdcRaw += post - pre;
    }
  }
  const usdcUsd = Number(usdcRaw) / 1e6;
  if (usdcUsd >= KIT_PRICE_USD) {
    return { chain: "Solana", txHash: signature, amountUsd: usdcUsd.toFixed(2), token: "SPL USDC" };
  }

  // 2. Check native SOL lamports delta
  const keys = (tx.transaction?.message?.accountKeys || []).map((k) =>
    typeof k === "string" ? k : k.pubkey
  );
  const idx = keys.indexOf(SOL_RECIPIENT);
  if (idx >= 0) {
    const delta = BigInt(tx.meta.postBalances?.[idx] ?? 0) - BigInt(tx.meta.preBalances?.[idx] ?? 0);
    if (delta > 0n) {
      const sol = Number(delta) / 1e9;
      const spot = await fetchSolPrice();
      if (spot && sol * spot >= KIT_PRICE_USD * 0.97) {
        return { chain: "Solana", txHash: signature, amountUsd: (sol * spot).toFixed(2), token: "SOL" };
      }
      throw new Error(`Received ${sol.toFixed(4)} SOL — below $${KIT_PRICE_USD}.00 at current spot.`);
    }
  }
  throw new Error(`No qualifying SOL or SPL USDC transfer to ${SOL_RECIPIENT} found.`);
}

function triggerZipDownload(audit, receiptInfo) {
  const files = buildEscapeKitFiles(audit, receiptInfo);
  const bytes = buildZipBytes(files);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${audit.projectName || "rocket-app"}-escape-kit.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

document.getElementById("verify-tx-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const txHash = txInput.value.trim();
  txBtn.disabled = true;
  txBtn.textContent = "Verifying on-chain...";
  feedbackEl.innerHTML = "";

  try {
    const receiptInfo =
      selectedChain === "solana"
        ? await verifySolanaTx(txHash)
        : await verifyEvmTx(selectedChain, txHash);
    const audit = currentAudit || auditRocketExport(DEMO_PRESETS.viteSupabase);
    triggerZipDownload(audit, receiptInfo);
    feedbackEl.innerHTML = `
      <div class="msg-box msg-ok">
        <strong>Verified $${esc(receiptInfo.amountUsd)} ${esc(receiptInfo.token)} on ${esc(
          receiptInfo.chain
        )}!</strong><br/>
        Your tailored 13-file Escape Kit ZIP is downloading now.
        <button type="button" class="btn btn-ghost btn-xs" id="redownload-btn" style="margin-left:8px;">Download Again</button>
      </div>
    `;
    feedbackEl.querySelector("#redownload-btn").addEventListener("click", () =>
      triggerZipDownload(audit, receiptInfo)
    );
  } catch (err) {
    feedbackEl.innerHTML = `<div class="msg-box msg-err">${esc(err.message)}</div>`;
  } finally {
    txBtn.disabled = false;
    txBtn.textContent = "Verify & Download ZIP";
  }
});

// Boot with Demo #1 pre-loaded so first-time visitors immediately see live audit value!
renderRailBox();
loadDemo("viteSupabase");
