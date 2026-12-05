/**
 * ModelCliff Deterministic OpenAI & Gemini Triple-Cliff Code/Config Auditor
 * Pure ESM — runs 100% client-side in the browser (zero upload) AND in Node 22 tests.
 *
 * Cliffs tracked (as of Dec 5, 2026):
 *  - Dec 11, 2026 (6 days):  gpt-5, gpt-5-mini, gpt-5-nano, gpt-5-pro, o3, o3-pro (+ Flex tier killed on gpt-6.2-sol)
 *  - Dec 15, 2026 (10 days): gemini-4-argon silent reroute
 *  - Jan 6, 2027  (32 days): tts-1, tts-1-hd, gpt-4o-mini-tts + /v1/audio/speech REST killed (-> WebSocket PCM!)
 *  - Jan 14, 2027 (40 days): gpt-4o, gpt-4o-mini, gpt-4.1, gpt-4.1-mini (+ ft:* fine-tunes) -> gpt-6-luna breaks temperature+tools!
 */

export const CLIFF_DATES = {
  dec11: {
    id: "dec11",
    dateUtc: "2026-12-11T00:00:00Z",
    label: "Dec 11, 2026",
    title: "gpt-5 / o3 Hard Shutdown + Flex Tier Killed",
    severity: "CRITICAL",
  },
  dec15: {
    id: "dec15",
    dateUtc: "2026-12-15T00:00:00Z",
    label: "Dec 15, 2026",
    title: "gemini-4-argon Silent Reroute",
    severity: "HIGH",
  },
  jan6: {
    id: "jan6",
    dateUtc: "2027-01-06T00:00:00Z",
    label: "Jan 6, 2027",
    title: "tts-1 / /v1/audio/speech REST Death (WebSocket PCM Forced)",
    severity: "CRITICAL",
  },
  jan14: {
    id: "jan14",
    dateUtc: "2027-01-14T00:00:00Z",
    label: "Jan 14, 2027",
    title: "gpt-4o / gpt-4.1 Hard Shutdown -> gpt-6-luna Reasoning Break",
    severity: "HIGH",
  },
};

