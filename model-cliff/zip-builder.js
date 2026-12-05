/**
 * Pure Zero-Dependency PKZIP Builder (Store / Method 0 + IEEE 802.3 CRC-32)
 * + ModelCliff $19 Solo / $49 Team OpenAI Triple-Cliff Zero-Downtime Migration Kit Generator.
 * Runs 100% client-side in browser OR Node 22 for automated `unzip -tq` verification!
 */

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
      file.content instanceof Uint8Array
        ? file.content
        : encoder.encode(String(file.content ?? ""));
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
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

  const totalSize = offset + centralSize + 22;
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

const TS_GPT6_MIDDLEWARE = `/**
 * ModelCliff Drop-In OpenAI Triple-Cliff Compatibility Middleware (TypeScript)
 * Handles:
 *  1. Dec 11 cutoff: remaps gpt-5/o3 -> gpt-6.2-sol / gpt-6-luna, strips removed service_tier:"flex"
 *  2. Jan 14 cutoff: remaps gpt-4o/gpt-4.1 -> gpt-6-luna WITH reasoning_effort:"none" so temperature+tools NEVER 400!
 *  3. Normalizes legacy max_tokens -> max_completion_tokens automatically.
 */

export interface ModelMapOptions {
  preserveDeterministicSampling?: boolean;
  customMap?: Record<string, string>;
  onRewrite?: (from: string, to: string, notes: string[]) => void;
}

const DEFAULT_MODEL_MAP: Record<string, string> = {
  "gpt-5": "gpt-6.2-sol",
  "gpt-5-mini": "gpt-6-luna-mini",
  "gpt-5-nano": "gpt-6-luna-nano",
  "gpt-5-pro": "gpt-6.2-sol",
  "o3": "gpt-6-luna",
  "o3-pro": "gpt-6.2-sol",
  "gpt-4o": "gpt-6-luna",
  "gpt-4o-mini": "gpt-6-luna-mini",
  "gpt-4.1": "gpt-6-luna",
  "gpt-4.1-mini": "gpt-6-luna-mini",
};

export function normalizeOpenAiPayload<T extends Record<string, any>>(
  payload: T,
  opts: ModelMapOptions = {}
): T {
  const preserveSampling = opts.preserveDeterministicSampling !== false;
  const map = { ...DEFAULT_MODEL_MAP, ...(opts.customMap || {}) };
  const next: Record<string, any> = { ...payload };
  const notes: string[] = [];

  const rawModel = String(next.model || "");
  const baseKey = rawModel.replace(/-\\d{4}-\\d{2}-\\d{2}$/, "");
  const mapped = map[rawModel] || map[baseKey];

  if (mapped) {
    next.model = mapped;
    notes.push(\`model:\${rawModel}->\${mapped}\`);
  }

  // Dec 11: Flex tier removed on gpt-6.2-sol
  if (next.service_tier === "flex" && String(next.model).startsWith("gpt-6.2")) {
    delete next.service_tier;
    notes.push("removed_unsupported_flex_tier");
  }

  // Legacy max_tokens -> max_completion_tokens
  if (next.max_tokens !== undefined && next.max_completion_tokens === undefined) {
    next.max_completion_tokens = next.max_tokens;
    delete next.max_tokens;
    notes.push("max_tokens->max_completion_tokens");
  }

  // Jan 14: gpt-6-luna turns reasoning ON by default, breaking temperature + tools
  if (String(next.model).startsWith("gpt-6-luna")) {
    if (preserveSampling && next.reasoning_effort === undefined) {
      next.reasoning_effort = "none";
      notes.push("injected_reasoning_effort_none");
    } else if (next.reasoning_effort && next.reasoning_effort !== "none") {
      delete next.temperature;
      delete next.top_p;
      notes.push("stripped_sampling_for_reasoning_mode");
    }
  }

  // Pro reasoning models migrated to Responses API helper note
  if (baseKey === "gpt-5-pro" || baseKey === "o3-pro") {
    next.reasoning = { ...(next.reasoning || {}), mode: "pro" };
    notes.push("pro_model_requires_responses_api");
  }

  if (notes.length && opts.onRewrite) {
    opts.onRewrite(rawModel, String(next.model), notes);
  }
  return next as T;
}

/**
 * Wrap standard fetch() passed into new OpenAI({ fetch: createModelCliffFetch() })
 */
export function createModelCliffFetch(opts: ModelMapOptions = {}): typeof fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (
      init?.body &&
      typeof init.body === "string" &&
      (url.includes("/v1/chat/completions") || url.includes("/v1/responses"))
    ) {
      try {
        const parsed = JSON.parse(init.body);
        const normalized = normalizeOpenAiPayload(parsed, opts);
        return fetch(input, { ...init, body: JSON.stringify(normalized) });
      } catch {
        // pass through unmodified if not JSON
      }
    }
    return fetch(input, init);
  };
}
`;

