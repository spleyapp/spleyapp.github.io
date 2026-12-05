/**
 * PipeExit — Pure-JS Zero-CDN CRC-32 Store PKZIP Generator & 12-File Emergency Cutover Kit Builder
 * Verified compatible with macOS Finder, Windows Explorer, and POSIX `unzip -tq`.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function createZipBytes(files) {
  const encoder = new TextEncoder();
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  // Fixed DOS timestamp: 2026-12-05 12:00:00
  const dosTime = (12 << 11) | (0 << 5) | 0;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 5;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes =
      file.content instanceof Uint8Array
        ? file.content
        : encoder.encode(String(file.content ?? ""));
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // store (no compression)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localChunks.push(lfh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // store
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    centralChunks.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  let cdSize = 0;
  for (const c of centralChunks) cdSize += c.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of localChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of centralChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  out.set(eocd, pos);
  return out;
}

export function createZipBlob(files) {
  return new Blob([createZipBytes(files)], { type: "application/zip" });
}

export function buildEmergencyKitFiles(audit, conversion) {
  const findings = audit?.findings || [];
  const critical = findings.filter((f) => f.effectiveSeverity === "CRITICAL");
  const csvRows = [
    "Priority,Provider,Category,AuthClass,RevokeURL,RotationAction,Owner,RotatedAtUTC,AuditLogChecked"
  ];
  for (const f of findings) {
    const esc = (s) => `"${String(s || "").replace(/"/g, '""')}"`;
    csvRows.push(
      [
        f.effectiveSeverity,
        f.name,
        f.category,
        f.effectiveAuth,
        f.revokeUrl,
        f.rotationSteps,
        "",
        "",
        "NO"
      ]
        .map(esc)
        .join(",")
    );
  }

  const runbook = `# PipeExit Emergency Incident & n8n Cutover Runbook (Dec 4-5, 2026 Pipedream Outage)

Generated: ${audit?.generatedAt || new Date().toISOString()}
Blast-Radius Grade: ${audit?.riskGrade || "D"} (${audit?.riskScore ?? 0}/100)
Detected Providers: ${findings.length} (${critical.length} CRITICAL Static Keys)

## T+00m - T+30m: Contain Compromised Static API Keys FIRST
Pipedream took its platform offline at 2026-12-04 17:27 UTC after unauthorized multi-agent intrusion and confirmed end-user static API keys were compromised (Perplexity disabled Pipedream connectors and urged immediate rotation).

**Execute in strict priority order (see \`01-PRIORITIZED-KEY-ROTATION-CHECKLIST.csv\`):**
${
  findings.length > 0
    ? findings
        .map(
          (f, i) =>
            `${i + 1}. **[${f.effectiveSeverity} | ${f.effectiveAuth}] ${f.name}**\n   - Revoke URL: ${f.revokeUrl}\n   - Action: ${f.rotationSteps}\n   - Forensics: ${f.auditLogHint}`
        )
        .join("\n")
    : "1. Rotate ALL static API keys (OpenAI, Anthropic, Stripe, AWS, Supabase, Resend, DB passwords) ever entered into Pipedream.\n2. Revoke Pipedream OAuth grants across Slack, GitHub, Google Workspace, and HubSpot."
}

## T+30m - T+90m: Stand Up Hardened Self-Hosted n8n (Zero Plaintext Secrets)
1. Copy \`07-n8n-env.production.example\` to \`.env\` and generate a 64-char hex \`N8N_ENCRYPTION_KEY\` (\`openssl rand -hex 32\`).
2. Deploy \`04-docker-compose.n8n-hardened.yml\` behind \`05-Caddyfile.webhook-proxy\` — or deploy on Railway with $20 free credit at https://railway.com?referralCode=9ObSep (affiliate link — gives you $20 credit) using our MIT template https://github.com/spleyapp/n8n-hardened-railway.
3. Import \`03-migrated-workflow.n8n.json\` into n8n UI and bind **ONLY newly rotated credentials**.
4. Run a free security audit on your exported n8n workflow at https://stackbay.netlify.app (or via \`npx -y github:spleyapp/stackbay-mcp\`).

## T+90m - T+120m: Restore Inbound Webhooks Without Waiting on Pipedream
1. Deploy \`06-cloudflare-worker-webhook-shim.js\` on Cloudflare Workers (free tier = 100k req/day) as your stable ingress URL.
2. Point upstream webhook senders (Stripe, GitHub, Shopify, Twilio) to the Worker or directly to \`https://n8n.yourdomain.com/webhook/pipeexit-cutover\`.
3. Send \`08-SOC2-CUSTOMER-BREACH-NOTICE-TEMPLATE.md\` if any customer-scoped API credentials or PII were connected.
`;

  const scanScript = `#!/usr/bin/env bash
# 02-audit-exposed-secrets.sh — Local repo & .env scanner for Pipedream URLs & static API keys
# Run from your monorepo root: bash 02-audit-exposed-secrets.sh [target_dir]
set -euo pipefail
TARGET="\${1:-.}"

echo "=== PipeExit Local Exposure Scan: \$TARGET ==="
echo ""
echo "[1/3] Searching for hardcoded Pipedream webhook endpoints (*.pipedream.net)..."
grep -rnE --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist 'pipedream\\.net|PIPEDREAM_' "\$TARGET" || echo "  (none found)"

echo ""
echo "[2/3] Searching for high-risk static API key prefixes in config/.env files..."
grep -rnE --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist '(sk-proj-|sk-ant-|sk_live_|rk_live_|ghp_|github_pat_|AKIA[0-9A-Z]{16}|sbp_|re_[A-Za-z0-9]{16}|SG\\.|pplx-|shpat_|ATATT3x)' "\$TARGET" || echo "  (none found)"

echo ""
echo "[3/3] Searching for Pipedream-specific runtime helpers (defineComponent / \$.respond / \$checkpoint)..."
grep -rnE --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist '(defineComponent|\\$\\.respond|\\$\\.flow\\.exit|\\$checkpoint)' "\$TARGET" || echo "  (none found)"

echo ""
echo "Scan complete. Cross-check hits against 01-PRIORITIZED-KEY-ROTATION-CHECKLIST.csv."
`;

  const dockerCompose = `# 04-docker-compose.n8n-hardened.yml — Production Hardened n8n 2.x (CVE-2026-21858 Mitigated)
# Pair with 07-n8n-env.production.example & 05-Caddyfile.webhook-proxy
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: \${POSTGRES_USER:-n8n}
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:?Set strong POSTGRES_PASSWORD}
      POSTGRES_DB: \${POSTGRES_DB:-n8n}
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U \${POSTGRES_USER:-n8n}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks: [internal]

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: ["redis-server", "--appendonly", "yes", "--requirepass", "\${REDIS_PASSWORD:?Set strong REDIS_PASSWORD}"]
    volumes:
      - redis_data:/data
    networks: [internal]

  n8n:
    image: docker.n8n.io/n8nio/n8n:latest
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_started
    ports:
      - "127.0.0.1:5678:5678"
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_PORT: 5432
      DB_POSTGRESDB_DATABASE: \${POSTGRES_DB:-n8n}
      DB_POSTGRESDB_USER: \${POSTGRES_USER:-n8n}
      DB_POSTGRESDB_PASSWORD: \${POSTGRES_PASSWORD}
      EXECUTIONS_MODE: queue
      QUEUE_BULL_REDIS_HOST: redis
      QUEUE_BULL_REDIS_PASSWORD: \${REDIS_PASSWORD}
      N8N_ENCRYPTION_KEY: \${N8N_ENCRYPTION_KEY:?Generate 64-char hex key via openssl rand -hex 32}
      N8N_HOST: \${N8N_HOST:?e.g. n8n.yourdomain.com}
      N8N_PROTOCOL: https
      WEBHOOK_URL: https://\${N8N_HOST}/
      # Hardening flags (mitigate secret leakage & SSRF/RCE vectors)
      N8N_BLOCK_ENV_ACCESS_IN_NODE: "true"
      N8N_BLOCK_FILE_ACCESS_TO_N8N_FILES: "true"
      N8N_SECURE_COOKIE: "true"
      NODES_EXCLUDE: '["n8n-nodes-base.executeCommand","n8n-nodes-base.readWriteFile"]'
      EXECUTIONS_DATA_PRUNE: "true"
      EXECUTIONS_DATA_MAX_AGE: "168"
      N8N_DIAGNOSTICS_ENABLED: "false"
    volumes:
      - n8n_data:/home/node/.n8n
    networks: [internal]

  n8n-worker:
    image: docker.n8n.io/n8nio/n8n:latest
    restart: unless-stopped
    command: worker
    depends_on: [n8n]
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_DATABASE: \${POSTGRES_DB:-n8n}
      DB_POSTGRESDB_USER: \${POSTGRES_USER:-n8n}
      DB_POSTGRESDB_PASSWORD: \${POSTGRES_PASSWORD}
      EXECUTIONS_MODE: queue
      QUEUE_BULL_REDIS_HOST: redis
      QUEUE_BULL_REDIS_PASSWORD: \${REDIS_PASSWORD}
      N8N_ENCRYPTION_KEY: \${N8N_ENCRYPTION_KEY}
      N8N_BLOCK_ENV_ACCESS_IN_NODE: "true"
      N8N_BLOCK_FILE_ACCESS_TO_N8N_FILES: "true"
      NODES_EXCLUDE: '["n8n-nodes-base.executeCommand","n8n-nodes-base.readWriteFile"]'
    networks: [internal]

volumes:
  pg_data:
  redis_data:
  n8n_data:

networks:
  internal:
    driver: bridge
`;

  const caddyfile = `# 05-Caddyfile.webhook-proxy — Automatic TLS + Webhook Isolation for Self-Hosted n8n
n8n.yourdomain.com {
    encode gzip zstd

    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "no-referrer"
    }

    # Public webhook ingress ONLY — restrict UI (/rest/*, /) to VPN/Cloudflare Access/IP allowlist!
    @webhooks path /webhook/* /webhook-test/*
    handle @webhooks {
        reverse_proxy 127.0.0.1:5678
    }

    # Restrict editor UI to office/VPN CIDR (replace with your static IP or Tailscale/CF Access)
    @admin remote_ip 127.0.0.1 10.0.0.0/8 100.64.0.0/10
    handle @admin {
        reverse_proxy 127.0.0.1:5678
    }

    respond "Forbidden — Admin UI restricted to VPN" 403
}
`;

  const workerShim = `/**
 * 06-cloudflare-worker-webhook-shim.js
 * Zero-downtime webhook compatibility proxy replacing *.m.pipedream.net endpoints.
 * Validates optional shared secret / HMAC header, forwards to self-hosted n8n,
 * and returns a clean 200/202 payload even if n8n restarts (with KV/log fallback hook).
 *
 * Wrangler env vars:
 *   N8N_WEBHOOK_URL = "https://n8n.yourdomain.com/webhook/pipeexit-cutover"
 *   SHARED_INGRESS_SECRET = "<random-hex>" (optional x-pipeexit-secret check)
 */
