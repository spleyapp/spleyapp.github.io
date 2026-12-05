// Ledgity Yield Editorial Spec Concept — Live DeFiLlama TVL & RWA Compounding Simulator

const LEDGITY_APY = 0.094;
const TBILL_APY = 0.0425;
const FALLBACK_TVL = 1877813;

const CHAIN_NOTES = {
  base: "Primary settlement: Base LUSDC Vault (ERC-4626 liquidity buffer).",
  linea: "zkEVM settlement: Linea LUSDC Vault with instant on-chain routing.",
  arbitrum: "Composable DeFi settlement: Arbitrum LUSDC Vault for DAO treasuries."
};

const fmtUsd = (n) =>
  "$" + Math.round(n).toLocaleString("en-US");

const fmtShortUsd = (n) => {
  if (n >= 1_000_000) return "$" + (n / 1_000_000).toFixed(2) + "M";
  if (n >= 1_000) return "$" + Math.round(n / 1_000) + "k";
  return "$" + Math.round(n);
};

// 1. Live DeFiLlama TVL Fetch (Graceful Verified Fallback)
async function hydrateLiveTvl() {
  const tvlEl = document.getElementById("live-tvl");
  const statusEl = document.getElementById("tvl-status");
  const srcEl = document.getElementById("tvl-source");

  try {
    const res = await fetch("https://api.llama.fi/tvl/ledgity-yield", { cache: "no-store" });
    if (!res.ok) throw new Error("TVL HTTP " + res.status);
    const val = Number(await res.json());
    if (Number.isFinite(val) && val > 100000) {
      if (tvlEl) tvlEl.textContent = fmtUsd(val);
      if (statusEl) statusEl.textContent = "Live synced via DeFiLlama API";
      if (srcEl) srcEl.textContent = "LIVE";
    }
  } catch {
    if (tvlEl) tvlEl.textContent = fmtUsd(FALLBACK_TVL);
    if (statusEl) statusEl.textContent = "Verified DeFiLlama baseline";
  }

  // Hydrate per-chain breakdown quietly if CORS allows
  try {
    const pRes = await fetch("https://api.llama.fi/protocol/ledgity-yield");
    if (!pRes.ok) return;
    const data = await pRes.json();
    const chains = data?.currentChainTvls || {};
    const map = [
      ["tvl-base", chains.Base],
      ["tvl-linea", chains.Linea],
      ["tvl-arbitrum", chains.Arbitrum]
    ];
    map.forEach(([id, v]) => {
      const el = document.getElementById(id);
      if (el && Number.isFinite(Number(v)) && Number(v) > 0) {
        el.textContent = fmtUsd(Number(v));
      }
    });
  } catch {
    // Keep verified per-chain baseline figures cleanly
  }
}

// 2. Interactive RWA Yield Compounding Calculator & Clean SVG Chart
const depositSlider = document.getElementById("deposit-slider");
const monthsSlider = document.getElementById("months-slider");
const depositDisplay = document.getElementById("deposit-display");
const monthsDisplay = document.getElementById("months-display");
const outTotal = document.getElementById("out-total");
const outYield = document.getElementById("out-yield");
const outSpread = document.getElementById("out-spread");
const chartSvg = document.getElementById("yield-chart");
const chainMeta = document.getElementById("chain-meta");
const presetBtns = document.querySelectorAll(".preset-btn");
const chainTabs = document.querySelectorAll(".chain-tab");

function compound(principal, annualRate, months) {
  return principal * Math.pow(1 + annualRate / 12, months);
}