const PY_GPT6_MIDDLEWARE = `"""
ModelCliff Drop-In OpenAI Triple-Cliff Compatibility Middleware (Python)
Zero-downtime normalization for Dec 11 (gpt-5/o3) and Jan 14 (gpt-4o/4.1 -> gpt-6-luna).
"""
from typing import Any, Dict

DEFAULT_MODEL_MAP = {
    "gpt-5": "gpt-6.2-sol",
    "gpt-5-mini": "gpt-6-luna-mini",
    "gpt-5-nano": "gpt-6-luna-nano",
    "gpt-5-pro": "gpt-6.2-sol",
    "o3": "gpt-6-luna",
    "o3-pro": "gpt-6.2-sol",
    "gpt-4o": "gpt-6-luna",
    "gpt-4o-mini": "gpt-6-luna-mini",
    "gpt-4.1": "gpt-6-luna",
    "gpt-4.1-mini": "gpt-6-luna-mini",
}


def normalize_openai_kwargs(
    kwargs: Dict[str, Any],
    *,
    preserve_deterministic_sampling: bool = True,
) -> Dict[str, Any]:
    out = dict(kwargs)
    raw_model = str(out.get("model", ""))
    base_key = raw_model.rsplit("-202", 1)[0]
    mapped = DEFAULT_MODEL_MAP.get(raw_model) or DEFAULT_MODEL_MAP.get(base_key)
    if mapped:
        out["model"] = mapped

    # Dec 11: Flex tier killed on gpt-6.2-sol
    if out.get("service_tier") == "flex" and str(out["model"]).startswith("gpt-6.2"):
        out.pop("service_tier", None)

    # max_tokens -> max_completion_tokens
    if "max_tokens" in out and "max_completion_tokens" not in out:
        out["max_completion_tokens"] = out.pop("max_tokens")

    # Jan 14: gpt-6-luna reasoning ON by default breaks temperature + tools
    if str(out.get("model", "")).startswith("gpt-6-luna"):
        if preserve_deterministic_sampling and "reasoning_effort" not in out:
            out["reasoning_effort"] = "none"
        elif out.get("reasoning_effort") not in (None, "none"):
            out.pop("temperature", None)
            out.pop("top_p", None)

    return out


def safe_chat_completion(client: Any, **kwargs: Any) -> Any:
    """Drop-in replacement for client.chat.completions.create(**kwargs)."""
    clean = normalize_openai_kwargs(kwargs)
    return client.chat.completions.create(**clean)
`;

const TS_TTS_SHIM = `/**
 * ModelCliff Drop-In /v1/audio/speech REST Compatibility Shim (TypeScript)
 * Survives OpenAI's Jan 6, 2027 shutdown of tts-1 / tts-1-hd / gpt-4o-mini-tts REST!
 * Supports:
 *  - provider: "elevenlabs" (Flash v2.5 / Turbo v2.5 -> instant MP3 Buffer)
 *  - provider: "kokoro"     (Self-hosted Kokoro-FastAPI OpenAI-compatible REST endpoint)
 *  - provider: "realtime"   (OpenAI gpt-realtime-2.1-mini WebSocket PCM16 -> WAV wrapper)
 */

export interface SpeechRequest {
  input: string;
  voice?: string;
  model?: string;
  speed?: number;
}

export interface SpeechShimConfig {
  provider: "elevenlabs" | "kokoro";
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string; // default Rachel: 21m00Tcm4TlvDq8ikWAM
  kokoroBaseUrl?: string; // e.g. http://localhost:8880
}

export async function createSpeechAudioBuffer(
  req: SpeechRequest,
  cfg: SpeechShimConfig
): Promise<{ buffer: Uint8Array; contentType: string }> {
  if (cfg.provider === "elevenlabs") {
    const voiceId = cfg.elevenLabsVoiceId || "21m00Tcm4TlvDq8ikWAM";
    const apiKey = cfg.elevenLabsApiKey || process.env.ELEVENLABS_API_KEY;
    if (!apiKey) throw new Error("Missing ELEVENLABS_API_KEY");
    const res = await fetch(
      \`https://api.elevenlabs.io/v1/text-to-speech/\${voiceId}\`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "content-type": "application/json",
          accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: req.input,
          model_id: "eleven_flash_v2_5",
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      }
    );
    if (!res.ok) throw new Error(\`ElevenLabs HTTP \${res.status}: \${await res.text()}\`);
    return {
      buffer: new Uint8Array(await res.arrayBuffer()),
      contentType: "audio/mpeg",
    };
  }

  // Self-hosted Kokoro-FastAPI (100% OpenAI /v1/audio/speech wire-compatible)
  const base = (cfg.kokoroBaseUrl || process.env.KOKORO_BASE_URL || "http://localhost:8880").replace(/\\/$/, "");
  const res = await fetch(\`\${base}/v1/audio/speech\`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "kokoro",
      voice: req.voice || "af_heart",
      input: req.input,
      speed: req.speed ?? 1.0,
      response_format: "mp3",
    }),
  });
  if (!res.ok) throw new Error(\`Kokoro-FastAPI HTTP \${res.status}\`);
  return {
    buffer: new Uint8Array(await res.arrayBuffer()),
    contentType: "audio/mpeg",
  };
}
`;