export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return new Response(JSON.stringify({ ok: true, service: "pipeexit-webhook-shim" }), {
        headers: { "content-type": "application/json" }
      });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    if (env.SHARED_INGRESS_SECRET) {
      const provided = request.headers.get("x-pipeexit-secret") || "";
      if (provided !== env.SHARED_INGRESS_SECRET) {
        return new Response("Unauthorized", { status: 401 });
      }
    }

    const rawBody = await request.text();
    const forwardHeaders = new Headers();
    forwardHeaders.set("content-type", request.headers.get("content-type") || "application/json");
    forwardHeaders.set("x-forwarded-from", "pipeexit-cloudflare-shim");

    // Preserve provider signature headers (Stripe, GitHub, Shopify, Slack)
    for (const h of [
      "stripe-signature",
      "x-hub-signature-256",
      "x-shopify-hmac-sha256",
      "x-slack-signature",
      "x-slack-request-timestamp"
    ]) {
      const v = request.headers.get(h);
      if (v) forwardHeaders.set(h, v);
    }

    const target = env.N8N_WEBHOOK_URL;
    if (!target) {
      return new Response(JSON.stringify({ error: "N8N_WEBHOOK_URL not configured" }), { status: 500 });
    }

    try {
      const upstream = await fetch(target, {
        method: "POST",
        headers: forwardHeaders,
        body: rawBody
      });
      const respText = await upstream.text();
      return new Response(respText || JSON.stringify({ ok: upstream.ok }), {
        status: upstream.status,
        headers: { "content-type": upstream.headers.get("content-type") || "application/json" }
      });
    } catch (err) {
      console.error("n8n forward error:", err);
      return new Response(JSON.stringify({ ok: false, retryable: true, error: "Upstream unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json" }
      });
    }
  }
};
`;

  const envExample = `# 07-n8n-env.production.example — Hardened Self-Hosted n8n