const MODEL_RULES = [
  {
    cliff: "dec11",
    model: "gpt-5-pro",
    regex: /\bgpt-5-pro(?:-\d{4}-\d{2}-\d{2})?\b/g,
    replacement: "gpt-6.2-sol (Responses API + reasoning.mode: 'pro')",
    schemaBreak:
      "Cannot swap string in Chat Completions — requires Responses API (`/v1/responses`) with `reasoning: { mode: 'pro' }`.",
    oldInputPer1M: 15.0,
    newInputPer1M: 12.0,
  },
  {
    cliff: "dec11",
    model: "gpt-5-mini",
    regex: /\bgpt-5-mini(?:-\d{4}-\d{2}-\d{2})?\b/g,
    replacement: "gpt-6-luna-mini (or claude-4.5-haiku)",
    schemaBreak: "Hard 404 after Dec 11; verify reasoning_effort & max_completion_tokens.",
    oldInputPer1M: 0.25,
    newInputPer1M: 0.30,
  },
  {
    cliff: "dec11",
    model: "gpt-5-nano",
    regex: /\bgpt-5-nano(?:-\d{4}-\d{2}-\d{2})?\b/g,
    replacement: "gpt-6-luna-nano (or gemini-4-flash)",
    schemaBreak: "Hard 404 after Dec 11; check JSON schema strictness.",
    oldInputPer1M: 0.05,
    newInputPer1M: 0.08,
  },
  {
    cliff: "dec11",
    model: "gpt-5",
    regex: /\bgpt-5(?:-\d{4}-\d{2}-\d{2})?(?!-(?:mini|nano|pro))\b/g,
    replacement: "gpt-6.2-sol (Standard tier — Flex tier REMOVED)",
    schemaBreak:
      "Hard 404 after Dec 11. Note: OpenAI removed `service_tier: 'flex'` on `gpt-6.2-sol` (2x batch/background bill spike if using Flex!).",
    oldInputPer1M: 1.25,
    newInputPer1M: 2.50,
  },
  {
    cliff: "dec11",
    model: "o3-pro",
    regex: /\bo3-pro(?:-\d{4}-\d{2}-\d{2})?\b/g,
    replacement: "gpt-6.2-sol (Responses API + reasoning: { mode: 'pro' })",
    schemaBreak: "Hard 404 after Dec 11; requires `/v1/responses` migration.",
    oldInputPer1M: 20.0,
    newInputPer1M: 12.0,
  },
  {
    cliff: "dec11",
    model: "o3",
    regex: /\bo3(?:-\d{4}-\d{2}-\d{2})?(?!-pro)\b/g,
    replacement: "gpt-6-luna (reasoning_effort: 'high')",
    schemaBreak: "Hard 404 after Dec 11; strip legacy `max_tokens` in favor of `max_completion_tokens`.",
    oldInputPer1M: 2.0,
    newInputPer1M: 2.5,
  },
  {
    cliff: "dec15",
    model: "gemini-4-argon",
    regex: /\bgemini-4-argon(?:-[a-z0-9-]+)?\b/g,
    replacement: "gemini-4.5-pro (explicit pin)",
    schemaBreak: "Silent model reroute on Dec 15 can alter structured-output JSON & latency SLAs.",
    oldInputPer1M: 1.25,
    newInputPer1M: 1.5,
  },
  {
    cliff: "jan6",
    model: "tts-1-hd",
    regex: /\btts-1-hd\b/g,
    replacement: "ElevenLabs Turbo v2.5 / Kokoro-FastAPI (or WebSocket gpt-realtime-2.1-mini)",
    schemaBreak:
      "PROTOCOL DEATH: `/v1/audio/speech` REST dies Jan 6! `gpt-realtime-2.1-mini` ONLY runs over stateful WebSocket `/v1/realtime` emitting raw base64 PCM.",
    oldInputPer1M: 30.0,
    newInputPer1M: 18.0,
  },
  {
    cliff: "jan6",
    model: "tts-1",
    regex: /\btts-1(?!-hd)\b/g,
    replacement: "ElevenLabs Flash v2.5 / Kokoro-FastAPI (or WebSocket gpt-realtime-2.1-mini)",
    schemaBreak:
      "PROTOCOL DEATH: `/v1/audio/speech` REST dies Jan 6! Drop-in REST shim required unless rewriting to WebSocket PCM.",
    oldInputPer1M: 15.0,
    newInputPer1M: 12.0,
  },
  {
    cliff: "jan6",
    model: "gpt-4o-mini-tts",
    regex: /\bgpt-4o-mini-tts(?:-\d{4}-\d{2}-\d{2})?\b/g,
    replacement: "ElevenLabs Flash v2.5 / Kokoro-FastAPI / gpt-realtime-2.1-mini WebSocket",
    schemaBreak:
      "PROTOCOL DEATH: `/v1/audio/speech` REST endpoint shuts down Jan 6. Requires REST adapter shim or WebSocket rewrite.",
    oldInputPer1M: 12.0,
    newInputPer1M: 12.0,
  },
  {
    cliff: "jan14",
    model: "gpt-4o-mini",
    regex: /\b(?:ft:)?gpt-4o-mini(?:-\d{4}-\d{2}-\d{2})?(?!-tts)\b/g,
    replacement: "gpt-6-luna-mini (WITH reasoning_effort: 'none')",
    schemaBreak:
      "SCHEMA BREAK: `gpt-6-luna` enables reasoning ON by default, rejecting/altering `temperature` + `tools` payloads unless `reasoning_effort: 'none'` is injected!",
    oldInputPer1M: 0.15,
    newInputPer1M: 0.30,
  },
  {
    cliff: "jan14",
    model: "gpt-4o",
    regex: /\b(?:ft:)?gpt-4o(?:-\d{4}-\d{2}-\d{2})?(?!-mini)\b/g,
    replacement: "gpt-6-luna (WITH reasoning_effort: 'none') or claude-4.5-sonnet",
    schemaBreak:
      "SCHEMA BREAK: `gpt-6-luna` defaults to reasoning ON — existing `temperature` + `tools`/`functions` calls fail HTTP 400 or triple token spend without middleware!",
    oldInputPer1M: 2.5,
    newInputPer1M: 3.0,
  },
  {
    cliff: "jan14",
    model: "gpt-4.1-mini",
    regex: /\b(?:ft:)?gpt-4\.1-mini(?:-\d{4}-\d{2}-\d{2})?\b/g,
    replacement: "gpt-6-luna-mini (WITH reasoning_effort: 'none')",
    schemaBreak: "Hard shutdown Jan 14 (including all `ft:gpt-4.1-mini:*` fine-tunes).",
    oldInputPer1M: 0.40,
    newInputPer1M: 0.30,
  },
  {
    cliff: "jan14",
    model: "gpt-4.1",
    regex: /\b(?:ft:)?gpt-4\.1(?:-\d{4}-\d{2}-\d{2})?(?!-mini)\b/g,
    replacement: "gpt-6-luna (WITH reasoning_effort: 'none')",
    schemaBreak:
      "Hard shutdown Jan 14 (including fine-tunes); `gpt-6-luna` breaks `temperature` + `tools` unless normalized.",
    oldInputPer1M: 2.0,
    newInputPer1M: 3.0,
  },
];

