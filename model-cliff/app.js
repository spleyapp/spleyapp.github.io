/**
 * ModelCliff Browser Controller (Pure ESM, Zero External CDNs)
 * Connects live triple-cliff countdowns, 100% browser-local scanner + drag/drop,
 * monthly cost & Jan-6 TTS replacement estimator, Peek-Inside-Kit viewer, and
 * non-custodial mainnet payment verifier unlocking pure-JS PKZIP downloads.
 */

import {
  CLIFF_DATES,
  DEMO_SAAS_VOICE_CHAT,
  DEMO_PYTHON_AGENT_FLEET,
  auditModelCliffCode,
  computeCostAndTtsDelta,
} from "./auditor.js";
import { KIT_PREVIEWS, generateMigrationKitZip } from "./zip-builder.js";
import {
  EVM_WALLET,
  SOL_WALLET,
  EVM_CHAINS,
  verifyEvmUsdcTx,
  verifySolanaTx,
  sendEvmUsdcWithWallet,
} from "./pay-verify.js";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

let state = {
  files: null, // array of {name, content} when dropped via File API
  lastReport: null,
  tier: "solo",
  amountUsd: 19,
  chain: "base",
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* 1. Live Ticking Triple-Cliff Countdowns */
function formatCountdown(isoUtc) {
  const diff = Date.parse(isoUtc) - Date.now();
  if (diff <= 0) return "CUTOFF HIT";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return `${days}d ${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

function updateCountdowns() {
  const pairs = [
    ["#cd-dec11", CLIFF_DATES.dec11.dateUtc],
    ["#cd-dec15", CLIFF_DATES.dec15.dateUtc],
    ["#cd-jan6", CLIFF_DATES.jan6.dateUtc],
    ["#cd-jan14", CLIFF_DATES.jan14.dateUtc],
  ];
  for (const [sel, iso] of pairs) {
    const el = $(sel);
    if (el) el.textContent = formatCountdown(iso);
  }
}

/* 2. Scanner Execution & Rendering */
function renderAuditReport(report) {
  state.lastReport = report;
  const badge = $("#grade-badge");
  const title = $("#grade-title");
  const meta = $("#grade-meta");
  const chips = $("#flag-chips");
  const list = $("#findings-list");

  badge.className = `grade-badge grade-${report.grade}`;
  badge.textContent = report.grade;

  if (report.totalFindings === 0) {
    title.textContent = "Clean Scan — 0 Breaking OpenAI/Gemini Cliffs Detected";
    meta.textContent = `Scanned ${report.scannedFiles} file(s) locally (Score: ${report.score}/100).`;
    chips.innerHTML = `<span class="pill pill-mint">&#x2713; No dying model IDs or /v1/audio/speech REST calls matched</span>`;
    list.innerHTML = `<div class="finding-item" style="border-left-color:var(--mint);">
      <p class="finding-issue" style="margin:0;">Paste your production <code>.env</code>, <code>openai.ts</code>, or <code>llm_router.py</code> above &mdash; or click one of the demo buttons to test all 3 cliffs.</p>
    </div>`;
    return;
  }

  const earliest = report.earliestCliffDays !== null ? `${report.earliestCliffDays} days until earliest hard cutoff` : "";
  title.textContent = `${report.totalFindings} Breaking Cliff Issue${report.totalFindings === 1 ? "" : "s"} Found (Score ${report.score}/100)`;
  meta.textContent = `Models: ${report.modelsDetected.join(", ") || "endpoint/schema hit"} • ${earliest}`;

  const chipItems = [];
  if (report.cliffsHit.includes("dec11")) chipItems.push(`<span class="pill pill-crit">DEC 11 gpt-5/o3 HIT</span>`);
  if (report.cliffsHit.includes("dec15")) chipItems.push(`<span class="pill pill-cyan">DEC 15 gemini-4-argon</span>`);
  if (report.cliffsHit.includes("jan6")) chipItems.push(`<span class="pill pill-crit">JAN 6 /v1/audio/speech DEATH</span>`);
  if (report.cliffsHit.includes("jan14")) chipItems.push(`<span class="pill pill-warn">JAN 14 gpt-4o/4.1 CUTOFF</span>`);
  if (report.flags.hasTempToolsBreak) chipItems.push(`<span class="pill pill-crit">gpt-6-luna temperature+tools BREAK</span>`);
  if (report.flags.hasFlexTierBreak) chipItems.push(`<span class="pill pill-warn">Flex Tier Killed</span>`);
  if (report.flags.hasFineTuneBreak) chipItems.push(`<span class="pill pill-warn">ft:* Fine-Tune Cutoff</span>`);
  if (report.flags.hasProResponsesBreak) chipItems.push(`<span class="pill pill-crit">-pro Needs Responses API</span>`);
  chips.innerHTML = chipItems.join("");

  list.innerHTML = report.findings
    .map((f) => {
      const sevClass = f.severity === "HIGH" ? "sev-HIGH" : "sev-CRITICAL";
      const pillClass = f.severity === "HIGH" ? "pill-warn" : "pill-crit";
      return `<div class="finding-item ${sevClass}">
        <div class="finding-top">
          <span class="finding-match">${escapeHtml(f.matched)} <span style="color:var(--muted);font-weight:400;">(${escapeHtml(f.file)}:${f.line})</span></span>
          <span class="pill ${pillClass}">${escapeHtml(f.cliffDate)} &bull; ${f.daysLeft}d</span>
        </div>
        <p class="finding-issue">${escapeHtml(f.issue)}</p>
        <p class="finding-fix">&rarr; Fix: ${escapeHtml(f.replacement)}</p>
      </div>`;
    })
    .join("");
}

