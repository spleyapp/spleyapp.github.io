/**
 * PipeExit — Pipedream Dec 4-5 Breach Static-Key Blast-Radius Catalog & n8n Converter
 * 100% Client-Side, Zero-Upload, Deterministic Engine
 */

export const PROVIDERS = [
  {
    id: "openai",
    name: "OpenAI",
    category: "AI / LLM",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 10,
    keyPrefixes: ["sk-proj-", "sk-svcacct-", "sk-"],
    envHints: ["OPENAI_API_KEY", "OPENAI_KEY", "openai"],
    revokeUrl: "https://platform.openai.com/api-keys",
    auditLogHint: "Check Usage dashboard (Dec 3-5) for unexpected token spikes or batch/fine-tune jobs.",
    n8nNodeType: "@n8n/n8n-nodes-langchain.openAi",
    rotationSteps: "Create a scoped project key in OpenAI Platform -> delete the old Pipedream key immediately -> set monthly hard spending cap."
  },
  {
    id: "anthropic",
    name: "Anthropic",
    category: "AI / LLM",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 10,
    keyPrefixes: ["sk-ant-"],
    envHints: ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "anthropic"],
    revokeUrl: "https://console.anthropic.com/settings/keys",
    auditLogHint: "Inspect Anthropic Console -> Usage & Cost logs for unauthorized Claude calls since Dec 3 UTC.",
    n8nNodeType: "@n8n/n8n-nodes-langchain.anthropic",
    rotationSteps: "Disable & delete any key stored in Pipedream -> issue a fresh workspace-scoped key."
  },
  {
    id: "stripe",
    name: "Stripe",
    category: "Payments",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 10,
    keyPrefixes: ["sk_live_", "rk_live_", "whsec_"],
    envHints: ["STRIPE_SECRET_KEY", "STRIPE_API_KEY", "STRIPE_WEBHOOK_SECRET", "stripe"],
    revokeUrl: "https://dashboard.stripe.com/apikeys",
    auditLogHint: "Audit Stripe Developers -> Events & Logs (Dec 3-5) for unauthorized payouts, refunds, customer exports, or new webhook endpoints.",
    n8nNodeType: "n8n-nodes-base.stripe",
    rotationSteps: "Roll secret/restricted key with 0h expiry if suspected exposed -> rotate webhook signing secret (whsec_) when moving endpoint to n8n."
  },
  {
    id: "aws",
    name: "AWS IAM",
    category: "Cloud / Infra",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 10,
    keyPrefixes: ["AKIA", "ASIA"],
    envHints: ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "aws_s3", "aws_lambda"],
    revokeUrl: "https://console.aws.amazon.com/iam/home#/security_credentials",
    auditLogHint: "Query AWS CloudTrail for AccessKeyId events since Dec 3 UTC (especially iam:CreateUser, sts:AssumeRole, s3:GetObject).",
    n8nNodeType: "n8n-nodes-base.awsS3",
    rotationSteps: "Deactivate & delete IAM Access Key immediately -> review IAM users/policies for persistence -> switch self-hosted n8n to least-privilege IAM role."
  },
  {
    id: "supabase",
    name: "Supabase",
    category: "Database",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 10,
    keyPrefixes: ["sbp_", "sb_secret_"],
    envHints: ["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_KEY", "SUPABASE_URL", "supabase"],
    revokeUrl: "https://supabase.com/dashboard/project/_/settings/api",
    auditLogHint: "Review Postgres & Auth API logs for service_role reads bypassing RLS since Dec 3 UTC.",
    n8nNodeType: "n8n-nodes-base.supabase",
    rotationSteps: "Rotate JWT secret / service_role key & Personal Access Token (sbp_) -> never store service_role keys in third-party multi-tenant SaaS."
  },
  {
    id: "postgres",
    name: "PostgreSQL / Neon / RDS",
    category: "Database",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 10,
    keyPrefixes: ["postgres://", "postgresql://"],
    envHints: ["DATABASE_URL", "POSTGRES_URL", "PGPASSWORD", "neon.tech"],
    revokeUrl: "https://console.neon.tech/",
    auditLogHint: "Check pg_stat_activity / provider connection logs for unfamiliar IPs connecting since Dec 3 UTC.",
    n8nNodeType: "n8n-nodes-base.postgres",
    rotationSteps: "ALTER USER <role> WITH PASSWORD '...' -> restrict DB firewall/allowlist strictly to your self-hosted n8n server egress IP."
  },
  {
    id: "github",
    name: "GitHub (PAT / Fine-Grained)",
    category: "DevOps",
    authType: "PAT_WEBHOOK",
    severity: "CRITICAL",
    weight: 9,
    keyPrefixes: ["ghp_", "github_pat_", "gho_"],
    envHints: ["GITHUB_TOKEN", "GH_TOKEN", "github"],
    revokeUrl: "https://github.com/settings/tokens",
    auditLogHint: "Inspect GitHub Security Log (github.com/settings/security-log) for unexpected clones, deploy keys, or workflow edits.",
    n8nNodeType: "n8n-nodes-base.github",
    rotationSteps: "Revoke classic/fine-grained PATs AND revoke Pipedream under Authorized OAuth Apps (github.com/settings/applications)."
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    category: "Cloud / Infra",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 9,
    keyPrefixes: ["cf_"],
    envHints: ["CLOUDFLARE_API_TOKEN", "CF_API_KEY", "CLOUDFLARE_GLOBAL_KEY", "cloudflare"],
    revokeUrl: "https://dash.cloudflare.com/profile/api-tokens",
    auditLogHint: "Check Cloudflare Manage Account -> Audit Log for DNS edits, Workers deployments, or new API tokens.",
    n8nNodeType: "n8n-nodes-base.cloudflare",
    rotationSteps: "Roll or delete Cloudflare API token immediately (especially Global API Key if ever entered)."
  },
  {
    id: "shopify",
    name: "Shopify Admin API",
    category: "Commerce",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 9,
    keyPrefixes: ["shpat_", "shpca_", "shppa_"],
    envHints: ["SHOPIFY_ACCESS_TOKEN", "SHOPIFY_API_SECRET", "shopify"],
    revokeUrl: "https://admin.shopify.com/",
    auditLogHint: "Check Shopify Admin activity logs for order exports, discount creation, or script/theme edits.",
    n8nNodeType: "n8n-nodes-base.shopify",
    rotationSteps: "Rotate custom app Admin API access token (shpat_) immediately and uninstall Pipedream app grant."
  },
  {
    id: "twilio",
    name: "Twilio",
    category: "Comms",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 9,
    keyPrefixes: ["SK", "AC"],
    envHints: ["TWILIO_AUTH_TOKEN", "TWILIO_API_KEY", "TWILIO_ACCOUNT_SID", "twilio"],
    revokeUrl: "https://console.twilio.com/us1/account/keys-credentials/api-keys",
    auditLogHint: "Check Twilio Messaging/Voice logs for SMS pumping / toll-fraud traffic spikes Dec 3-5.",
    n8nNodeType: "n8n-nodes-base.twilio",
    rotationSteps: "Promote secondary Auth Token -> delete primary token (or revoke restricted SK* API keys)."
  },
  {
    id: "resend",
    name: "Resend",
    category: "Email",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 8,
    keyPrefixes: ["re_"],
    envHints: ["RESEND_API_KEY", "resend"],
    revokeUrl: "https://resend.com/api-keys",
    auditLogHint: "Check Resend Emails log for unauthorized phishing/spam sends that could burn domain reputation.",
    n8nNodeType: "n8n-nodes-base.httpRequest",
    rotationSteps: "Delete exposed re_ key in Resend dashboard -> create sending-only domain-restricted key for n8n."
  },
  {
    id: "sendgrid",
    name: "SendGrid",
    category: "Email",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 8,
    keyPrefixes: ["SG."],
    envHints: ["SENDGRID_API_KEY", "sendgrid"],
    revokeUrl: "https://app.sendgrid.com/settings/api_keys",
    auditLogHint: "Inspect SendGrid Email Activity for unauthorized sends or subuser creation since Dec 3 UTC.",
    n8nNodeType: "n8n-nodes-base.sendGrid",
    rotationSteps: "Delete SG.* API key immediately -> issue restricted Mail Send key."
  },
  {
    id: "perplexity",
    name: "Perplexity / Perplexity Computer",
    category: "AI / LLM",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 9,
    keyPrefixes: ["pplx-"],
    envHints: ["PERPLEXITY_API_KEY", "PPLX_API_KEY", "perplexity"],
    revokeUrl: "https://www.perplexity.ai/settings/api",
    auditLogHint: "Perplexity disabled Pipedream connectors on Dec 5 and urged all users to rotate static keys stored via Pipedream.",
    n8nNodeType: "n8n-nodes-base.httpRequest",
    rotationSteps: "Regenerate pplx-* API key AND rotate every downstream static API key you ever connected through Perplexity Computer -> Pipedream."
  },
  {
    id: "vercel",
    name: "Vercel",
    category: "Cloud / Infra",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 8,
    keyPrefixes: [],
    envHints: ["VERCEL_TOKEN", "vercel"],
    revokeUrl: "https://vercel.com/account/tokens",
    auditLogHint: "Check Vercel Activity & Team Logs for env-var reads or rogue deployments.",
    n8nNodeType: "n8n-nodes-base.httpRequest",
    rotationSteps: "Revoke Vercel access token immediately -> audit project env vars if token had full scope."
  },
  {
    id: "mongodb",
    name: "MongoDB Atlas",
    category: "Database",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 9,
    keyPrefixes: ["mongodb+srv://", "mongodb://"],
    envHints: ["MONGODB_URI", "MONGO_URL", "mongodb"],
    revokeUrl: "https://cloud.mongodb.com/",
    auditLogHint: "Review Atlas Access History & Database Access logs for external IPs since Dec 3 UTC.",
    n8nNodeType: "n8n-nodes-base.mongoDb",
    rotationSteps: "Rotate DB user password & Atlas API key -> remove 0.0.0.0/0 from Network Access list."
  },
  {
    id: "airtable",
    name: "Airtable",
    category: "CRM / Data",
    authType: "PAT_WEBHOOK",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: ["pat"],
    envHints: ["AIRTABLE_API_KEY", "AIRTABLE_PAT", "airtable"],
    revokeUrl: "https://airtable.com/create/tokens",
    auditLogHint: "Check Airtable Enterprise audit logs / base revision history for unexpected exports.",
    n8nNodeType: "n8n-nodes-base.airtable",
    rotationSteps: "Revoke Airtable Personal Access Token (pat*) & disconnect Pipedream OAuth integration."
  },
  {
    id: "notion",
    name: "Notion",
    category: "Productivity",
    authType: "PAT_WEBHOOK",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: ["secret_", "ntn_"],
    envHints: ["NOTION_API_KEY", "NOTION_TOKEN", "notion"],
    revokeUrl: "https://www.notion.so/profile/integrations",
    auditLogHint: "Check Notion workspace audit log for bulk page reads/exports since Dec 3.",
    n8nNodeType: "n8n-nodes-base.notion",
    rotationSteps: "Refresh internal integration secret (ntn_/secret_) AND disconnect Pipedream under My Connections."
  },
  {
    id: "linear",
    name: "Linear",
    category: "DevOps",
    authType: "PAT_WEBHOOK",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: ["lin_api_"],
    envHints: ["LINEAR_API_KEY", "linear"],
    revokeUrl: "https://linear.app/settings/api",
    auditLogHint: "Review Linear Security -> Audit Log for unexpected API tokens or issue exports.",
    n8nNodeType: "n8n-nodes-base.linear",
    rotationSteps: "Revoke lin_api_* key & remove Pipedream under Authorized Applications."
  },
  {
    id: "discord",
    name: "Discord (Bot / Webhook)",
    category: "Comms",
    authType: "PAT_WEBHOOK",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: ["https://discord.com/api/webhooks/"],
    envHints: ["DISCORD_BOT_TOKEN", "DISCORD_WEBHOOK_URL", "discord"],
    revokeUrl: "https://discord.com/developers/applications",
    auditLogHint: "Check Discord Server Audit Log for unauthorized bot messages or webhook posts.",
    n8nNodeType: "n8n-nodes-base.discord",
    rotationSteps: "Reset Discord Bot Token in Developer Portal & delete/recreate any Discord Webhook URLs stored in Pipedream."
  },
  {
    id: "datadog",
    name: "Datadog",
    category: "Observability",
    authType: "STATIC_KEY",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: [],
    envHints: ["DD_API_KEY", "DD_APP_KEY", "DATADOG_API_KEY", "datadog"],
    revokeUrl: "https://app.datadoghq.com/organization-settings/api-keys",
    auditLogHint: "Inspect Datadog Audit Trail for unusual metric/log queries.",
    n8nNodeType: "n8n-nodes-base.httpRequest",
    rotationSteps: "Revoke both Datadog API Key and Application Key stored in Pipedream."
  },
  {
    id: "posthog",
    name: "PostHog",
    category: "Observability",
    authType: "STATIC_KEY",
    severity: "HIGH",
    weight: 6,
    keyPrefixes: ["phx_", "phc_"],
    envHints: ["POSTHOG_API_KEY", "POSTHOG_PERSONAL_KEY", "posthog"],
    revokeUrl: "https://app.posthog.com/settings/user-api-keys",
    auditLogHint: "Check PostHog Activity logs for personal API key (phx_) exports.",
    n8nNodeType: "n8n-nodes-base.postHog",
    rotationSteps: "Revoke personal API keys (phx_) immediately (project public capture keys phc_ are lower risk)."
  },
  {
    id: "mailgun",
    name: "Mailgun",
    category: "Email",
    authType: "STATIC_KEY",
    severity: "CRITICAL",
    weight: 8,
    keyPrefixes: ["key-"],
    envHints: ["MAILGUN_API_KEY", "mailgun"],
    revokeUrl: "https://app.mailgun.com/settings/api_security",
    auditLogHint: "Check Mailgun Sending Logs for unauthorized outbound traffic Dec 3-5.",
    n8nNodeType: "n8n-nodes-base.mailgun",
    rotationSteps: "Delete Mailgun private/domain API key and issue a new domain-scoped key."
  },
  {
    id: "slack",
    name: "Slack",
    category: "Comms",
    authType: "OAUTH_TOKEN",
    severity: "MODERATE",
    weight: 6,
    keyPrefixes: ["xoxb-", "xoxp-", "https://hooks.slack.com/"],
    envHints: ["SLACK_BOT_TOKEN", "SLACK_WEBHOOK_URL", "slack"],
    revokeUrl: "https://api.slack.com/apps",
    auditLogHint: "Check Slack Workspace Audit Logs (if Enterprise/Business+) or app channel access; if you pasted a static xoxb-/xoxp- token or Incoming Webhook URL, treat as CRITICAL.",
    n8nNodeType: "n8n-nodes-base.slack",
    rotationSteps: "Remove Pipedream app authorization in Slack workspace settings; rotate any manually pasted xoxb-/webhook URLs."
  },
  {
    id: "hubspot",
    name: "HubSpot",
    category: "CRM / Data",
    authType: "OAUTH_TOKEN",
    severity: "MODERATE",
    weight: 6,
    keyPrefixes: ["pat-na1-", "pat-eu1-"],
    envHints: ["HUBSPOT_ACCESS_TOKEN", "HUBSPOT_API_KEY", "hubspot"],
    revokeUrl: "https://app.hubspot.com/private-apps",
    auditLogHint: "Check HubSpot Settings -> Account Defaults -> Audit Logs for CRM contact exports. Private App tokens (pat-*) require immediate rotation.",
    n8nNodeType: "n8n-nodes-base.hubspot",
    rotationSteps: "Disconnect Pipedream under Connected Apps; if using a Private App token (pat-*), rotate it immediately."
  },
  {
    id: "google",
    name: "Google Workspace / Sheets / Gmail",
    category: "Productivity",
    authType: "OAUTH_TOKEN",
    severity: "MODERATE",
    weight: 6,
    keyPrefixes: [],
    envHints: ["GOOGLE_SERVICE_ACCOUNT", "google_sheets", "gmail", "google_drive"],
    revokeUrl: "https://myaccount.google.com/permissions",
    auditLogHint: "Check Google Account Third-Party Access & Workspace Audit Log. If a Service Account JSON private_key was uploaded, rotate immediately!",
    n8nNodeType: "n8n-nodes-base.googleSheets",
    rotationSteps: "Revoke Pipedream access at myaccount.google.com/permissions; delete any static Service Account JSON keys in GCP IAM."
  },
  {
    id: "salesforce",
    name: "Salesforce",
    category: "CRM / Data",
    authType: "OAUTH_TOKEN",
    severity: "MODERATE",
    weight: 6,
    keyPrefixes: [],
    envHints: ["SALESFORCE_CLIENT_SECRET", "salesforce"],
    revokeUrl: "https://login.salesforce.com/",
    auditLogHint: "Review Setup -> Connected Apps OAuth Usage & Login History for unexpected API sessions.",
    n8nNodeType: "n8n-nodes-base.salesforce",
    rotationSteps: "Revoke Pipedream Connected App OAuth tokens in Salesforce Setup."
  },
  {
    id: "jira",
    name: "Jira / Atlassian",
    category: "DevOps",
    authType: "PAT_WEBHOOK",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: ["ATATT3x"],
    envHints: ["JIRA_API_TOKEN", "ATLASSIAN_API_TOKEN", "jira"],
    revokeUrl: "https://id.atlassian.com/manage-profile/security/api-tokens",
    auditLogHint: "Check Atlassian Admin Audit Log for API token usage Dec 3-5.",
    n8nNodeType: "n8n-nodes-base.jira",
    rotationSteps: "Revoke Atlassian API token (ATATT*) AND disconnect Pipedream under Connected Apps."
  },
  {
    id: "custom_webhook",
    name: "Custom Pipedream Webhooks / HTTP Secrets",
    category: "Webhooks",
    authType: "PAT_WEBHOOK",
    severity: "HIGH",
    weight: 7,
    keyPrefixes: ["Bearer ", "x-api-key", "m.pipedream.net"],
    envHints: ["PIPEDREAM_API_KEY", "WEBHOOK_SECRET", "INTERNAL_API_KEY", "m.pipedream.net"],
    revokeUrl: "https://pipedream.com/settings/account",
    auditLogHint: "Inventory every internal microservice secret / Bearer token stored in Pipedream Environment Variables or step props.",
    n8nNodeType: "n8n-nodes-base.webhook",
    rotationSteps: "Rotate internal Bearer/HMAC tokens and point upstream webhooks (Stripe/GitHub/Shopify) to your new n8n webhook URL or Cloudflare Worker shim."
  }
];