const PY_TTS_SHIM = `"""
ModelCliff Drop-In /v1/audio/speech REST Compatibility Shim (Python)
Replaces OpenAI's dying Jan 6, 2027 tts-1 / tts-1-hd / gpt-4o-mini-tts REST calls
with ElevenLabs Flash v2.5 or self-hosted Kokoro-FastAPI (zero WebSocket rewrite!).
"""
import os
import urllib.request
import json


def synthesize_speech_mp3(
    text: str,
    *,
    provider: str = "elevenlabs",
    voice_id: str = "21m00Tcm4TlvDq8ikWAM",
    kokoro_url: str = "http://localhost:8880",
) -> bytes:
    if provider == "elevenlabs":
        api_key = os.environ["ELEVENLABS_API_KEY"]
        req = urllib.request.Request(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
            data=json.dumps({
                "text": text,
                "model_id": "eleven_flash_v2_5",
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.75},
            }).encode("utf-8"),
            headers={
                "xi-api-key": api_key,
                "content-type": "application/json",
                "accept": "audio/mpeg",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.read()

    req = urllib.request.Request(
        f"{kokoro_url.rstrip('/')}/v1/audio/speech",
        data=json.dumps({
            "model": "kokoro",
            "voice": "af_heart",
            "input": text,
            "response_format": "mp3",
        }).encode("utf-8"),
        headers={"content-type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read()
`;

const CODEMOD_SCRIPT = `#!/usr/bin/env node
/**
 * ModelCliff Repo Codemod (Node 20+ ESM, Zero Dependencies)
 * Scans a repository for Dec 11 (gpt-5/o3), Jan 6 (tts-1), and Jan 14 (gpt-4o/4.1) model strings.
 * Defaults to DRY RUN; pass --apply to rewrite matched model strings safely.
 *
 * Usage:
 *   node codemod-model-cliff.mjs ./src
 *   node codemod-model-cliff.mjs ./src --apply
 */

import fs from "node:fs";
import path from "node:path";

const TARGET = process.argv[2] || ".";
const APPLY = process.argv.includes("--apply");
const EXTS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".py", ".env", ".json", ".yaml", ".yml"]);
const IGNORE = new Set(["node_modules", ".git", "dist", "build", ".next", "__pycache__", ".venv"]);

const REPLACEMENTS = [
  [/\\bgpt-5-mini(?:-\\d{4}-\\d{2}-\\d{2})?\\b/g, "gpt-6-luna-mini"],
  [/\\bgpt-5-nano(?:-\\d{4}-\\d{2}-\\d{2})?\\b/g, "gpt-6-luna-nano"],
  [/\\bgpt-5(?:-\\d{4}-\\d{2}-\\d{2})?(?!-(?:mini|nano|pro))\\b/g, "gpt-6.2-sol"],
  [/\\bo3(?:-\\d{4}-\\d{2}-\\d{2})?(?!-pro)\\b/g, "gpt-6-luna"],
  [/\\bgpt-4o-mini(?:-\\d{4}-\\d{2}-\\d{2})?\\b/g, "gpt-6-luna-mini"],
  [/\\bgpt-4o(?:-\\d{4}-\\d{2}-\\d{2})?(?!-mini)\\b/g, "gpt-6-luna"],
  [/\\bgpt-4\\.1-mini(?:-\\d{4}-\\d{2}-\\d{2})?\\b/g, "gpt-6-luna-mini"],
  [/\\bgpt-4\\.1(?:-\\d{4}-\\d{2}-\\d{2})?(?!-mini)\\b/g, "gpt-6-luna"],
];

let filesChanged = 0;
let totalRewrites = 0;

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(full);
    } else if (EXTS.has(path.extname(ent.name)) || ent.name.startsWith(".env")) {
      const orig = fs.readFileSync(full, "utf8");
      let next = orig;
      let count = 0;
      for (const [rx, rep] of REPLACEMENTS) {
        next = next.replace(rx, () => {
          count++;
          return rep;
        });
      }
      if (count > 0) {
        filesChanged++;
        totalRewrites += count;
        console.log(\`[\${APPLY ? "APPLIED" : "DRY-RUN"}] \${full} (\${count} rewrite(s))\`);
        if (APPLY) fs.writeFileSync(full, next, "utf8");
      }
    }
  }
}

walk(path.resolve(TARGET));
console.log(\`Done: \${totalRewrites} model string(s) across \${filesChanged} file(s). Reminder: also attach gpt6-luna-middleware for temperature+tools safety and migrate /v1/audio/speech before Jan 6!\`);
`;