function runScan() {
  const text = $("#code-input").value;
  const input = state.files && state.files.length > 0 ? state.files : text;
  const report = auditModelCliffCode(input);
  renderAuditReport(report);
}

/* 3. Drag & Drop Multi-File Local Reader */
async function handleLocalFiles(fileList) {
  const arr = Array.from(fileList || []).slice(0, 25);
  if (arr.length === 0) return;
  const loaded = [];
  for (const f of arr) {
    if (f.size > 1_000_000) continue;
    const content = await f.text();
    loaded.push({ name: f.name, content });
  }
  if (loaded.length === 0) return;
  state.files = loaded;
  $("#code-input").value = loaded
    .map((f) => `// ===== FILE: ${f.name} =====\n${f.content}`)
    .join("\n\n");
  $("#scan-source-label").textContent = `Loaded ${loaded.length} local file(s) in browser RAM (zero upload)`;
  runScan();
}

/* 4. Cost & TTS Delta Estimator */
function updateEstimator() {
  const chatM = Number($("#slider-chat").value || 0);
  const ttsM = Number($("#slider-tts").value || 0);
  const usingFlex = Boolean($("#toggle-flex").checked);

  $("#val-chat").textContent = `${chatM}M tokens/mo`;
  $("#val-tts").textContent = `${ttsM}M chars/mo`;

  const est = computeCostAndTtsDelta({
    monthlyChatTokensM: chatM,
    monthlyTtsCharsM: ttsM,
    usingFlexTier: usingFlex,
  });

  $("#kpi-unpatched").textContent = `$${est.chat.gpt6LunaUnpatchedMonthlyUsd.toLocaleString()}/mo`;
  $("#kpi-patched").textContent = `$${est.chat.gpt6LunaWithMiddlewareMonthlyUsd.toLocaleString()}/mo`;
  $("#kpi-chat-saved").textContent = `Saves $${est.chat.monthlyReasoningBlowupSavedUsd.toLocaleString()}/mo via reasoning_effort:"none"`;

  $("#kpi-realtime").textContent = `$${est.tts.openaiRealtimeWsMonthlyUsd.toLocaleString()}/mo`;
  $("#kpi-tts-alt").textContent = `$${est.tts.elevenLabsFlashMonthlyUsd.toLocaleString()} / $${est.tts.kokoroFastApiSelfHostedMonthlyUsd.toLocaleString()}/mo`;
  $("#kpi-tts-saved").textContent = `Saves $${est.tts.monthlySavedVsRealtimeWsWithElevenLabsUsd.toLocaleString()}/mo vs Realtime WS (ElevenLabs / Kokoro)`;
}

/* 5. Peek-Inside-Kit Preview Tabs */
function showKitPreview(key) {
  const codeEl = $("#preview-code");
  codeEl.textContent = KIT_PREVIEWS[key] || "";
  $$("[data-preview]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preview === key);
  });
}

/* 6. Checkout State & Verification */
function renderCheckoutState() {
  $$(".tier-card").forEach((el) => {
    el.classList.toggle("selected", el.dataset.tier === state.tier);
  });
  $$("[data-chain]").forEach((el) => {
    el.classList.toggle("active", el.dataset.chain === state.chain);
  });

  const isSol = state.chain === "solana";
  const addr = isSol ? SOL_WALLET : EVM_WALLET;
  const chainLabel = isSol ? "Solana Mainnet (SOL or SPL USDC)" : EVM_CHAINS[state.chain]?.name || "Base Mainnet";
  const tokenLabel = isSol ? `$${state.amountUsd} SOL or USDC` : `$${state.amountUsd} USDC`;

  $("#wallet-addr").textContent = addr;
  $("#pay-instruction").innerHTML = `Send <strong>${escapeHtml(tokenLabel)}</strong> on <strong>${escapeHtml(chainLabel)}</strong> to:`;
  $("#btn-metamask").style.display = isSol ? "none" : "inline-flex";
}

function setVerifyStatus(kind, msg) {
  const box = $("#verify-status");
  box.className = `verify-status show ${kind}`;
  box.textContent = msg;
}