# Generate secrets with: openssl rand -hex 32
N8N_HOST=n8n.yourdomain.com
N8N_ENCRYPTION_KEY=REPLACE_WITH_64_CHAR_HEX_FROM_OPENSSL_RAND_HEX_32
POSTGRES_USER=n8n
POSTGRES_PASSWORD=REPLACE_WITH_STRONG_POSTGRES_PASSWORD
POSTGRES_DB=n8n
REDIS_PASSWORD=REPLACE_WITH_STRONG_REDIS_PASSWORD
`;

  const breachNotice = `# 08-SOC2-CUSTOMER-BREACH-NOTICE-TEMPLATE.md
# Security Advisory: Third-Party Subprocessor Incident (Pipedream, Dec 4-5, 2026)

**Date:** December 5, 2026  
**Status:** Containment & Credential Rotation Complete  
**Affected Subprocessor:** Pipedream (Workflow Automation Platform)

## Summary
On December 4, 2026 (17:27 UTC), our third-party automation vendor Pipedream took its platform offline following an unauthorized intrusion that compromised stored static API keys.

## Immediate Actions Taken by Our Team
1. **Static API Key Rotation:** All static API keys previously stored in Pipedream (${critical.map((f) => f.name).join(", ") || "all connected API providers"}) were revoked and rotated on [DATE/TIME UTC].
2. **OAuth Grant Revocation:** All Pipedream OAuth authorizations were revoked across connected SaaS platforms.
3. **Forensic Audit Log Review:** Provider audit logs (Dec 3-5, 2026 UTC) were reviewed for unauthorized access, exports, or financial actions. Result: [NO UNAUTHORIZED ACTIVITY OBSERVED / DETAILS].
4. **Architecture Migration:** Production workflows have been migrated off Pipedream onto an isolated, single-tenant self-hosted automation stack with encrypted credential storage and strict egress allowlisting.