export const DEMO_SAAS_VOICE_CHAT = `// src/ai/assistant.ts (Production SaaS Voice + Chat App — Hits ALL 3 Cliffs!)
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function runAgentTurn(messages: any[], tools: any[]) {
  // CLIFF 3 (Jan 14): gpt-4o + temperature + tools BREAKS on gpt-6-luna (reasoning ON by default!)
  return openai.chat.completions.create({
    model: "gpt-4o",
    temperature: 0.2,
    top_p: 0.9,
    tools,
    messages,
  });
}

export async function runDeepAnalysis(prompt: string) {
  // CLIFF 1 (Dec 11 — 6 DAYS!): gpt-5 + service_tier: "flex" dies + Flex tier removed on gpt-6.2-sol!
  return openai.chat.completions.create({
    model: "gpt-5",
    service_tier: "flex",
    max_tokens: 4096,
    messages: [{ role: "user", content: prompt }],
  });
}

export async function synthesizeVoiceReply(text: string) {
  // CLIFF 2 (Jan 6 — 32 DAYS!): /v1/audio/speech + tts-1 REST endpoint DIES!
  const mp3 = await openai.audio.speech.create({
    model: "tts-1-hd",
    voice: "alloy",
    input: text,
  });
  return Buffer.from(await mp3.arrayBuffer());
}
`;

export const DEMO_PYTHON_AGENT_FLEET = `# services/llm_router.py + .env snippet
PRIMARY_MODEL=o3-pro
FAST_MODEL=gpt-4.1-mini
FALLBACK_MODEL=gemini-4-argon
VOICE_MODEL=gpt-4o-mini-tts
FINE_TUNE_MODEL=ft:gpt-4o-2024-08-06:acme-corp:support-v3:9aBcDeF

from openai import OpenAI
client = OpenAI()

def classify_ticket(text: str):
    return client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.0,
        functions=[{"name": "route_ticket", "parameters": {"type": "object"}}],
        messages=[{"role": "user", "content": text}],
    )

def speak_alert(msg: str):
    # Direct REST call to /v1/audio/speech — breaks Jan 6, 2027!
    return client.post("/v1/audio/speech", body={"model": "tts-1", "input": msg})
`;