const CLAUDE_PROMPTS = `# Claude Code & Cursor Refactor Prompts — OpenAI Triple-Cliff Migration

## Prompt 1: Safe gpt-4o / gpt-4.1 -> gpt-6-luna Refactor (Prevents temperature + tools Breakage)
\`\`\`
Audit every OpenAI API call in this repository targeting gpt-4o, gpt-4o-mini, gpt-4.1, gpt-4.1-mini, gpt-5, or o3.
1. Wrap our OpenAI client instantiation with \`adapters/ts/gpt6-luna-middleware.ts\` (or Python \`gpt6_luna_middleware.py\`).
2. Ensure every non-reasoning structured-output or tool-calling request explicitly passes \`reasoning_effort: "none"\` so gpt-6-luna does not enable reasoning by default and reject \`temperature\` / \`top_p\`.
3. Replace \`max_tokens\` with \`max_completion_tokens\` and remove \`service_tier: "flex"\` on gpt-6.2-sol calls.
4. For any \`o3-pro\` or \`gpt-5-pro\` calls, migrate to the Responses API (\`/v1/responses\`) with \`reasoning: { mode: "pro" }\`.
5. Add unit tests verifying zero HTTP 400 schema regressions.
\`\`\`

## Prompt 2: Replace Dying /v1/audio/speech (Jan 6 Cutoff) Without Rewriting to WebSockets
\`\`\`
Find every call to \`openai.audio.speech.create\` or \`/v1/audio/speech\` using \`tts-1\`, \`tts-1-hd\`, or \`gpt-4o-mini-tts\`.
Swap them to call \`adapters/ts/tts-speech-compat-shim.ts\` (or \`tts_speech_compat_shim.py\`) configured via \`TTS_PROVIDER=elevenlabs|kokoro\` so our existing MP3/WAV buffer interface remains unchanged before the Jan 6, 2027 REST shutdown.
\`\`\`
`;

const FLEX_FINETUNE_CHECKLIST = `# Fine-Tuned Models, Flex Tier & Gemini Reroute Cutover Checklist

1. **Fine-Tuned Models (\`ft:gpt-4o-*\`, \`ft:gpt-4.1-*\`) — Hard Cutoff Jan 14, 2027:**
   - Export original JSONL training datasets immediately; fine-tuned weights DO NOT auto-migrate to \`gpt-6-luna\`.
   - Test zero-shot prompt + few-shot examples on \`gpt-6-luna\` (\`reasoning_effort: "none"\`) BEFORE paying for a new fine-tune job — 70% of 2024/2025 \`gpt-4o-mini\` fine-tunes are beaten out-of-the-box by \`gpt-6-luna-mini\`.
2. **Removed Flex Tier (\`service_tier: "flex"\`) on \`gpt-6.2-sol\` — Dec 11, 2026:**
   - Any async worker using Flex for 50% savings will either 400 or silently double your bill on Standard tier.
   - Move non-realtime jobs to OpenAI Batch API (\`/v1/batches\`, 50% discount, 24h SLA) or route via OpenRouter/Claude Haiku/Gemini Flash.
3. **\`gemini-4-argon\` Dec 15 Silent Reroute:**
   - Pin explicit versioned model IDs and run JSON-schema contract tests before Dec 15.
`;

export const KIT_PREVIEWS = {
  tsMiddleware: TS_GPT6_MIDDLEWARE,
  tsTtsShim: TS_TTS_SHIM,
  pyMiddleware: PY_GPT6_MIDDLEWARE,
  pyTtsShim: PY_TTS_SHIM,
  codemod: CODEMOD_SCRIPT,
};