export const DEMO_PAYLOADS = {
  saasBilling: {
    label: "SaaS Billing + AI Triage Pipeline",
    providers: ["stripe", "openai", "supabase", "slack", "resend", "custom_webhook"],
    raw: JSON.stringify(
      {
        name: "Stripe Payment -> OpenAI Triage -> Supabase + Slack + Resend",
        org: "acme-saas-prod",
        trigger: {
          type: "http",
          endpoint: "https://eo9x8a1b2c3d4e5.m.pipedream.net",
          description: "Stripe invoice.paid webhook receiver"
        },
        env_vars: [
          "STRIPE_SECRET_KEY=sk_live_REDACTED_EXAMPLE_DO_NOT_USE",
          "OPENAI_API_KEY=sk-proj-REDACTED_EXAMPLE_DO_NOT_USE",
          "SUPABASE_SERVICE_ROLE_KEY=sbp_REDACTED_EXAMPLE_DO_NOT_USE",
          "RESEND_API_KEY=re_REDACTED_EXAMPLE_DO_NOT_USE",
          "SLACK_BOT_TOKEN=xoxb-REDACTED_EXAMPLE"
        ],
        steps: [
          {
            namespace: "verify_stripe_event",
            type: "nodejs",
            code: "export default defineComponent({ async run({ steps, $ }) { const evt = steps.trigger.event.body; if (!evt?.data?.object) return $.flow.exit('No payload'); return { email: evt.data.object.customer_email, amount: evt.data.object.amount_paid / 100 }; } })"
          },
          {
            namespace: "openai_classify_tier",
            app: "openai",
            action: "chat",
            model: "gpt-4o-mini"
          },
          {
            namespace: "supabase_upsert_customer",
            app: "supabase",
            action: "upsert_row",
            table: "customers"
          },
          {
            namespace: "slack_notify_sales",
            app: "slack",
            action: "send_message_to_channel",
            channel: "#revenue-alerts"
          },
          {
            namespace: "resend_welcome_email",
            app: "resend",
            action: "send_email"
          }
        ]
      },
      null,
      2
    )
  },
  perplexityAgent: {
    label: "Perplexity Connector + CRM Sync",
    providers: ["perplexity", "anthropic", "github", "notion", "hubspot", "discord"],
    raw: `# Pipedream / Perplexity Computer Connected Stack (.env export)
PERPLEXITY_API_KEY=pplx-REDACTED_EXAMPLE_KEY
ANTHROPIC_API_KEY=sk-ant-REDACTED_EXAMPLE_KEY
GITHUB_TOKEN=ghp_REDACTED_EXAMPLE_KEY
NOTION_API_KEY=ntn_REDACTED_EXAMPLE_KEY
HUBSPOT_ACCESS_TOKEN=pat-na1-REDACTED_EXAMPLE_KEY
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/1234567890/REDACTED
PIPEDREAM_WEBHOOK_URL=https://eo4z9y8x7w6v5u4.m.pipedream.net

# Workflow Steps:
# 1. Cron schedule: every 15 minutes (*/15 * * * *)
# 2. HTTP fetch GitHub issues & Perplexity research digest
# 3. Anthropic Claude summary node
# 4. Sync leads into HubSpot + Notion database + Discord #ops-feed`
  }
};

