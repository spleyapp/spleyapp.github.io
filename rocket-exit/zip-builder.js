/**
 * Pure Zero-Dependency PKZIP Builder (Store / Method 0 + IEEE 802.3 CRC-32)
 * + Tailored 10-File RocketExit Zero-Downtime Escape Kit Generator.
 * Runs 100% client-side in browser OR Node 22 for automated unzip -t verification!
 */

// Precompute CRC-32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Create a standard PKZIP Uint8Array from an array of { name: string, content: string | Uint8Array }.
 */
export function buildZipBytes(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes =
      file.content instanceof Uint8Array ? file.content : encoder.encode(String(file.content ?? ""));
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: 0 (store)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8
    cv.setUint16(10, 0, true); // store
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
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

    centralParts.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, centralOffset, true);
  ev.setUint16(20, 0, true);

  const totalSize = centralOffset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    out.set(p, pos);
    pos += p.length;
  }
  out.set(eocd, pos);
  return out;
}

/**
 * Generate the complete parameterized 10-file Rocket.new Zero-Downtime Escape Kit.
 */
export function buildEscapeKitFiles(audit, receiptInfo = null) {
  const proj = audit?.projectName || "rocket-app";
  const domain = audit?.targetDomain || `app.${proj}.com`;
  const outDir = audit?.outputDir || "dist";
  const buildCmd = audit?.buildCommand || "npm run build";
  const isNext = Boolean(audit?.needsNodeServer);

  const vercelJson = isNext
    ? JSON.stringify(
        {
          framework: "nextjs",
          headers: [
            {
              source: "/(.*)",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "X-Frame-Options", value: "SAMEORIGIN" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
              ],
            },
          ],
        },
        null,
        2
      )
    : JSON.stringify(
        {
          buildCommand: buildCmd,
          outputDirectory: outDir,
          rewrites: [{ source: "/(.*)", destination: "/index.html" }],
          headers: [
            {
              source: "/assets/(.*)",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
            {
              source: "/(.*)",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
              ],
            },
          ],
        },
        null,
        2
      );

  const netlifyToml = `[build]
  command = "${buildCmd}"
  publish = "${outDir}"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
`;

  const wranglerToml = `name = "${proj}"
compatibility_date = "2026-12-05"
pages_build_output_dir = "./${outDir}"
`;

  const cfRedirects = `# Cloudflare Pages SPA fallback (place inside public/_redirects)
/* /index.html 200
`;

  const dockerfile = isNext
    ? `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN ${buildCmd}

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app ./
EXPOSE 3000
CMD ["npm", "run", "start"]
`
    : `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN ${buildCmd}

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/${outDir} /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
`;

  const nginxConf = `server {
  listen 8080;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  location = /healthz {
    return 200 "ok\\n";
    add_header Content-Type text/plain;
  }

  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
`;

  const railwayJson = JSON.stringify(
    {
      $schema: "https://railway.com/railway.schema.json",
      build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
      deploy: {
        healthcheckPath: isNext ? "/" : "/healthz",
        restartPolicyType: "ON_FAILURE",
        restartPolicyMaxRetries: 5,
      },
    },
    null,
    2
  );

  const cleanupScript = `#!/usr/bin/env node
/**
 * RocketExit Lock-In & Secret Cleanup Script
 * Run inside your exported Rocket.new project root:
 *   node scripts/strip-rocket-lockin.mjs --dry-run
 *   node scripts/strip-rocket-lockin.mjs --apply
 */

import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const ROOT = process.cwd();
const IGNORE = new Set(["node_modules", ".git", "dist", ".next", "build"]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\\.(html|js|jsx|ts|tsx|json|env|mjs|cjs|md)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(ROOT);
let hits = 0;

for (const file of files) {
  const rel = path.relative(ROOT, file);
  let text = fs.readFileSync(file, "utf8");
  const orig = text;

  // 1. Flag hardcoded rocket.new / builtwithrocket.new URLs
  const urls = text.match(/https?:\\/\\/[a-z0-9.-]*(rocket\\.new|builtwithrocket\\.new)[^\\s"'<>]*/gi);
  if (urls) {
    hits += urls.length;
    console.log("[URL LOCK-IN]", rel, "->", [...new Set(urls)].join(", "));
  }

  // 2. Strip static.rocket.new injected <script> tags in HTML files
  if (file.endsWith(".html")) {
    text = text.replace(/<script[^>]*static\\.rocket\\.new[^>]*><\\/script>\\s*/gi, "");
  }

  // 3. Remove @dhiwise/* devDependencies from package.json
  if (path.basename(file) === "package.json") {
    try {
      const pkg = JSON.parse(text);
      let changed = false;
      for (const sec of ["dependencies", "devDependencies"]) {
        if (!pkg[sec]) continue;
        for (const k of Object.keys(pkg[sec])) {
          if (/dhiwise|rocket-tagger/i.test(k)) {
            console.log("[PLUGIN REMOVE]", k, "from", sec);
            delete pkg[sec][k];
            changed = true;
          }
        }
      }
      if (changed) text = JSON.stringify(pkg, null, 2) + "\\n";
    } catch {}
  }

  // 4. Warn on exposed VITE_ / NEXT_PUBLIC_ secret prefixes
  const secrets = text.match(/^(VITE_|NEXT_PUBLIC_)[A-Z0-9_]*(SECRET|SERVICE_ROLE|PRIVATE|OPENAI_API_KEY|STRIPE_SECRET)=.*/gim);
  if (secrets) {
    console.log("[SECRET LEAK WARNING]", rel, "->", secrets.map((s) => s.split("=")[0]).join(", "));
  }

  if (APPLY && text !== orig) {
    fs.writeFileSync(file, text, "utf8");
    console.log("  -> Cleaned:", rel);
  }
}

console.log(APPLY ? "Done applying automated cleanups." : "Dry run complete. Re-run with --apply to write cleanups.");
console.log("Remaining manual rocket.new URL hits:", hits);
`;

  const runbookMd = `# Rocket.new -> Self-Owned Hosting Zero-Downtime Cutover Runbook

> **App:** \`${proj}\` (${audit?.framework || "SPA"})
> **Target Domain:** \`${domain}\`
> **Deadline:** Rocket.new final AI build cutoff is **Dec 5, 2026**; ALL hosted apps & custom domains go permanently offline **Dec 31, 2026**.

## 6-Step Zero-Downtime Migration Order

1. **Export Full Source Archive + GitHub Sync (Do Today):**
   - Download full ZIP from Rocket.new and push into your own private GitHub repository.
2. **Run Automated Lock-In Stripper:**
   \`\`\`bash
   node scripts/strip-rocket-lockin.mjs --dry-run
   node scripts/strip-rocket-lockin.mjs --apply
   npm install && ${buildCmd}
   \`\`\`
3. **Copy Your Chosen Host Config Into Repo Root:**
   - **Cloudflare Pages ($0/mo unlimited):** copy \`wrangler.toml\` + \`public/_redirects\`
   - **Vercel:** copy \`vercel.json\`
   - **Netlify:** copy \`netlify.toml\`
   - **Railway / Docker VPS:** copy \`Dockerfile\`, \`nginx.conf\`, \`railway.json\`
4. **Deploy to Staging First & Verify Deep Routes:**
   - Open staging URL directly at a deep route (e.g. \`/dashboard\` or \`/auth/callback\`) and press **Reload** — verify HTTP 200 (never 404).
5. **Update Auth, OAuth & Webhooks BEFORE Flipping DNS:**
   - Follow \`SUPABASE-FIREBASE-AUTH-CHECKLIST.md\` so existing users never hit \`redirect_uri_mismatch\`.
6. **Lower DNS TTL & Execute Cutover:**
   - Follow \`DNS-CUTOVER-CHECKLIST.md\` (lower TTL to 60s 24h prior, add custom domain on new host, swap CNAME/A records, verify HTTPS certificate).

${receiptInfo ? `---\n*Verified on-chain unlock receipt: ${receiptInfo.chain} tx \`${receiptInfo.txHash}\` ($${receiptInfo.amountUsd} ${receiptInfo.token}).*` : ""}
`;

  const authChecklistMd = `# Auth, OAuth & Webhook Cutover Checklist (${proj})

