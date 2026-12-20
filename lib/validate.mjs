import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";

// Preserve the upstream CoinFox validator and the historical excluded example byte-for-byte.
const validatorHash = "067e36a9c28316d450261f40c32abe9490688efb1e0059de2881f42fedd12123";
const oldDraft = "2026-11-13-example-wire-story.draft.json";
const oldDraftHash = "21cf40e54361b13dc2fb2ea59d15cf440ad7d4468c0a65f6c65e22a04377a663";
const hash = data => createHash("sha256").update(data).digest("hex");

async function loadValidator() {
  const source = await readFile(new URL("../vendor/wire.ts", import.meta.url));
  if (hash(source) !== validatorHash) throw new Error("Unreviewed Wire validator bytes");
  const js = stripTypeScriptTypes(source.toString("utf8"));
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
}

const credentials = [
  /secret-scan:\s*allow|-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/i,
  /(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{20,}|sk-[\w-]{20,}|gsk_[A-Za-z0-9]{20,})/,
  /(?:AIza[\w-]{30,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[\w-]{20,})/,
  /(?:hooks\.slack\.com\/services\/|discord(?:app)?\.com\/api\/webhooks\/|api\.telegram\.org\/bot)/i,
  /(?:api[ _-]?key|(?:auth|access|refresh)[ _-]?token|client[ _-]?secret|passw(?:d|ord)|private[ _-]?key|token|secret)["']?\s*[:=]\s*["']?\S{6,}/i,
  /\b(?:Bearer|Basic)\s+[a-z0-9_+./=-]{12,}/i,
];

function safeText(value) {
  if (credentials.some(pattern => pattern.test(value))) throw new Error("Possible credential in Wire input");
  if (!value.isWellFormed() || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufffd]/u.test(value)) {
    throw new Error("Invalid Unicode or hidden control in Wire input");
  }
}

function checkJson(text) {
  // Parse grammar first. Scan string tokens before any duplicate key can be discarded.
  try { JSON.parse(text); } catch { throw new Error("Invalid Wire JSON"); }
  const stack = [];
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}[\]]/g)) {
    if (token === "{" || token === "[") {
      if (stack.length >= 16) throw new Error("Excessive JSON nesting");
      stack.push(token === "{" ? new Set() : null);
    } else if (token === "}" || token === "]") {
      stack.pop();
    } else if (token.endsWith(":")) {
      const key = JSON.parse(token.slice(0, -1));
      const keys = stack.at(-1);
      if (keys.has(key)) throw new Error("Duplicate JSON key");
      keys.add(key);
      safeText(key);
    } else {
      safeText(JSON.parse(token));
    }
  }
}

// A lexical link check only. The publisher never follows source URLs or resolves DNS.
const reserved = /(?:^|\.)(?:example\.(?:com|net|org)|example|invalid|test|localhost|local|localdomain|internal|intranet|lan|home|corp|private|onion|arpa|nip\.io|sslip\.io|lvh\.me)$/i;
function checkSource(source) {
  const url = new URL(source.url);
  const labels = url.hostname.split(".");
  if (reserved.test(url.hostname) || labels.length < 2 || url.hostname.length > 253 ||
      labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
      !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(labels.at(-1))) {
    throw new Error("Wire sources must use public, non-placeholder domains");
  }
  for (const key of url.searchParams.keys()) {
    if (/^(?:token|key|api[-_]?key|auth|secret|sig|signature|password|passcode|access[-_]?token|x-amz-.+)$/i.test(key)) {
      throw new Error("Private query parameter in Wire source");
    }
  }
  let decoded;
  try { decoded = decodeURIComponent(source.url); } catch { throw new Error("Invalid source URL encoding"); }
  safeText(decoded);
}

let validator;
export async function validateCollection(files, now = new Date()) {
  if (!Array.isArray(files) || !files.length || files.length > 500) throw new Error("Expected 1–500 Wire files");
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error("Invalid publication clock");
  const clock = new Date(now.getTime());
  const inputs = [];
  for (const file of files) {
    if (!file || typeof file !== "object" || Array.isArray(file) || Object.keys(file).sort().join(",") !== "name,text") {
      throw new Error("Unexpected Wire file fields");
    }
    const {name, text} = file;
    if (typeof name !== "string" || name.length > 96 || typeof text !== "string" ||
        Buffer.byteLength(text, "utf8") > 48_000) throw new Error("Unbounded Wire file");
    if (name === oldDraft) {
      if (hash(text) !== oldDraftHash) throw new Error("The archived example draft changed");
    } else if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(name) ||
               name.endsWith("-example-wire-story.json")) {
      throw new Error("Expected a dated, published Wire JSON filename");
    }
    safeText(name);
    checkJson(text);
    inputs.push({name, text});
  }
  validator ??= loadValidator();
  const {collectWireStories, publishedWireStories} = await validator;
  const stories = collectWireStories(inputs, clock);
  for (const story of stories) for (const source of story.sources) checkSource(source);
  const published = publishedWireStories(stories);
  if (!published.length) throw new Error("No published Wire stories");
  return published;
}