export function daysUntil(isoDate, nowMs = Date.now()) {
  const diff = Date.parse(isoDate) - nowMs;
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

/**
 * Deterministically audit one or more code/config snippets for all 4 OpenAI/Gemini cliffs.
 */
export function auditModelCliffCode(filesInput, { nowMs = Date.now() } = {}) {
  const files = Array.isArray(filesInput)
    ? filesInput
    : [{ name: "pasted-snippet", content: String(filesInput || "") }];

  const findings = [];
  const modelsFound = new Set();
  const cliffsHit = new Set();
  let hasTempToolsBreak = false;
  let hasTtsRestDeath = false;
  let hasFlexTierBreak = false;
  let hasFineTuneBreak = false;
  let hasProResponsesBreak = false;

  for (const file of files) {
    const content = String(file.content || "");
    const lines = content.split(/\r?\n/);

    // 1. Model string matches with exact line numbers
    for (const rule of MODEL_RULES) {
      rule.regex.lastIndex = 0;
      lines.forEach((lineText, idx) => {
        const matches = lineText.match(rule.regex);
        if (!matches) return;
        for (const m of matches) {
          modelsFound.add(m);
          cliffsHit.add(rule.cliff);
          const cliffMeta = CLIFF_DATES[rule.cliff];
          if (m.startsWith("ft:")) hasFineTuneBreak = true;
          if (rule.model === "gpt-5-pro" || rule.model === "o3-pro") {
            hasProResponsesBreak = true;
          }
          findings.push({
            id: `MODEL_${rule.cliff.toUpperCase()}_${rule.model}`,
            severity: cliffMeta.severity,
            cliff: rule.cliff,
            cliffDate: cliffMeta.label,
            daysLeft: daysUntil(cliffMeta.dateUtc, nowMs),
            file: file.name,
            line: idx + 1,
            matched: m,
            replacement: rule.replacement,
            issue: `Dying model "${m}" hits ${cliffMeta.label} (${daysUntil(cliffMeta.dateUtc, nowMs)}d left).`,
            schemaBreak: rule.schemaBreak,
          });
        }
      });
    }

    // 2. Detect /v1/audio/speech or audio.speech.create REST call dying Jan 6
    const ttsEndpointRe = /(\/v1\/audio\/speech|audio\.speech\.create)/g;
    lines.forEach((lineText, idx) => {
      if (ttsEndpointRe.test(lineText)) {
        hasTtsRestDeath = true;
        cliffsHit.add("jan6");
        findings.push({
          id: "PROTOCOL_TTS_REST_DEATH",
          severity: "CRITICAL",
          cliff: "jan6",
          cliffDate: CLIFF_DATES.jan6.label,
          daysLeft: daysUntil(CLIFF_DATES.jan6.dateUtc, nowMs),
          file: file.name,
          line: idx + 1,
          matched: lineText.trim().slice(0, 80),
          replacement: "ElevenLabs / Kokoro-FastAPI REST shim OR WebSocket /v1/realtime PCM",
          issue:
            "REST `/v1/audio/speech` endpoint is REMOVED Jan 6, 2027 — `gpt-realtime-2.1-mini` ONLY supports stateful WebSocket PCM.",
          schemaBreak:
            "Drop-in REST compatibility shim required so callers keep receiving `.mp3`/`.wav` buffers without rewriting to WebSockets.",
        });
      }
      ttsEndpointRe.lastIndex = 0;
    });

    // 3. Detect gpt-6-luna `temperature`/`top_p` + `tools`/`functions` breaking combination
    const hasSampling = /\b(temperature|top_p)\s*[:=]/i.test(content);
    const hasTools = /\b(tools|functions|function_call|tool_choice)\s*[:=]/i.test(content);
    const hasLunaSource = /\b(gpt-4o|gpt-4\.1|o3)\b/i.test(content);
    if (hasSampling && (hasTools || hasLunaSource)) {
      hasTempToolsBreak = true;
      cliffsHit.add("jan14");
      findings.push({
        id: "SCHEMA_GPT6_LUNA_TEMP_TOOLS",
        severity: "CRITICAL",
        cliff: "jan14",
        cliffDate: CLIFF_DATES.jan14.label,
        daysLeft: daysUntil(CLIFF_DATES.jan14.dateUtc, nowMs),
        file: file.name,
        line: 1,
        matched: "temperature/top_p + tools/gpt-4o",
        replacement: "Inject `reasoning_effort: 'none'` & strip sampling params on reasoning calls",
        issue:
          "`gpt-6-luna` enables native reasoning ON by default — sending `temperature` / `top_p` alongside `tools`/`functions` triggers HTTP 400 errors or silent reasoning token blowups!",
        schemaBreak:
          "Install `gpt6-luna-middleware.ts` / `.py` to inject `reasoning_effort: 'none'` and sanitize sampling params automatically.",
      });
    }

    // 4. Detect `service_tier: "flex"` killed on gpt-6.2-sol
    lines.forEach((lineText, idx) => {
      if (/service_tier\s*[:=]\s*["']flex["']/i.test(lineText)) {
        hasFlexTierBreak = true;
        cliffsHit.add("dec11");
        findings.push({
          id: "PRICING_FLEX_TIER_KILLED",
          severity: "HIGH",
          cliff: "dec11",
          cliffDate: CLIFF_DATES.dec11.label,
          daysLeft: daysUntil(CLIFF_DATES.dec11.dateUtc, nowMs),
          file: file.name,
          line: idx + 1,
          matched: 'service_tier: "flex"',
          replacement: "Batch API (`/v1/batches`, 50% off) or Standard tier w/ spend cap",
          issue:
            "OpenAI killed `service_tier: 'flex'` on `gpt-6.2-sol` — batch/background jobs either fail HTTP 400 or double in monthly bill!",
          schemaBreak:
            "Route async workloads to `/v1/batches` or Gemini/Claude lower-cost tiers.",
        });
      }
    });
  }

  // Compute deterministic Cliff Risk Grade (A-F)
  let score = 100;
  for (const f of findings) {
    if (f.severity === "CRITICAL") score -= 22;
    else if (f.severity === "HIGH") score -= 14;
    else score -= 6;
  }
  score = Math.max(0, Math.min(100, score));
  const grade =
    score >= 90 ? "A" : score >= 75 ? "B" : score >= 55 ? "C" : score >= 30 ? "D" : "F";

  const earliestDays =
    findings.length > 0 ? Math.min(...findings.map((f) => f.daysLeft)) : null;

  return {
    ok: true,
    scannedFiles: files.length,
    totalFindings: findings.length,
    score,
    grade,
    earliestCliffDays: earliestDays,
    modelsDetected: [...modelsFound],
    cliffsHit: [...cliffsHit],
    flags: {
      hasTempToolsBreak,
      hasTtsRestDeath,
      hasFlexTierBreak,
      hasFineTuneBreak,
      hasProResponsesBreak,
    },
    findings,
  };
}

/**
 * Deterministic Monthly Cost & Jan-6 TTS Replacement Estimator
 */
export function computeCostAndTtsDelta({
  monthlyChatTokensM = 50,
  monthlyTtsCharsM = 5,
  usingFlexTier = false,
} = {}) {
  const chatM = Math.max(0, Number(monthlyChatTokensM) || 0);
  const ttsM = Math.max(0, Number(monthlyTtsCharsM) || 0);

  // Blended input/output approximations (late-2026 published list rates per 1M tokens)
  const currentChatUsd = Math.round(chatM * (usingFlexTier ? 2.2 : 4.2));
  const gpt6LunaNoGuardUsd = Math.round(chatM * 9.8); // reasoning ON by default triples output tokens!
  const gpt6LunaWithMiddlewareUsd = Math.round(chatM * 4.8);
  const claudeOrGeminiMixUsd = Math.round(chatM * 3.1);

  // TTS monthly estimates per 1M chars
  const openaiOldTtsUsd = Math.round(ttsM * 15);
  const realtimePcmWsUsd = Math.round(ttsM * 36); // audio output token billing + WS infra
  const elevenLabsFlashUsd = Math.round(ttsM * 12); // ElevenLabs Flash v2.5 + 22% PartnerStack fit
  const kokoroSelfHostedUsd = ttsM > 0 ? Math.max(14, Math.round(ttsM * 1.4)) : 0;

  return {
    chat: {
      currentEstimatedMonthlyUsd: currentChatUsd,
      gpt6LunaUnpatchedMonthlyUsd: gpt6LunaNoGuardUsd,
      gpt6LunaWithMiddlewareMonthlyUsd: gpt6LunaWithMiddlewareUsd,
      multiProviderMixMonthlyUsd: claudeOrGeminiMixUsd,
      monthlyReasoningBlowupSavedUsd: Math.max(
        0,
        gpt6LunaNoGuardUsd - gpt6LunaWithMiddlewareUsd
      ),
    },
    tts: {
      oldOpenAiRestMonthlyUsd: openaiOldTtsUsd,
      openaiRealtimeWsMonthlyUsd: realtimePcmWsUsd,
      elevenLabsFlashMonthlyUsd: elevenLabsFlashUsd,
      kokoroFastApiSelfHostedMonthlyUsd: kokoroSelfHostedUsd,
      monthlySavedVsRealtimeWsWithElevenLabsUsd: Math.max(
        0,
        realtimePcmWsUsd - elevenLabsFlashUsd
      ),
    },
  };
}