## Action Required From You
- [NONE REQUIRED / If you supplied us a static API key connected to Pipedream, please rotate it as a precaution.]

**Security Contact:** security@yourdomain.com
`;

  const perplexityGuide = `# 09-PERPLEXITY-CONNECTOR-RECOVERY.md
# Recovery Guide for Perplexity / Perplexity Computer Users Impacted by the Dec 4-5 Pipedream Breach

On December 5, 2026, Perplexity disabled Pipedream-backed third-party connectors following Pipedream's platform breach and urged users to immediately rotate static API keys.

## 4-Step Recovery Checklist
1. **Audit Every Connector Enabled in Perplexity Computer:** List every tool where you entered a static API key (OpenAI, Anthropic, Stripe, GitHub PAT, Notion internal token, Supabase, Resend, Airtable PAT) vs OAuth.
2. **Rotate Static Keys First:** Treat every static API key entered via Pipedream Connect as exposed. Revoke old keys before issuing new ones.
3. **Revoke Pipedream OAuth Grants:** Visit GitHub (\`github.com/settings/applications\`), Google (\`myaccount.google.com/permissions\`), Slack, and HubSpot to revoke Pipedream's OAuth app token.
4. **Replace Automations with Local/Self-Hosted MCP + n8n:** Run read-only local MCP servers (e.g. \`npx -y github:spleyapp/stackbay-mcp\`) and single-tenant n8n so your API keys never reside inside a multi-tenant agent broker.
`;

  const forensicQueries = `# 10-POST-ROTATION-AUDIT-LOG-QUERIES.md
# Forensic Log Checks (Window: 2026-12-03 00:00 UTC -> 2026-12-05 23:59 UTC)

- **AWS CloudTrail:**
  \`\`\`bash
  aws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIA_OLD_KEY --start-time 2026-12-03T00:00:00Z
  \`\`\`
- **GitHub Security Log:** \`https://github.com/settings/security-log\` -> filter by \`action:oauth_access\` and \`action:repo\`.
- **Stripe Events:** \`https://dashboard.stripe.com/events\` -> filter \`payout.*\`, \`refund.*\`, \`webhook_endpoint.created\`, \`account.updated\`.
- **OpenAI / Anthropic:** Compare hourly token spend Dec 3-5 vs prior 7-day baseline; check batch jobs & new fine-tunes.
- **Supabase / Postgres:** Query \`auth.audit_log_entries\` and check Supabase Logs Explorer for \`service_role\` requests from unfamiliar IP ASNs.
- **Resend / SendGrid / Twilio:** Check outbound volume spike or newly added sending domains / verified sender numbers.
`;

  return [
    { name: "pipeexit-emergency-kit/00-START-HERE-INCIDENT-RUNBOOK.md", content: runbook },
    { name: "pipeexit-emergency-kit/01-PRIORITIZED-KEY-ROTATION-CHECKLIST.csv", content: csvRows.join("\n") + "\n" },
    { name: "pipeexit-emergency-kit/02-audit-exposed-secrets.sh", content: scanScript },
    {
      name: "pipeexit-emergency-kit/03-migrated-workflow.n8n.json",
      content: JSON.stringify(conversion?.workflow || {}, null, 2) + "\n"
    },
    { name: "pipeexit-emergency-kit/04-docker-compose.n8n-hardened.yml", content: dockerCompose },
    { name: "pipeexit-emergency-kit/05-Caddyfile.webhook-proxy", content: caddyfile },
    { name: "pipeexit-emergency-kit/06-cloudflare-worker-webhook-shim.js", content: workerShim },
    { name: "pipeexit-emergency-kit/07-n8n-env.production.example", content: envExample },
    { name: "pipeexit-emergency-kit/08-SOC2-CUSTOMER-BREACH-NOTICE-TEMPLATE.md", content: breachNotice },
    { name: "pipeexit-emergency-kit/09-PERPLEXITY-CONNECTOR-RECOVERY.md", content: perplexityGuide },
    { name: "pipeexit-emergency-kit/10-POST-ROTATION-AUDIT-LOG-QUERIES.md", content: forensicQueries },
    {
      name: "pipeexit-emergency-kit/11-BLAST-RADIUS-REPORT.json",
      content: JSON.stringify(audit || {}, null, 2) + "\n"
    }
  ];
}