function triggerKitDownload() {
  const report = state.lastReport || auditModelCliffCode($("#code-input").value);
  const zip = generateMigrationKitZip(report, state.tier);
  const blob = new Blob([zip.bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zip.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15_000);
  return zip.filename;
}

async function handleVerifyClick() {
  const txHash = $("#tx-hash-input").value.trim();
  if (!txHash) {
    setVerifyStatus("err", "Please paste your confirmed transaction hash or Solana signature first.");
    return;
  }
  setVerifyStatus("info", "Verifying finalized transfer against public mainnet RPC...");
  const result =
    state.chain === "solana"
      ? await verifySolanaTx({ signature: txHash, minAmountUsd: state.amountUsd })
      : await verifyEvmUsdcTx({ chain: state.chain, txHash, minAmountUsd: state.amountUsd });

  if (!result.ok) {
    setVerifyStatus("err", result.error);
    return;
  }

  const filename = triggerKitDownload();
  setVerifyStatus(
    "ok",
    `Verified $${result.amountUsd.toFixed(2)} ${result.token} on ${result.chain}! Downloading ${filename} now (10 files + your tailored AUDIT-REPORT.json).`
  );
}

/* Boot */
function init() {
  updateCountdowns();
  setInterval(updateCountdowns, 1000);

  // Preload SaaS Voice + Chat demo so first paint immediately shows all 3 cliffs live!
  $("#code-input").value = DEMO_SAAS_VOICE_CHAT;
  runScan();
  updateEstimator();
  showKitPreview("tsMiddleware");
  renderCheckoutState();

  $("#btn-run-scan").addEventListener("click", () => {
    state.files = null;
    runScan();
  });

  $("#code-input").addEventListener("input", () => {
    state.files = null;
    $("#scan-source-label").textContent = "Local RAM only • Zero network calls";
  });

  $("#btn-demo-saas").addEventListener("click", () => {
    state.files = null;
    $("#code-input").value = DEMO_SAAS_VOICE_CHAT;
    $("#scan-source-label").textContent = "Loaded SaaS Voice + Chat Demo (All 3 Cliffs)";
    runScan();
  });

  $("#btn-demo-py").addEventListener("click", () => {
    state.files = null;
    $("#code-input").value = DEMO_PYTHON_AGENT_FLEET;
    $("#scan-source-label").textContent = "Loaded Python Agent Fleet + Fine-Tune + Gemini Demo";
    runScan();
  });

  $("#btn-clear").addEventListener("click", () => {
    state.files = null;
    $("#code-input").value = "";
    runScan();
  });

  $("#btn-copy-json").addEventListener("click", async () => {
    const json = JSON.stringify(state.lastReport || {}, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      $("#btn-copy-json").textContent = "Copied JSON!";
      setTimeout(() => ($("#btn-copy-json").textContent = "Copy Audit JSON"), 1600);
    } catch {
      $("#btn-copy-json").textContent = "Copy failed";
    }
  });

  // Dropzone wiring
  const dz = $("#dropzone");
  const picker = $("#file-picker");
  dz.addEventListener("click", () => picker.click());
  dz.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      picker.click();
    }
  });
  dz.addEventListener("dragover", (e) => {
    e.preventDefault();
    dz.classList.add("dragover");
  });
  dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
  dz.addEventListener("drop", (e) => {
    e.preventDefault();
    dz.classList.remove("dragover");
    handleLocalFiles(e.dataTransfer?.files);
  });
  picker.addEventListener("change", (e) => handleLocalFiles(e.target.files));

  // Estimator controls
  $("#slider-chat").addEventListener("input", updateEstimator);
  $("#slider-tts").addEventListener("input", updateEstimator);
  $("#toggle-flex").addEventListener("change", updateEstimator);

  // Peek-Inside-Kit tabs
  $$("[data-preview]").forEach((btn) => {
    btn.addEventListener("click", () => showKitPreview(btn.dataset.preview));
  });

  // Tier selector
  $$(".tier-card").forEach((card) => {
    const pick = () => {
      state.tier = card.dataset.tier;
      state.amountUsd = Number(card.dataset.usd);
      renderCheckoutState();
    };
    card.addEventListener("click", pick);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
  });

  // Chain tabs
  $$("[data-chain]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.chain = btn.dataset.chain;
      renderCheckoutState();
    });
  });

  // Copy wallet
  $("#btn-copy-wallet").addEventListener("click", async () => {
    const addr = $("#wallet-addr").textContent;
    try {
      await navigator.clipboard.writeText(addr);
      $("#btn-copy-wallet").textContent = "Copied!";
      setTimeout(() => ($("#btn-copy-wallet").textContent = "Copy Address"), 1500);
    } catch {
      $("#btn-copy-wallet").textContent = "Select & Copy";
    }
  });

  // 1-Click MetaMask USDC transfer
  $("#btn-metamask").addEventListener("click", async () => {
    try {
      setVerifyStatus("info", `Requesting $${state.amountUsd} USDC transfer in wallet...`);
      const txHash = await sendEvmUsdcWithWallet({
        chain: state.chain,
        amountUsd: state.amountUsd,
      });
      $("#tx-hash-input").value = txHash;
      setVerifyStatus("info", `Tx broadcast (${txHash.slice(0, 14)}...). Wait ~5s for confirmation then click Verify & Unlock ZIP.`);
    } catch (err) {
      setVerifyStatus("err", err.message || "Wallet transfer cancelled.");
    }
  });

  $("#btn-verify-tx").addEventListener("click", handleVerifyClick);
}

init();
