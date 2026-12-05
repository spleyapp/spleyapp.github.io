/**
 * RocketExit — Deterministic Client-Side Rocket.new (DhiWise) Lock-In & Migration Auditor.
 * 100% browser-side: user code, .env keys, and configs NEVER leave this browser tab.
 */

export const DEMO_PRESETS = {
  viteSupabase: {
    label: "Rocket.new React/Vite + Supabase SaaS App",
    projectName: "acme-rocket-saas",
    customDomain: "app.acmesaas.io",
    packageJson: JSON.stringify(
      {
        name: "acme-rocket-saas",
        private: true,
        version: "0.1.0",
        type: "module",
        scripts: {
          dev: "vite",
          build: "vite build",
          preview: "vite preview",
        },
        dependencies: {
          react: "^18.3.1",
          "react-dom": "^18.3.1",
          "react-router-dom": "^6.28.0",
          "@supabase/supabase-js": "^2.47.10",
          "lucide-react": "^0.468.0",
        },
        devDependencies: {
          vite: "^5.4.11",
          "@vitejs/plugin-react": "^4.3.4",
          "@dhiwise/component-tagger": "^1.0.12",
          tailwindcss: "^3.4.15",
        },
      },
      null,
      2
    ),
    envAndConfig: `# .env exported from Rocket.new
VITE_APP_URL=https://acme-saas-4821.builtwithrocket.new
VITE_SUPABASE_URL=https://xyzcompany.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.public_anon_example
VITE_SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.secret_service_role_leak
VITE_OPENAI_API_KEY=sk-proj-example-do-not-ship-in-vite
VITE_AUTH_REDIRECT_URL=https://acme-saas-4821.rocket.new/auth/callback

<!-- index.html snippet -->
<script type="module" src="https://static.rocket.new/rocket-web.js?_cfg=https%3A%2F%2Facme.rocket.new"></script>
<script type="module" src="https://static.rocket.new/rocket-shot.js"></script>`,
    hasRoutingConfig: false,
  },
  nextFirebase: {
    label: "Rocket.new Next.js + Firebase App",
    projectName: "pulse-booking-next",
    customDomain: "book.pulsehq.com",
    packageJson: JSON.stringify(
      {
        name: "pulse-booking-next",
        version: "1.0.0",
        private: true,
        scripts: {
          dev: "next dev",
          build: "next build",
          start: "next start",
        },
        dependencies: {
          next: "14.2.20",
          react: "^18.3.1",
          "react-dom": "^18.3.1",
          firebase: "^11.0.2",
          stripe: "^17.3.0",
        },
      },
      null,
      2
    ),
    envAndConfig: `# .env.local exported from Rocket.new
NEXT_PUBLIC_SITE_URL=https://pulse-booking.rocket.new
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=pulse-booking.rocket.new
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_example
NEXT_PUBLIC_STRIPE_SECRET_KEY=sk_live_dangerously_exposed_example
STRIPE_WEBHOOK_URL=https://pulse-booking.rocket.new/api/webhooks/stripe`,
    hasRoutingConfig: false,
  },
};