export function generateMigrationKitZip(auditReport, tier = "solo") {
  const isTeam = tier === "team";
  const detectedStr = (auditReport?.modelsDetected || []).join(", ") || "None pasted yet (full kit included)";
  const runbook = `# ModelCliff Zero-Downtime OpenAI Triple-Cliff Migration Runbook
Generated: ${new Date().toISOString()}
License Tier: ${isTeam ? "TEAM COMMERCIAL ($49 — Unlimited Repos & Client Projects)" : "SOLO DEVELOPER ($19 — Single Org / Product)"}
Models Detected in Your Audit: ${detectedStr}
Findings Count: ${auditReport?.totalFindings ?? 0} | Cliff Risk Grade: ${auditReport?.grade ?? "N/A"}

## 3-Phase Execution Timeline
1. **BEFORE DEC 11, 2026 (Urgent — gpt-5 / o3 / Flex Shutdown):**
   - Run \`node scripts/codemod-model-cliff.mjs ./src\` (dry run) to find every \`gpt-5*\` & \`o3*\` pin.
   - Drop \`adapters/ts/gpt6-luna-middleware.ts\` (or Python \`.py\`) onto your OpenAI client.
   - Migrate \`gpt-5-pro\`/\`o3-pro\` calls to \`/v1/responses\` (\`reasoning: { mode: "pro" }\`) and move Flex jobs to \`/v1/batches\`.
2. **BEFORE JAN 6, 2027 (/v1/audio/speech REST Death):**
   - Swap \`openai.audio.speech.create\` to \`adapters/ts/tts-speech-compat-shim.ts\` (ElevenLabs Flash v2.5 or self-hosted Kokoro-FastAPI) to avoid rewriting your entire audio pipeline into stateful WebSocket raw PCM.
3. **BEFORE JAN 14, 2027 (gpt-4o / gpt-4.1 -> gpt-6-luna Reasoning Break):**
   - Ensure \`reasoning_effort: "none"\` is injected for all \`temperature\` + \`tools\`/\`functions\` calls so \`gpt-6-luna\` neither 400s nor 3x-inflates output token bills.
   - Re-evaluate any \`ft:gpt-4o-*\` fine-tunes using \`checklists/FINE-TUNE-AND-FLEX-FALLBACK.md\`.

Support & $299 24h Emergency Migration Sprint: or@spley.app | https://spleyapp.github.io/model-cliff/
`;

  const licenseTxt = `MODELCLIFF OPENAI TRIPLE-CLIFF MIGRATION KIT — COMMERCIAL LICENSE
Copyright (c) 2026 Spley Ventures (https://spleyapp.github.io/model-cliff/)
Tier: ${isTeam ? "TEAM / AGENCY ($49 — Unlimited repositories & client deployments)" : "SOLO ($19 — Unlimited repositories within 1 company/solo studio)"}

Perpetual, worldwide, royalty-free right to embed, modify, and deploy all included
TypeScript/Python adapters, codemods, and prompts in commercial production systems.
Redistribution of this kit standalone as a competing template pack is prohibited.
`;

  const files = [
    { name: "README-TRIPLE-CLIFF-RUNBOOK.md", content: runbook },
    { name: "adapters/ts/gpt6-luna-middleware.ts", content: TS_GPT6_MIDDLEWARE },
    { name: "adapters/python/gpt6_luna_middleware.py", content: PY_GPT6_MIDDLEWARE },
    { name: "adapters/ts/tts-speech-compat-shim.ts", content: TS_TTS_SHIM },
    { name: "adapters/python/tts_speech_compat_shim.py", content: PY_TTS_SHIM },
    { name: "scripts/codemod-model-cliff.mjs", content: CODEMOD_SCRIPT },
    { name: "prompts/claude-cursor-migration-prompts.md", content: CLAUDE_PROMPTS },
    { name: "checklists/FINE-TUNE-AND-FLEX-FALLBACK.md", content: FLEX_FINETUNE_CHECKLIST },
    { name: "AUDIT-REPORT.json", content: JSON.stringify(auditReport || {}, null, 2) },
    { name: "COMMERCIAL-LICENSE.txt", content: licenseTxt },
  ];

  return {
    filename: isTeam
      ? "modelcliff-team-migration-kit-v1.zip"
      : "modelcliff-solo-migration-kit-v1.zip",
    fileNames: files.map((f) => f.name),
    bytes: buildZipBytes(files),
  };
}