function renderChart(principal, months) {
  if (!chartSvg) return;
  const W = 460;
  const H = 156;
  const padL = 8;
  const padR = 54;
  const padT = 14;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const steps = Math.max(months, 12);
  const maxVal = compound(principal, LEDGITY_APY, months);
  const minVal = principal * 0.992;
  const span = Math.max(maxVal - minVal, principal * 0.03);

  const xOf = (m) => padL + (m / months) * plotW;
  const yOf = (v) => padT + plotH - ((v - minVal) / span) * plotH;

  const ptsLedgity = [];
  const ptsTbill = [];
  for (let i = 0; i <= steps; i++) {
    const m = (i / steps) * months;
    ptsLedgity.push([xOf(m), yOf(compound(principal, LEDGITY_APY, m))]);
    ptsTbill.push([xOf(m), yOf(compound(principal, TBILL_APY, m))]);
  }

  const linePath = (pts) =>
    pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

  const yBase = yOf(principal);
  const areaPath =
    linePath(ptsLedgity) +
    ` L${xOf(months).toFixed(1)},${yBase.toFixed(1)} L${xOf(0).toFixed(1)},${yBase.toFixed(1)} Z`;

  const midVal = (principal + maxVal) / 2;
  const gridVals = [principal, midVal, maxVal];
  const gridHtml = gridVals
    .map((v) => {
      const y = yOf(v).toFixed(1);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#EAE6DC" stroke-width="1" />
        <text x="${W - padR + 6}" y="${(Number(y) + 3.5).toFixed(1)}" fill="#828783" font-family="JetBrains Mono, monospace" font-size="9.5">${fmtShortUsd(v)}</text>
      `;
    })
    .join("");

  const lastL = ptsLedgity[ptsLedgity.length - 1];
  const lastT = ptsTbill[ptsTbill.length - 1];

  chartSvg.innerHTML = `
    ${gridHtml}
    <path d="${areaPath}" fill="#1E4D3B" fill-opacity="0.08" />
    <line x1="${padL}" y1="${yBase.toFixed(1)}" x2="${W - padR}" y2="${yBase.toFixed(1)}" stroke="#C7C2B6" stroke-width="1.2" />
    <path d="${linePath(ptsTbill)}" fill="none" stroke="#7D827E" stroke-width="1.4" stroke-dasharray="4 3" />
    <path d="${linePath(ptsLedgity)}" fill="none" stroke="#1E4D3B" stroke-width="2.2" />
    <circle cx="${lastT[0].toFixed(1)}" cy="${lastT[1].toFixed(1)}" r="2.6" fill="#7D827E" />
    <circle cx="${lastL[0].toFixed(1)}" cy="${lastL[1].toFixed(1)}" r="3.6" fill="#1E4D3B" />
    <text x="${padL}" y="${H - 6}" fill="#828783" font-family="JetBrains Mono, monospace" font-size="9.5">MONTH 0</text>
    <text x="${(padL + plotW / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#828783" font-family="JetBrains Mono, monospace" font-size="9.5">MONTH ${Math.round(months / 2)}</text>
    <text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#828783" font-family="JetBrains Mono, monospace" font-size="9.5">MONTH ${months}</text>
  `;
}

function updateCalculator() {
  const principal = Number(depositSlider?.value || 100000);
  const months = Number(monthsSlider?.value || 12);

  if (depositDisplay) depositDisplay.textContent = fmtUsd(principal);
  if (monthsDisplay) monthsDisplay.textContent = `${months} months`;

  const finalLedgity = compound(principal, LEDGITY_APY, months);
  const finalTbill = compound(principal, TBILL_APY, months);
  const netYield = finalLedgity - principal;
  const spread = finalLedgity - finalTbill;

  if (outTotal) outTotal.textContent = fmtUsd(finalLedgity);
  if (outYield) outYield.textContent = "+" + fmtUsd(netYield);
  if (outSpread) outSpread.textContent = "+" + fmtUsd(spread);

  presetBtns.forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.amount) === principal);
  });

  renderChart(principal, months);
}

depositSlider?.addEventListener("input", updateCalculator);
monthsSlider?.addEventListener("input", updateCalculator);

presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (depositSlider && btn.dataset.amount) {
      depositSlider.value = btn.dataset.amount;
      updateCalculator();
    }
  });
});

chainTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const chain = tab.dataset.chain || "base";
    chainTabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
    if (chainMeta && CHAIN_NOTES[chain]) {
      chainMeta.textContent = CHAIN_NOTES[chain];
    }
  });
});

updateCalculator();
hydrateLiveTvl();
