import { auditDevopsPqcConfig, scanAnyAddress } from './scanner.js';
import {
  buildSurvivalPackFiles,
  EVM_WALLET,
  loadUnlock,
  saveUnlock,
  SOLANA_WALLET,
  TIERS,
  triggerBrowserWalletSend,
  verifyOnChainPayment
} from './pay.js';
import { triggerZipDownload } from './zip.js';

let selectedTier = 'pack';
let selectedRail = 'base';
let unlockState = loadUnlock();
let lastWalletReports = [];
let lastDevopsReport = null;

const DEVOPS_SAMPLES = {
  ssh: `Host prod-bastion\n  HostName 10.0.14.22\n  User deploy\n  HostKeyAlgorithms ecdsa-sha2-nistp256,ssh-rsa\n  KexAlgorithms curve25519-sha256,diffie-hellman-group14-sha256\n  IdentityFile ~/.ssh/id_ecdsa_p256`,
  nginx: `server {\n  listen 443 ssl http2;\n  server_name api.example.com;\n  ssl_protocols TLSv1.2 TLSv1.3;\n  ssl_ecdh_curve prime256v1:secp384r1;\n  ssl_ciphers HIGH:!aNULL:!MD5;\n}`,
  jwt: `eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6ImF1dGgtMjAyNC0wMSJ9.eyJzdWIiOiJ1c3JfOTg3NjUiLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE5MjQ5MDU2MDB9.signature_placeholder_demo`
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Tabs
document.querySelectorAll('.qv-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    document.querySelectorAll('.qv-tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.getElementById('pane-wallet').classList.toggle('hidden', mode !== 'wallet');
    document.getElementById('pane-devops').classList.toggle('hidden', mode !== 'devops');
  });
});

// Sample wallet buttons
document.querySelectorAll('[data-sample-addr]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('wallet-input').value = btn.dataset.sampleAddr;
    void runWalletScan();
  });
});

document.getElementById('btn-demo-portfolio').addEventListener('click', () => {
  document.getElementById('wallet-input').value = [
    '34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo',
    'bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297',
    '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
  ].join('\n');
  void runWalletScan();
});

document.getElementById('btn-scan-wallets').addEventListener('click', () => void runWalletScan());

