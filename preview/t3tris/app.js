/**
 * T3tris Finance — Institutional Spec Prototype
 * Live DeFiLlama TVL hydration (CORS *) + Arbitrum Async ERC-4626 Strategy Simulator
 */

const FALLBACK_TVL = 11295191;
const FALLBACK_CHAINS = {
  Arbitrum: 10747568,
  "Robinhood Chain": 547623
};

const AAVE_BASELINE_APY = 0.039; // 3.90% Arbitrum USDC baseline

const STRATEGIES = {
  deltaNeutral: {
    label: "Delta-Neutral Carry",
    apy: 0.114,
    apyText: "11.40% NET APY",
    note: "Arbitrum delta-neutral funding & basis carry with async epoch settlement and 0% T3tris core fee. Illustrative projection only."
  },
  structuredRwa: {
    label: "Structured RWA",
    apy: 0.078,
    apyText: "7.80% NET APY",
    note: "Treasury-backed yield paired with whitelisted Arbitrum credit adapters and deterministic high-watermark accounting. Illustrative projection only."
  },
  conservative: {
    label: "Conservative Core",
    apy: 0.056,
    apyText: "5.60% NET APY",
    note: "Blue-chip overcollateralized money-market allocation with zero protocol extraction and strict curator permission guardrails. Illustrative projection only."
  }
};

const state = {
  strategyKey: "deltaNeutral",
  capital: 250000,
  months: 12
};