export function analyzeBlastRadius(rawText = "", selectedIds = []) {
  const text = String(rawText || "");
  const lower = text.toLowerCase();
  const matchedMap = new Map();

  for (const p of PROVIDERS) {
    const reasons = [];
    if (selectedIds.includes(p.id)) {
      reasons.push("Selected in workspace inventory");
    }
    for (const prefix of p.keyPrefixes) {
      if (prefix && text.includes(prefix)) {
        reasons.push(`Detected key/URL pattern "${prefix}*"`);
      }
    }
    for (const hint of p.envHints) {
      if (hint && lower.includes(hint.toLowerCase())) {
        if (!reasons.some((r) => r.includes(hint))) {
          reasons.push(`Matched config/workflow reference "${hint}"`);
        }
      }
    }
    if (reasons.length > 0) {
      // Elevate OAuth providers if a static token pattern was explicitly pasted
      let effectiveAuth = p.authType;
      let effectiveSeverity = p.severity;
      if (
        p.authType === "OAUTH_TOKEN" &&
        p.keyPrefixes.some((pfx) => pfx && text.includes(pfx))
      ) {
        effectiveAuth = "STATIC_KEY";
        effectiveSeverity = "CRITICAL";
        reasons.push("Elevated to CRITICAL: static/webhook credential pattern detected in pasted config");
      }
      matchedMap.set(p.id, {
        ...p,
        effectiveAuth,
        effectiveSeverity,
        reasons
      });
    }
  }

  // Extract pipedream webhook URLs & runtime constructs
  const webhookUrls = Array.from(
    new Set(text.match(/https?:\/\/[a-z0-9.-]*pipedream\.net[^\s"'`)]*/gi) || [])
  );
  const usesRespond = /\$\.respond\b/.test(text);
  const usesFlowExit = /\$\.flow\.exit\b/.test(text);
  const usesCheckpoint = /\$checkpoint\b/.test(text);
  const usesPerplexity = /perplexity/i.test(text) || selectedIds.includes("perplexity");

  const findings = Array.from(matchedMap.values()).sort((a, b) => {
    const rank = { CRITICAL: 3, HIGH: 2, MODERATE: 1 };
    const diff = (rank[b.effectiveSeverity] || 0) - (rank[a.effectiveSeverity] || 0);
    return diff !== 0 ? diff : b.weight - a.weight;
  });

  const criticalCount = findings.filter((f) => f.effectiveSeverity === "CRITICAL").length;
  const highCount = findings.filter((f) => f.effectiveSeverity === "HIGH").length;
  const oauthCount = findings.filter((f) => f.effectiveAuth === "OAUTH_TOKEN").length;
  const staticKeyCount = findings.filter((f) => f.effectiveAuth === "STATIC_KEY").length;

  let riskScore = Math.min(
    100,
    criticalCount * 22 + highCount * 12 + oauthCount * 6 + webhookUrls.length * 5
  );
  if (findings.length === 0 && text.trim().length > 0) riskScore = 15;

  let riskGrade = "A";
  let riskHeadline = "No Exposed Providers Selected Yet";
  if (criticalCount >= 3 || riskScore >= 75) {
    riskGrade = "F";
    riskHeadline = "SEVERE STATIC-KEY EXPOSURE — ROTATE CRITICAL KEYS IMMEDIATELY";
  } else if (criticalCount >= 1 || riskScore >= 45) {
    riskGrade = "D";
    riskHeadline = "HIGH EXPOSURE — STATIC API KEYS REQUIRE IMMEDIATE ROTATION";
  } else if (highCount >= 1 || riskScore >= 20) {
    riskGrade = "C";
    riskHeadline = "MODERATE EXPOSURE — ROTATE PATS & REVOKE OAUTH GRANTS";
  } else if (findings.length > 0) {
    riskGrade = "B";
    riskHeadline = "OAUTH-ONLY EXPOSURE — REVOKE PIPEDREAM APP GRANTS & AUDIT LOGS";
  }

  return {
    generatedAt: new Date().toISOString(),
    riskGrade,
    riskScore,
    riskHeadline,
    counts: {
      total: findings.length,
      critical: criticalCount,
      high: highCount,
      staticKeys: staticKeyCount,
      oauthTokens: oauthCount,
      pipedreamWebhooks: webhookUrls.length
    },
    webhookUrls,
    migrationFlags: {
      usesRespond,
      usesFlowExit,
      usesCheckpoint,
      usesPerplexity
    },
    findings
  };
}

export function convertPipedreamToN8n(rawText = "", selectedIds = []) {
  const text = String(rawText || "").trim();
  let parsed = null;
  if (text.startsWith("{")) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  const workflowName =
    parsed?.name ||
    (selectedIds.includes("perplexity")
      ? "PipeExit Migrated — Perplexity & CRM Hardened n8n Workflow"
      : "PipeExit Migrated — Hardened Self-Hosted n8n Workflow");

  const nodes = [];
  const notes = [];
  let x = 220;
  const y = 300;
  let idSeq = 1;

  const nextId = () => `pipeexit-node-${idSeq++}`;

  // 1. Determine Trigger Node
  const lower = text.toLowerCase();
  const isCron =
    parsed?.trigger?.type === "timer" ||
    parsed?.trigger?.type === "cron" ||
    /\*\/\d+\s+\*\s+\*\s+\*\s+\*/.test(text) ||
    /\bcron\b|\bschedule\b/i.test(text);

  if (isCron) {
    nodes.push({
      id: nextId(),
      name: "Schedule Trigger",
      type: "n8n-nodes-base.scheduleTrigger",
      typeVersion: 1.2,
      position: [x, y],
      parameters: {
        rule: {
          interval: [{ field: "minutes", minutesInterval: 15 }]
        }
      }
    });
    notes.push("Mapped Pipedream timer/cron trigger -> n8n Schedule Trigger (adjust interval as needed).");
  } else {
    const usesRespond = /\$\.respond\b/.test(text);
    nodes.push({
      id: nextId(),
      name: "Webhook Trigger",
      type: "n8n-nodes-base.webhook",
      typeVersion: 2,
      position: [x, y],
      webhookId: "pipeexit-migrated-webhook",
      parameters: {
        httpMethod: "POST",
        path: "pipeexit-cutover",
        responseMode: usesRespond ? "responseNode" : "onReceived",
        options: {}
      }
    });
    notes.push(
      usesRespond
        ? "Detected $.respond(): configured Webhook Trigger in 'responseNode' mode + appended Respond to Webhook node."
        : "Mapped Pipedream *.m.pipedream.net HTTP trigger -> n8n Webhook Trigger (/webhook/pipeexit-cutover). Point upstream webhooks or Cloudflare Worker shim here."
    );
  }
  x += 260;

  // 2. Build Action Steps from parsed JSON steps OR inferred from text + selectedIds
  const rawSteps = Array.isArray(parsed?.steps) ? parsed.steps : [];

  if (rawSteps.length > 0) {
    for (const step of rawSteps) {
      const label = step.namespace || step.name || step.app || `step_${idSeq}`;
      const appLower = String(step.app || step.type || label).toLowerCase();

      if (appLower.includes("node") || appLower.includes("code") || step.code) {
        nodes.push({
          id: nextId(),
          name: label,
          type: "n8n-nodes-base.code",
          typeVersion: 2,
          position: [x, y],
          parameters: {
            mode: "runOnceForAllItems",
            jsCode:
              "// Migrated from Pipedream Node.js step: " +
              label +
              "\n// Replace steps.trigger.event.body with $input.first().json.body\n// Replace $.flow.exit() with: return [];\nconst body = $input.first().json.body || $input.first().json;\nreturn [{ json: { ...body, migratedBy: 'PipeExit', verifiedAt: new Date().toISOString() } }];"
          }
        });
        notes.push(
          `Step '${label}' (Node.js): translated Pipedream defineComponent -> n8n Code node. Replace 'steps.trigger.event.body' with '$input.first().json.body' and '$.flow.exit()' with 'return []'.`
        );
      } else {
        const provider =
          PROVIDERS.find(
            (p) =>
              appLower.includes(p.id) ||
              p.envHints.some((h) => appLower.includes(h.toLowerCase()))
          ) || null;
        nodes.push(buildProviderN8nNode(nextId(), label, provider, [x, y], step));
        if (provider) {
          notes.push(
            `Step '${label}' (${provider.name}): bind a FRESH rotated credential inside n8n encrypted Credentials Vault (never reuse the pre-Dec-5 Pipedream key!).`
          );
        }
      }
      x += 260;
    }
  } else {
    // Infer steps cleanly from detected providers & text
    const blast = analyzeBlastRadius(text, selectedIds);
    const ordered = blast.findings.filter((f) => f.id !== "custom_webhook");

    if (ordered.length === 0) {
      nodes.push({
        id: nextId(),
        name: "Transform Payload (Code)",
        type: "n8n-nodes-base.code",
        typeVersion: 2,
        position: [x, y],
        parameters: {
          mode: "runOnceForAllItems",
          jsCode:
            "const payload = $input.first().json;\nreturn [{ json: { ...payload, migratedFrom: 'pipedream' } }];"
        }
      });
      x += 260;
      nodes.push({
        id: nextId(),
        name: "HTTP Target Request",
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [x, y],
        parameters: {
          method: "POST",
          url: "https://api.example.com/v1/ingest",
          authentication: "genericCredentialType",
          genericAuthType: "httpHeaderAuth",
          sendBody: true,
          specifyBody: "json",
          jsonBody: "={{ $json }}"
        }
      });
      x += 260;
      notes.push("Generated starter Webhook -> Code -> Authenticated HTTP Request skeleton (select providers in Tab 1 to auto-wire provider-specific n8n nodes).");
    } else {
      for (const f of ordered.slice(0, 8)) {
        nodes.push(buildProviderN8nNode(nextId(), `${f.name} Step`, f, [x, y], {}));
        notes.push(
          `Auto-wired ${f.name} (${f.n8nNodeType}): create a brand-new rotated credential in n8n Credentials Vault before activating.`
        );
        x += 260;
      }
    }
  }

  // If $.respond was detected, append Respond to Webhook node
  if (/\$\.respond\b/.test(text)) {
    nodes.push({
      id: nextId(),
      name: "Respond to Webhook",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.1,
      position: [x, y],
      parameters: {
        respondWith: "json",
        responseBody: "={{ { ok: true, migratedFrom: 'pipedream', data: $json } }}"
      }
    });
  }

  // Wire sequential connections cleanly
  const connections = {};
  for (let i = 0; i < nodes.length - 1; i++) {
    connections[nodes[i].name] = {
      main: [[{ node: nodes[i + 1].name, type: "main", index: 0 }]]
    };
  }

  if (/\$checkpoint\b/.test(text)) {
    notes.push("Detected $checkpoint state usage: migrate to n8n Workflow Static Data ($getWorkflowStaticData('global')) or external Redis/Postgres.");
  }
  notes.push("SECURITY HARDENING: Set N8N_BLOCK_ENV_ACCESS_IN_NODE=true and a 64-char random N8N_ENCRYPTION_KEY in production (audit your final JSON free at https://stackbay.netlify.app or via `npx -y github:spleyapp/stackbay-mcp`).");

  const workflow = {
    name: workflowName,
    nodes,
    connections,
    active: false,
    settings: {
      executionOrder: "v1",
      saveManualExecutions: true,
      callerPolicy: "workflowsFromSameOwner"
    },
    pinData: {},
    meta: {
      generatedBy: "PipeExit (https://spleyapp.github.io/pipe-exit/)",
      securityNotice: "ZERO secrets embedded. Attach freshly rotated credentials in n8n before enabling."
    }
  };

  return { workflow, notes, nodeCount: nodes.length };
}

function buildProviderN8nNode(id, name, provider, position, stepMeta) {
  if (!provider) {
    return {
      id,
      name,
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position,
      parameters: {
        method: "POST",
        url: "https://api.example.com/endpoint",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ $json }}"
      }
    };
  }

  if (provider.id === "openai") {
    return {
      id,
      name,
      type: provider.n8nNodeType,
      typeVersion: 1.8,
      position,
      parameters: {
        resource: "text",
        operation: "message",
        modelId: { __rl: true, mode: "list", value: stepMeta.model || "gpt-4o-mini" },
        messages: {
          values: [{ content: "={{ JSON.stringify($json) }}" }]
        }
      },
      credentials: { openAiApi: { id: "REPLACE_WITH_ROTATED_OPENAI_CRED", name: "OpenAI (Rotated Post-Dec5)" } }
    };
  }

  if (provider.id === "slack") {
    return {
      id,
      name,
      type: provider.n8nNodeType,
      typeVersion: 2.2,
      position,
      parameters: {
        resource: "message",
        operation: "post",
        select: "channel",
        channelId: { __rl: true, mode: "name", value: stepMeta.channel || "#ops-alerts" },
        text: "={{ 'PipeExit Cutover Event: ' + JSON.stringify($json) }}"
      },
      credentials: { slackOAuth2Api: { id: "REPLACE_WITH_NEW_SLACK_OAUTH", name: "Slack OAuth (Fresh)" } }
    };
  }

  if (provider.id === "supabase") {
    return {
      id,
      name,
      type: provider.n8nNodeType,
      typeVersion: 1,
      position,
      parameters: {
        operation: "create",
        tableId: stepMeta.table || "events",
        dataToSend: "autoMapInputData"
      },
      credentials: { supabaseApi: { id: "REPLACE_WITH_ROTATED_SUPABASE_CRED", name: "Supabase (Rotated Post-Dec5)" } }
    };
  }

  if (provider.id === "resend") {
    return {
      id,
      name,
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position,
      parameters: {
        method: "POST",
        url: "https://api.resend.com/emails",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ { from: 'ops@yourdomain.com', to: [$json.email || 'ops@yourdomain.com'], subject: 'Automated Notification', text: JSON.stringify($json) } }}"
      },
      credentials: { httpHeaderAuth: { id: "REPLACE_WITH_ROTATED_RESEND_KEY", name: "Resend Bearer (Rotated Post-Dec5)" } }
    };
  }

  return {
    id,
    name,
    type: provider.n8nNodeType || "n8n-nodes-base.httpRequest",
    typeVersion: 1,
    position,
    parameters: {
      notes: `Migrated ${provider.name} step — configure operation & attach freshly rotated credential.`
    }
  };
}