async function runWalletScan() {
  const raw = document.getElementById('wallet-input').value;
  const statusEl = document.getElementById('scan-status');
  const resultsEl = document.getElementById('wallet-results');

  const lines = raw
    .split(/[\n,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    statusEl.textContent = 'Enter at least 1 Bitcoin, EVM, or Solana address (or click a Live Demo above).';
    return;
  }

  const maxFree = unlockState ? 50 : 3;
  const clipped = lines.length > maxFree;
  const targets = lines.slice(0, maxFree);

  statusEl.textContent = `Querying live public RPCs for ${targets.length} address(es)...`;
  resultsEl.innerHTML = '';

  const reports = [];
  for (const addr of targets) {
    try {
      const r = await scanAnyAddress(addr);
      reports.push(r);
    } catch (err) {
      reports.push({
        chain: 'error',
        chainLabel: 'Lookup Error',
        address: addr,
        scriptType: 'Invalid / Unreachable',
        balanceDisplay: '—',
        exposed: false,
        grade: 'C',
        riskScore: 0,
        status: 'LOOKUP FAILED',
        summary: err.message,
        remediation: 'Check address checksum/format and retry.'
      });
    }
  }

  lastWalletReports = reports.filter((r) => r.chain !== 'error');
  const exposedCount = lastWalletReports.filter((r) => r.exposed).length;
  statusEl.textContent = `Done: ${reports.length} scanned • ${exposedCount} with exposed public key${
    clipped ? ` (Free tier capped at 3 addresses — unlock $9/$29 below for all ${lines.length})` : ''
  }`;

  resultsEl.innerHTML =
    reports
      .map(
        (r) => `
      <div class="qv-res-card grade-${esc(r.grade)}">
        <div class="qv-res-top">
          <div>
            <div class="mono" style="font-size:11px;color:var(--muted);margin-bottom:3px;">${esc(r.chainLabel)} • ${esc(r.scriptType)}</div>
            <div class="qv-addr">${esc(r.address)}</div>
          </div>
          <span class="qv-grade-badge">GRADE ${esc(r.grade)} • ${esc(r.status)}</span>
        </div>
        <div class="qv-meta-grid">
          <span class="qv-meta-chip">Balance: ${esc(r.balanceDisplay)}</span>
          <span class="qv-meta-chip">Pubkey Exposed: ${r.exposed ? 'YES ⚠' : 'NO ✓'}</span>
          ${
            r.metrics?.spentTxos !== undefined
              ? `<span class="qv-meta-chip">Spent TXOs: ${r.metrics.spentTxos}</span><span class="qv-meta-chip">Funded TXOs: ${r.metrics.fundedTxos}</span>`
              : ''
          }
          ${
            r.metrics?.totalNonce !== undefined
              ? `<span class="qv-meta-chip">Total EVM Nonce: ${r.metrics.totalNonce}</span><span class="qv-meta-chip">Chains Queried: ${r.metrics.chainsChecked}/4</span>`
              : ''
          }
        </div>
        <p class="qv-summary">${esc(r.summary)}</p>
        <div class="qv-fix"><strong>Actionable Hygiene Step:</strong> ${esc(r.remediation)}</div>
      </div>`
      )
      .join('') +
    (unlockState
      ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
           <button type="button" class="qv-btn emerald" id="btn-dl-unlocked-zip">⬇ Download Customized PQC Survival Pack ZIP (${lastWalletReports.length} Wallets Baked In)</button>
         </div>`
      : '');

  document.getElementById('btn-dl-unlocked-zip')?.addEventListener('click', () => {
    const files = buildSurvivalPackFiles(lastWalletReports, lastDevopsReport);
    triggerZipDownload(files, 'quantumvault-pqc-survival-pack.zip');
  });
}

// DevOps PQC Auditor
document.querySelectorAll('[data-sample-devops]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('devops-input').value = DEVOPS_SAMPLES[btn.dataset.sampleDevops] || '';
    runDevopsScan();
  });
});

document.getElementById('btn-scan-devops').addEventListener('click', runDevopsScan);

function runDevopsScan() {
  const txt = document.getElementById('devops-input').value;
  if (!txt.trim()) return;
  const rep = auditDevopsPqcConfig(txt);
  lastDevopsReport = rep;

  const container = document.getElementById('devops-results');
  container.innerHTML = `
    <div class="qv-res-card grade-${esc(rep.grade)}">
      <div class="qv-res-top">
        <div>
          <div class="mono" style="font-size:11px;color:var(--muted);">100% LOCAL BROWSER AUDIT</div>
          <div style="font-size:17px;font-weight:800;margin-top:2px;">${esc(rep.detectedKind)}</div>
        </div>
        <span class="qv-grade-badge">GRADE ${esc(rep.grade)} • ${rep.findings.length} CHECK(S)</span>
      </div>
      ${rep.findings
        .map(
          (f) => `
        <div style="margin-bottom:10px;padding:10px 12px;border-radius:8px;background:#0a1120;border:1px solid var(--border);">
          <div class="mono" style="font-size:11px;font-weight:800;color:${
            f.severity === 'CRITICAL' ? 'var(--rose)' : f.severity === 'HIGH' ? 'var(--amber)' : 'var(--emerald)'
          };">[${esc(f.severity)}] ${esc(f.rule)}</div>
          <p class="qv-summary" style="margin-top:4px;">${esc(f.detail)}</p>
          <div style="font-size:12px;color:#93c5fd;"><strong>Recommended Fix:</strong> ${esc(f.fix)}</div>
        </div>`
        )
        .join('')}
      <div class="mono" style="font-size:11px;color:var(--emerald);margin-top:12px;font-weight:800;">DROP-IN HARDENED PATCH SNIPPET:</div>
      <pre class="qv-code">${esc(rep.patchSnippet)}</pre>
    </div>
  `;
}

// Checkout UI logic
function refreshCheckoutUi() {
  const tier = TIERS[selectedTier];
  const isSol = selectedRail === 'solana';
  document.getElementById('checkout-heading').textContent = unlockState
    ? `✓ UNLOCKED (${unlockState.tier.toUpperCase()} — ${unlockState.chain.toUpperCase()})`
    : `Unlock: ${tier.name} — $${tier.priceUsd}`;
  document.getElementById('checkout-instruction').innerHTML = `1. Send <strong>$${tier.priceUsd} ${
    isSol ? 'equivalent in SOL or USDC' : 'USDC'
  }</strong> on <strong>${selectedRail.toUpperCase()}</strong> to:`;
  document.getElementById('wallet-target').textContent = isSol ? SOLANA_WALLET : EVM_WALLET;
  document.getElementById('btn-wallet-send').classList.toggle('hidden', isSol);

  if (unlockState) {
    document.getElementById('btn-verify-tx').textContent = '⬇ Download Unlocked Survival Pack ZIP';
  }
}

document.querySelectorAll('[data-pick-tier]').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedTier = btn.dataset.pickTier;
    refreshCheckoutUi();
    document.getElementById('checkout-box').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
});

document.querySelectorAll('[data-rail]').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedRail = btn.dataset.rail;
    document.querySelectorAll('[data-rail]').forEach((b) => b.classList.toggle('active', b === btn));
    refreshCheckoutUi();
  });
});

document.getElementById('btn-copy-wallet').addEventListener('click', async () => {
  const addr = selectedRail === 'solana' ? SOLANA_WALLET : EVM_WALLET;
  const btn = document.getElementById('btn-copy-wallet');
  try {
    await navigator.clipboard.writeText(addr);
    btn.textContent = 'Copied ✓';
    setTimeout(() => (btn.textContent = 'Copy'), 1500);
  } catch {}
});

document.getElementById('btn-wallet-send').addEventListener('click', async () => {
  const st = document.getElementById('checkout-status');
  const tier = TIERS[selectedTier];
  try {
    st.className = 'qv-status info';
    st.textContent = 'Opening browser wallet for USDC transfer...';
    const hash = await triggerBrowserWalletSend(selectedRail, tier.priceUsd);
    document.getElementById('tx-input').value = hash;
    st.textContent = `Tx broadcast (${hash.slice(0, 12)}...). Waiting 4s for finality then verifying live on-chain...`;
    setTimeout(() => void verifyAndUnlock(), 4200);
  } catch (err) {
    st.className = 'qv-status err';
    st.textContent = err.message;
  }
});

document.getElementById('btn-verify-tx').addEventListener('click', () => {
  if (unlockState) {
    const files = buildSurvivalPackFiles(lastWalletReports, lastDevopsReport);
    triggerZipDownload(files, 'quantumvault-pqc-survival-pack.zip');
    return;
  }
  void verifyAndUnlock();
});

async function verifyAndUnlock() {
  const st = document.getElementById('checkout-status');
  const txHash = document.getElementById('tx-input').value.trim();
  const tier = TIERS[selectedTier];
  st.className = 'qv-status info';
  st.textContent = `Checking live ${selectedRail.toUpperCase()} mainnet receipt via PublicNode RPC...`;

  try {
    const res = await verifyOnChainPayment({ chain: selectedRail, txHash, minAmountUsd: tier.priceUsd });
    if (!res.verified) {
      st.className = 'qv-status err';
      st.textContent = res.error;
      return;
    }
    unlockState = { tier: selectedTier, chain: selectedRail, txHash, amountUsd: res.amountUsd, verifiedAt: new Date().toISOString() };
    saveUnlock(unlockState);
    refreshCheckoutUi();
    st.className = 'qv-status ok';
    st.textContent = `✓ Verified $${res.amountUsd} ${res.token} on ${selectedRail.toUpperCase()}! Downloading your PQC Survival Pack ZIP now...`;
    const files = buildSurvivalPackFiles(lastWalletReports, lastDevopsReport);
    triggerZipDownload(files, selectedTier === 'report' ? 'quantumvault-exposure-report.zip' : 'quantumvault-pqc-survival-pack.zip');
  } catch (err) {
    st.className = 'qv-status err';
    st.textContent = `RPC check failed: ${err.message}`;
  }
}

// Auto-load Satoshi Genesis + Reused Whale demo cleanly on first paint so visitors see live real data immediately!
refreshCheckoutUi();
document.getElementById('wallet-input').value = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa\n34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo';
void runWalletScan();