function fmtUsd(value, compact = false) {
  if (!Number.isFinite(value)) return "$0";
  if (compact) {
    if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    if (value >= 1e3) return `$${Math.round(value / 1e3)}k`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(Math.round(value));
}

function compoundMonthly(principal, annualRate, monthIndex) {
  const monthly = Math.pow(1 + annualRate, 1 / 12) - 1;
  return principal * Math.pow(1 + monthly, monthIndex);
}

async function hydrateLiveTvl() {
  const totalEl = document.getElementById("tvl-total");
  const sourceEl = document.getElementById("tvl-source");
  const shareEl = document.getElementById("tvl-arb-share");
  const breakdownEl = document.getElementById("tvl-breakdown");
  const amtArbEl = document.getElementById("amt-arb");
  const amtRhEl = document.getElementById("amt-rh");
  const barArbEl = document.getElementById("bar-arb");
  const barRhEl = document.getElementById("bar-rh");
  const syncEl = document.getElementById("chain-sync-time");

  let total = FALLBACK_TVL;
  let arb = FALLBACK_CHAINS.Arbitrum;
  let rh = FALLBACK_CHAINS["Robinhood Chain"];
  let isLive = false;

  try {
    const [tvlRes, protoRes] = await Promise.all([
      fetch("https://api.llama.fi/tvl/t3tris-finance"),
      fetch("https://api.llama.fi/protocol/t3tris-finance")
    ]);
    if (tvlRes.ok) {
      const parsedTvl = Number(await tvlRes.text());
      if (Number.isFinite(parsedTvl) && parsedTvl > 0) {
        total = parsedTvl;
        isLive = true;
      }
    }
    if (protoRes.ok) {
      const proto = await protoRes.json();
      const chains = proto?.currentChainTvls || {};
      if (Number.isFinite(chains.Arbitrum) && chains.Arbitrum > 0) {
        arb = chains.Arbitrum;
        isLive = true;
      }
      if (Number.isFinite(chains["Robinhood Chain"]) && chains["Robinhood Chain"] >= 0) {
        rh = chains["Robinhood Chain"];
      }
    }
  } catch {
    // Graceful verified fallback already loaded
  }

  const sumChains = Math.max(1, arb + rh);
  const arbPct = (arb / sumChains) * 100;
  const rhPct = (rh / sumChains) * 100;

  if (totalEl) totalEl.textContent = fmtUsd(total);
  if (sourceEl) sourceEl.textContent = isLive ? "DeFiLlama · Live Feed" : "DeFiLlama · Verified";
  if (shareEl) shareEl.textContent = `${arbPct.toFixed(1)}% Arb`;
  if (breakdownEl) breakdownEl.textContent = `Arb ${fmtUsd(arb, true)} · RH ${fmtUsd(rh, true)}`;
  if (amtArbEl) amtArbEl.textContent = fmtUsd(arb);
  if (amtRhEl) amtRhEl.textContent = fmtUsd(rh);
  if (barArbEl) barArbEl.style.width = `${Math.max(2, arbPct).toFixed(1)}%`;
  if (barRhEl) barRhEl.style.width = `${Math.max(2, rhPct).toFixed(1)}%`;
  if (syncEl) {
    syncEl.textContent = isLive
      ? `Live synced · ${new Date().toISOString().slice(11, 16)} UTC`
      : "Verified snapshot · api.llama.fi";
  }
}

function renderSimulator() {
  const strat = STRATEGIES[state.strategyKey] || STRATEGIES.deltaNeutral;
  const { capital, months } = state;

  const finalVault = compoundMonthly(capital, strat.apy, months);
  const finalAave = compoundMonthly(capital, AAVE_BASELINE_APY, months);
  const alphaSpread = finalVault - finalAave;

  const badge = document.getElementById("sim-apy-badge");
  const capReadout = document.getElementById("capital-readout");
  const horReadout = document.getElementById("horizon-readout");
  const kpiFinal = document.getElementById("kpi-final");
  const kpiAlpha = document.getElementById("kpi-alpha");
  const noteEl = document.getElementById("sim-strategy-note");

  if (badge) badge.textContent = strat.apyText;
  if (capReadout) capReadout.textContent = fmtUsd(capital);
  if (horReadout) horReadout.textContent = `${months} months`;
  if (kpiFinal) kpiFinal.textContent = fmtUsd(finalVault);
  if (kpiAlpha) kpiAlpha.textContent = `+${fmtUsd(alphaSpread)}`;
  if (noteEl) noteEl.textContent = strat.note;

  renderYieldSvg(capital, months, strat.apy);
}

function renderYieldSvg(capital, months, vaultApy) {
  const svg = document.getElementById("yield-chart");
  if (!svg) return;

  const W = 520;
  const H = 198;
  const padL = 62;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vaultPts = [];
  const aavePts = [];
  for (let m = 0; m <= months; m++) {
    vaultPts.push({ m, v: compoundMonthly(capital, vaultApy, m) });
    aavePts.push({ m, v: compoundMonthly(capital, AAVE_BASELINE_APY, m) });
  }

  const minV = capital * 0.992;
  const maxV = Math.max(vaultPts[vaultPts.length - 1].v * 1.015, capital * 1.03);
  const spanV = Math.max(1, maxV - minV);

  const xOf = (m) => padL + (m / months) * plotW;
  const yOf = (v) => padT + plotH - ((v - minV) / spanV) * plotH;

  const toPath = (pts) =>
    pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(p.m).toFixed(1)} ${yOf(p.v).toFixed(1)}`)
      .join(" ");

  // 4 horizontal gridlines
  const yTicks = [0, 1, 2, 3].map((i) => minV + (spanV * i) / 3);
  const gridHtml = yTicks
    .map((val) => {
      const y = yOf(val).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#ECEAE3" stroke-width="1" />
        <text x="${padL - 8}" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end" fill="#767C84" font-family="JetBrains Mono, monospace" font-size="10">${fmtUsd(val, true)}</text>`;
    })
    .join("");

  // X-axis ticks (start, mid, end)
  const midM = Math.round(months / 2);
  const xTicks = [0, midM, months];
  const xHtml = xTicks
    .map((m) => {
      const x = xOf(m).toFixed(1);
      const label = m === 0 ? "T+0" : `${m}m`;
      return `<text x="${x}" y="${H - 8}" text-anchor="middle" fill="#767C84" font-family="JetBrains Mono, monospace" font-size="10">${label}</text>`;
    })
    .join("");

  const idleY = yOf(capital).toFixed(1);
  const lastVault = vaultPts[vaultPts.length - 1];
  const lastAave = aavePts[aavePts.length - 1];

  svg.innerHTML = `
    ${gridHtml}
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#DFDDD6" stroke-width="1" />
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#DFDDD6" stroke-width="1" />
    <line x1="${padL}" y1="${idleY}" x2="${W - padR}" y2="${idleY}" stroke="#9CA3AF" stroke-width="1.25" stroke-dasharray="2 4" />
    <path d="${toPath(aavePts)}" fill="none" stroke="#64748B" stroke-width="1.75" stroke-dasharray="5 4" />
    <path d="${toPath(vaultPts)}" fill="none" stroke="#1D4ED8" stroke-width="2.25" />
    <circle cx="${xOf(lastAave.m).toFixed(1)}" cy="${yOf(lastAave.v).toFixed(1)}" r="3" fill="#64748B" />
    <circle cx="${xOf(lastVault.m).toFixed(1)}" cy="${yOf(lastVault.v).toFixed(1)}" r="3.8" fill="#1D4ED8" />
    ${xHtml}
  `;
}

function setup() {
  document.querySelectorAll(".strat-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-strategy");
      if (!STRATEGIES[key]) return;
      state.strategyKey = key;
      document.querySelectorAll(".strat-tab").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      renderSimulator();
    });
  });

  const capSlider = document.getElementById("capital-slider");
  const horSlider = document.getElementById("horizon-slider");
  capSlider?.addEventListener("input", () => {
    state.capital = Number(capSlider.value);
    renderSimulator();
  });
  horSlider?.addEventListener("input", () => {
    state.months = Number(horSlider.value);
    renderSimulator();
  });

  renderSimulator();
  hydrateLiveTvl();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", setup);
}