Complete **ALL applicable items below BEFORE pointing \`${domain}\` away from Rocket.new**:

## 1. Supabase Auth (if used)
- [ ] **Authentication -> URL Configuration -> Site URL:** change from \`*.rocket.new\` to \`https://${domain}\`.
- [ ] **Additional Redirect URLs:** add BOTH \`https://${domain}/**\` AND your new host preview URL (\`https://${proj}.pages.dev/**\` or \`https://${proj}.vercel.app/**\`).
- [ ] **Move \`VITE_SUPABASE_SERVICE_ROLE_KEY\` off the frontend:** NEVER ship service-role keys in \`VITE_*\` or \`NEXT_PUBLIC_*\`. Rotate the key in Supabase Settings -> API if it was ever bundled.

## 2. Firebase Auth (if used)
- [ ] **Authentication -> Settings -> Authorized Domains:** add \`${domain}\` and staging preview domain.
- [ ] Update \`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN\` / \`VITE_FIREBASE_AUTH_DOMAIN\` away from \`*.rocket.new\`.

## 3. Google / GitHub / Apple OAuth
- [ ] Google Cloud Console -> Credentials -> OAuth 2.0 Client -> add \`https://${domain}\` to Authorized JavaScript Origins and \`https://${domain}/auth/callback\` (or Supabase callback URL) to Authorized Redirect URIs.

## 4. Stripe / Payment Webhooks
- [ ] Add a NEW live webhook destination pointing to \`https://${domain}/api/webhooks/stripe\` (keep the old Rocket endpoint active during DNS propagation, then delete it after 48h).
`;

  const dnsChecklistMd = `# DNS Zero-Downtime Cutover Checklist (${domain})

1. **T-24 Hours:** Log into your DNS registrar (Cloudflare, Namecheap, GoDaddy, Route53) and lower TTL on \`${domain}\` (and \`www\`) to **60 seconds** (Auto on Cloudflare).
2. **T-1 Hour:** Add \`${domain}\` inside your new host (Cloudflare Pages / Vercel / Netlify / Railway) so SSL/TLS pre-provisioning starts immediately.
3. **DNS Target Records:**
   - **Cloudflare Pages:** CNAME \`${domain}\` -> \`${proj}.pages.dev\` (Proxy ON / Orange Cloud)
   - **Vercel:** Apex A -> \`76.76.21.21\` or subdomain CNAME -> \`cname.vercel-dns.com\`
   - **Netlify:** Apex ALIAS/ANAME -> \`apex-loadbalancer.netlify.com\` or subdomain CNAME -> \`${proj}.netlify.app\`
   - **Railway:** CNAME -> exact target generated in Railway Settings -> Networking -> Custom Domain
4. **Verify Live:**
   \`\`\`bash
   dig +short ${domain}
   curl -sI https://${domain}/ | head -n 5
   curl -sI https://${domain}/nonexistent-spa-check | head -n 5
   \`\`\`
5. **Rollback:** Because TTL is 60s and Rocket hosting remains alive until Dec 31, reverting the CNAME restores the old host within 60 seconds if any issue appears.
`;

  const envTemplate = `# Sanitized Environment Variables Template (${proj})
# Safe public browser variables (NEVER put secrets here!)
VITE_APP_URL=https://${domain}
NEXT_PUBLIC_SITE_URL=https://${domain}
${audit?.usesSupabase ? `VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co\nVITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY\n` : ""}${audit?.usesFirebase ? `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=${domain}\n` : ""}
# Server-only secrets (set ONLY in Cloudflare Worker / Vercel / Railway backend env — NEVER prefix with VITE_ or NEXT_PUBLIC_!)
# SUPABASE_SERVICE_ROLE_KEY=
# OPENAI_API_KEY=
# STRIPE_SECRET_KEY=
# STRIPE_WEBHOOK_SECRET=
`;

  return [
    { name: `${proj}-rocketexit-kit/README-ZERO-DOWNTIME-RUNBOOK.md`, content: runbookMd },
    { name: `${proj}-rocketexit-kit/vercel.json`, content: vercelJson + "\n" },
    { name: `${proj}-rocketexit-kit/netlify.toml`, content: netlifyToml },
    { name: `${proj}-rocketexit-kit/wrangler.toml`, content: wranglerToml },
    { name: `${proj}-rocketexit-kit/public/_redirects`, content: cfRedirects },
    { name: `${proj}-rocketexit-kit/Dockerfile`, content: dockerfile },
    { name: `${proj}-rocketexit-kit/nginx.conf`, content: nginxConf },
    { name: `${proj}-rocketexit-kit/railway.json`, content: railwayJson + "\n" },
    { name: `${proj}-rocketexit-kit/scripts/strip-rocket-lockin.mjs`, content: cleanupScript },
    { name: `${proj}-rocketexit-kit/SUPABASE-FIREBASE-AUTH-CHECKLIST.md`, content: authChecklistMd },
    { name: `${proj}-rocketexit-kit/DNS-CUTOVER-CHECKLIST.md`, content: dnsChecklistMd },
    { name: `${proj}-rocketexit-kit/ENV-TEMPLATE.env.example`, content: envTemplate },
    { name: `${proj}-rocketexit-kit/AUDIT-REPORT.json`, content: JSON.stringify(audit || {}, null, 2) + "\n" },
  ];
}