export function auditRocketExport({
  packageJsonText = "",
  envAndConfigText = "",
  customDomain = "",
  hasRoutingConfig = false,
  droppedFileNames = [],
} = {}) {
  const findings = [];
  let pkg = null;
  let pkgParseError = null;

  const trimmedPkg = String(packageJsonText || "").trim();
  if (trimmedPkg) {
    try {
      pkg = JSON.parse(trimmedPkg);
    } catch (err) {
      pkgParseError = err.message;
    }
  }

  const allDeps = {
    ...(pkg?.dependencies || {}),
    ...(pkg?.devDependencies || {}),
  };
  const depNames = Object.keys(allDeps);
  const combinedText = `${trimmedPkg}\n${String(envAndConfigText || "")}`;
  const lowerFiles = droppedFileNames.map((f) => String(f).toLowerCase());

  // 1. Detect framework & build output
  let framework = "Vite / React SPA";
  let buildCommand = pkg?.scripts?.build || "npm run build";
  let outputDir = "dist";
  let needsNodeServer = false;

  if (allDeps.next || /"next"\s*:/.test(combinedText)) {
    framework = "Next.js (SSR / API Routes)";
    buildCommand = "npm run build";
    outputDir = ".next";
    needsNodeServer = true;
  } else if (allDeps["react-scripts"]) {
    framework = "Create React App (SPA)";
    outputDir = "build";
  } else if (allDeps.nuxt) {
    framework = "Nuxt 3";
    outputDir = ".output/public";
    needsNodeServer = true;
  } else if (allDeps.astro) {
    framework = "Astro";
    outputDir = "dist";
  } else if (allDeps.express || allDeps.fastify || allDeps.hono) {
    framework = "Node.js Full-Stack Server";
    needsNodeServer = true;
  }

  const usesRouter = Boolean(
    allDeps["react-router-dom"] ||
      allDeps["@tanstack/react-router"] ||
      allDeps["vue-router"] ||
      allDeps.wouter
  );
  const usesSupabase = Boolean(
    allDeps["@supabase/supabase-js"] || /supabase\.co|SUPABASE_/i.test(combinedText)
  );
  const usesFirebase = Boolean(
    allDeps.firebase || allDeps["firebase-admin"] || /FIREBASE_|firebaseapp\.com/i.test(combinedText)
  );
  const usesStripe = Boolean(allDeps.stripe || /STRIPE_/i.test(combinedText));

  // 2. Hardcoded rocket.new / builtwithrocket.new / dhiwise URLs
  const rocketUrlMatches = [
    ...new Set(
      (combinedText.match(/https?:\/\/[a-z0-9.-]*(rocket\.new|builtwithrocket\.new|dhiwise\.com)[^\s"'<>]*/gi) ||
        [])
    ),
  ];
  if (rocketUrlMatches.length > 0) {
    findings.push({
      id: "hardcoded_rocket_urls",
      severity: "critical",
      points: 26,
      title: `Hardcoded Rocket.new / DhiWise URLs (${rocketUrlMatches.length} found)`,
      detail: `Found ${rocketUrlMatches.slice(0, 3).join(", ")}. Every *.rocket.new and *.builtwithrocket.new URL goes permanently offline after Dec 31, 2026—breaking auth callbacks, webhooks, and API fetches.`,
      fix: "Replace every Rocket URL with your own custom domain or new host URL (and update OAuth/Stripe webhook dashboards before DNS cutover).",
      matches: rocketUrlMatches,
    });
  }

  // 3. Rocket/DhiWise build plugins & injected preview scripts
  const rocketScripts = [];
  if (depNames.some((d) => /dhiwise|rocket/i.test(d))) {
    rocketScripts.push(...depNames.filter((d) => /dhiwise|rocket/i.test(d)));
  }
  const scriptMatches = combinedText.match(/rocket-(web|shot|tagger)\.js|@dhiwise\/[^\s"']+/gi) || [];
  rocketScripts.push(...scriptMatches);
  const uniqueRocketScripts = [...new Set(rocketScripts)];
  if (uniqueRocketScripts.length > 0) {
    findings.push({
      id: "rocket_runtime_scripts",
      severity: "high",
      points: 18,
      title: `Rocket.new / DhiWise Runtime Scripts & Plugins (${uniqueRocketScripts.join(", ")})`,
      detail:
        "Injected static.rocket.new scripts and @dhiwise taggers will fail to load (or stall page load / break Vite builds) once Rocket.new infrastructure shuts down on Dec 31.",
      fix: "Remove @dhiwise/* devDependencies from package.json and delete static.rocket.new <script> tags from index.html.",
      matches: uniqueRocketScripts,
    });
  }

  // 4. Client-side exposed secret env vars (VITE_* / NEXT_PUBLIC_*)
  const leakedSecrets = [];
  const secretRegex =
    /^(VITE_|NEXT_PUBLIC_|REACT_APP_)[A-Z0-9_]*(SECRET|SERVICE_ROLE|PRIVATE|OPENAI_API_KEY|ANTHROPIC_API_KEY|STRIPE_SECRET|DATABASE_URL)\s*=.*/gim;
  let m;
  while ((m = secretRegex.exec(combinedText)) !== null) {
    leakedSecrets.push(m[0].split("=")[0].trim());
  }
  if (leakedSecrets.length > 0) {
    findings.push({
      id: "exposed_client_secrets",
      severity: "critical",
      points: 24,
      title: `Secret Keys Exposed in Public Client Env Prefixes (${[...new Set(leakedSecrets)].join(", ")})`,
      detail:
        "Variables prefixed with VITE_ or NEXT_PUBLIC_ are compiled in plaintext into browser JS bundles. Moving to Cloudflare Pages/Vercel/Netlify exposes these keys publicly unless moved to server-side functions.",
      fix: "Move service-role, OpenAI, and Stripe secret keys to server-only env vars (no VITE_/NEXT_PUBLIC_ prefix) behind an API route or Worker, and rotate any exposed keys immediately.",
      matches: [...new Set(leakedSecrets)],
    });
  }

  // 5. Missing SPA fallback routing config
  const detectedHostConfig =
    hasRoutingConfig ||
    lowerFiles.some((f) =>
      ["vercel.json", "netlify.toml", "_redirects", "wrangler.toml", "railway.json"].some((cfg) =>
        f.endsWith(cfg)
      )
    );
  if (!needsNodeServer && !detectedHostConfig) {
    findings.push({
      id: "missing_spa_rewrites",
      severity: "critical",
      points: 20,
      title: `Missing SPA Fallback Rewrites (${usesRouter ? "React/Vue Router detected" : "Static SPA"})`,
      detail:
        "Rocket.new's managed host automatically rewrote unknown paths to index.html. Without vercel.json, netlify.toml, or Cloudflare _redirects, refreshing /dashboard or magic-link /auth/callback returns HTTP 404!",
      fix: "Add vercel.json rewrites, netlify.toml /* -> /index.html 200, or public/_redirects before first deploy.",
    });
  }

  // 6. Auth / Webhook cutover dependencies (Supabase / Firebase / Stripe)
  if (usesSupabase || usesFirebase) {
    const provider = [usesSupabase && "Supabase Auth", usesFirebase && "Firebase Auth"]
      .filter(Boolean)
      .join(" + ");
    findings.push({
      id: "auth_callback_lockin",
      severity: "high",
      points: 14,
      title: `${provider} Redirect & Authorized Domain Cutover Required`,
      detail:
        "If Site URL, Redirect URLs, or Firebase Authorized Domains still reference *.rocket.new, password resets, magic links, and Google/GitHub OAuth logins will break immediately on Dec 31.",
      fix: "Add your new staging and production domains to Supabase Site URL / Redirect URLs (or Firebase Authorized Domains) BEFORE flipping DNS.",
    });
  }

  if (usesStripe) {
    findings.push({
      id: "stripe_webhook_cutover",
      severity: "medium",
      points: 10,
      title: "Stripe Webhook Endpoint URL Cutover Required",
      detail:
        "Stripe payment/subscription webhooks pointing to *.rocket.new will fail with DNS/404 errors after shutdown, breaking customer plan provisioning.",
      fix: "Create a parallel Stripe webhook endpoint pointing to your new host before cutting DNS, then disable the legacy Rocket URL.",
    });
  }

  if (pkgParseError) {
    findings.push({
      id: "invalid_package_json",
      severity: "medium",
      points: 8,
      title: "package.json Syntax Warning",
      detail: `Could not parse package.json cleanly (${pkgParseError}). Verify valid JSON before running npm install on your new host.`,
      fix: "Fix JSON syntax in package.json so CI builds succeed cleanly on Cloudflare Pages / Vercel / Railway.",
    });
  }

  // Risk score (0 = ready to migrate, 100 = high breakage risk on Dec 31)
  const riskScore = Math.min(
    100,
    findings.reduce((sum, f) => sum + f.points, 0)
  );
  const grade =
    riskScore >= 65 ? "F" : riskScore >= 45 ? "D" : riskScore >= 25 ? "C" : riskScore >= 10 ? "B" : "A";

  // Hosting target recommendations ranked for this specific app
  const recommendations = [
    {
      id: "cloudflare",
      name: "Cloudflare Pages",
      monthlyUsd: "$0/mo",
      fitScore: needsNodeServer ? 62 : 98,
      badge: needsNodeServer ? "Static / Edge Workers" : "BEST $0 SPA HOST",
      why: needsNodeServer
        ? "Unlimited free bandwidth; requires @cloudflare/next-on-pages adapter for Next.js SSR."
        : "Unlimited free bandwidth, instant global CDN, zero cold starts, drop-in public/_redirects SPA support.",
      url: "https://pages.cloudflare.com/",
    },
    {
      id: "vercel",
      name: "Vercel",
      monthlyUsd: "$0 Hobby / $20 Pro",
      fitScore: needsNodeServer ? 98 : 92,
      badge: needsNodeServer ? "BEST FOR NEXT.JS" : "1-CLICK GIT DEPLOY",
      why: needsNodeServer
        ? "Native zero-config Next.js SSR, API routes, and preview branches with 1-click GitHub sync."
        : "Fast zero-config Vite deploys using generated vercel.json SPA rewrites.",
      url: "https://vercel.com/new",
    },
    {
      id: "railway",
      name: "Railway ($20 Free Credit)",
      monthlyUsd: "~$5/mo usage",
      fitScore: needsNodeServer ? 94 : 80,
      badge: needsNodeServer ? "BEST FULL-STACK / DOCKER" : "DOCKER + DB READY · $20 CREDIT",
      why: "Ideal if your Rocket.new app needs persistent Node backends, background workers, or Postgres alongside your frontend. Affiliate link — gives you $20 Railway credit.",
      url: "https://railway.com?referralCode=9ObSep",
    },
    {
      id: "lovable",
      name: "Lovable (AI Builder Continuation)",
      monthlyUsd: "$0–$25/mo",
      fitScore: 86,
      badge: "KEEP VISUAL AI EDITS",
      why: "Rocket.new stops AI builds TODAY (Dec 5). Sync your exported GitHub repo to Lovable or Cursor to continue shipping features.",
      url: "https://lovable.dev/",
    },
    {
      id: "netlify",
      name: "Netlify",
      monthlyUsd: "$0–$19/mo",
      fitScore: needsNodeServer ? 78 : 90,
      badge: "DROP-IN SPA + FORMS",
      why: "Clean netlify.toml SPA rewrites, built-in forms, and instant rollback deploys.",
      url: "https://app.netlify.com/start",
    },
    {
      id: "hostinger",
      name: "Hostinger KVM / Cloud",
      monthlyUsd: "$4.99/mo flat",
      fitScore: 76,
      badge: "FLAT-RATE MULTI-APP",
      why: "Predictable flat monthly billing if you are rescuing 3–10 Rocket.new sites onto one Docker/Nginx VPS.",
      url: "https://www.hostinger.com/vps-hosting",
    },
  ].sort((a, b) => b.fitScore - a.fitScore);

  const projectName =
    String(pkg?.name || "rocket-app")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-") || "rocket-app";

  const targetDomain = String(customDomain || "").trim() || `app.${projectName}.com`;

  return {
    auditedAt: new Date().toISOString(),
    projectName,
    targetDomain,
    framework,
    buildCommand,
    outputDir,
    needsNodeServer,
    usesRouter,
    usesSupabase,
    usesFirebase,
    usesStripe,
    riskScore,
    grade,
    verdict:
      grade === "F"
        ? "CRITICAL DEC-31 BREAKAGE RISK"
        : grade === "D"
          ? "HIGH MIGRATION LOCK-IN"
          : grade === "C"
            ? "MODERATE FIXES NEEDED"
            : grade === "B"
              ? "MINOR CLEANUP"
              : "READY FOR ZERO-DOWNTIME CUTOVER",
    findings,
    recommendations,
    rocketUrlMatches,
    uniqueRocketScripts,
    leakedSecrets: [...new Set(leakedSecrets)],
  };
}
