// Entry program for the make.fun bounty "Boost make.fun's newest posts on X"
// (boost-x-daily-20261225-2000). Node 22, standard library only, no network,
// no clock, no environment secret. Each run is deterministic and writes the
// same bytes for the same POSTS.json.
//
// What the house actually scores is the X posts listed in POSTS.json at the
// repository root; nothing this program writes is scored. This program adds a
// strict, offline pre-flight pass over POSTS.json so a malformed list is
// caught before submission, then emits a canonical copy to /output:
//   - /output/POSTS.json               canonical list of post addresses
//   - /output/entry.validation.json    shape and gate-rule diagnostics
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand
// in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const MAX_POSTS = 4;
const RESERVED_HANDLE = 'makefunai';
const CANONICAL_HOST = 'x.com';

type NormalizedPost = {
  id: string;
  handle: string;
  canonical: string;
};

type ValidationReport = {
  format: 'makefun-boost-x-entry/v1';
  valid: boolean;
  postCountAsWritten: number;
  uniquePostCount: number;
  sameAccount: boolean | null;
  handles: string[];
  ids: string[];
  canonicalPosts: string[];
  reasons: string[];
};

function stripHostPrefix(host: string): string {
  let value = host.toLowerCase();
  for (const prefix of ['www.', 'mobile.', 'm.']) {
    if (value.startsWith(prefix)) {
      value = value.slice(prefix.length);
    }
  }
  return value;
}

function isAllowedHost(host: string): boolean {
  const bare = stripHostPrefix(host);
  return bare === 'x.com' || bare === 'twitter.com';
}

function normalizeStatusUrl(input: string): NormalizedPost | string {
  if (typeof input !== 'string') {
    return 'post address is not a string';
  }
  const raw = input.trim();
  if (raw.length === 0) {
    return 'post address is empty';
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return `post address is not a URL: ${raw}`;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return `post address uses an unsupported scheme: ${raw}`;
  }
  if (!isAllowedHost(parsed.hostname)) {
    return `post address is not on x.com or twitter.com: ${raw}`;
  }
  // Query and fragment are read past, per the bounty rules.
  let path = parsed.pathname;
  while (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  let handle: string | null = null;
  let id: string | null = null;

  const webMatch = /^\/i\/(?:web\/)?status(?:es)?\/([0-9]+)$/.exec(path);
  if (webMatch) {
    id = webMatch[1];
  } else {
    const statusMatch = /^\/([A-Za-z0-9_]{1,30})\/status(?:es)?\/([0-9]+)$/.exec(path);
    if (statusMatch) {
      handle = statusMatch[1];
      id = statusMatch[2];
    }
  }

  if (!id || !/^[0-9]{1,25}$/.test(id)) {
    return `post address has no numeric status id: ${raw}`;
  }
  if (handle !== null) {
    handle = handle.toLowerCase();
    if (handle === RESERVED_HANDLE) {
      return `post address is by ${RESERVED_HANDLE}, which is refused: ${raw}`;
    }
  } else {
    // /i/web/status/<id> carries no handle; the house reads it as the post's
    // own author, so it is kept with an empty handle until read from X.
    handle = '';
  }

  return {
    id,
    handle,
    canonical: `https://${CANONICAL_HOST}/${handle || 'i'}/status/${id}`,
  };
}

function validatePosts(rawText: string): {
  report: ValidationReport;
  fatal: boolean;
} {
  const reasons: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      fatal: true,
      report: {
        format: 'makefun-boost-x-entry/v1',
        valid: false,
        postCountAsWritten: 0,
        uniquePostCount: 0,
        sameAccount: null,
        handles: [],
        ids: [],
        canonicalPosts: [],
        reasons: [`POSTS.json is not valid JSON: ${(err as Error).message}`],
      },
    };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    reasons.push('POSTS.json must be an object with a "posts" array');
    parsed = { posts: [] };
  }
  const record = parsed as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(record, 'posts')) {
    reasons.push('POSTS.json must use the list form {"posts": [...]}');
  }
  const list = record.posts;
  if (!Array.isArray(list)) {
    reasons.push('"posts" must be an array');
  }
  const items = Array.isArray(list) ? list : [];
  const postCountAsWritten = items.length;
  if (postCountAsWritten < 1) {
    reasons.push('"posts" must name at least 1 post');
  }
  if (postCountAsWritten > MAX_POSTS) {
    reasons.push(`"posts" names more than ${MAX_POSTS} items (${postCountAsWritten} as written)`);
  }

  const seenIds = new Set<string>();
  const normalized: NormalizedPost[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const result = normalizeStatusUrl(items[i] as string);
    if (typeof result === 'string') {
      reasons.push(`posts[${i}]: ${result}`);
      continue;
    }
    if (seenIds.has(result.id)) {
      // Same post named twice is read once by the house.
      continue;
    }
    seenIds.add(result.id);
    normalized.push(result);
  }

  const knownHandles = new Set(
    normalized.map((post) => post.handle).filter((handle) => handle.length > 0),
  );
  if (knownHandles.size > 1) {
    reasons.push(
      `posts come from more than one X account: ${Array.from(knownHandles).sort().join(', ')}`,
    );
  }
  const sameAccount = normalized.length === 0 ? null : knownHandles.size <= 1;

  const report: ValidationReport = {
    format: 'makefun-boost-x-entry/v1',
    valid: reasons.length === 0 && normalized.length >= 1,
    postCountAsWritten,
    uniquePostCount: normalized.length,
    sameAccount,
    handles: Array.from(knownHandles).sort(),
    ids: normalized.map((post) => post.id),
    canonicalPosts: normalized.map((post) => post.canonical),
    reasons,
  };
  return { report, fatal: false };
}

function writeDeterministic(path: string, text: string): void {
  writeFileSync(path, text, { encoding: 'utf8' });
}

function main(): void {
  const sourcePath = join(BOT_DIR, 'POSTS.json');
  let rawText: string;
  try {
    rawText = readFileSync(sourcePath, 'utf8');
  } catch (err) {
    console.error(`POSTS.json could not be read from ${BOT_DIR}: ${(err as Error).message}`);
    process.exit(1);
  }

  const { report, fatal } = validatePosts(rawText);
  if (fatal) {
    console.error(report.reasons.join('; '));
    process.exit(1);
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });

  // Canonical copy: list form, one address per line, stable key order.
  const canonicalJson = JSON.stringify({ posts: report.canonicalPosts }, null, 2) + '\n';
  writeDeterministic(join(OUTPUT_DIR, 'POSTS.json'), canonicalJson);

  // Diagnostics for the entrant; never scored by the house.
  const reportJson = JSON.stringify(report, null, 2) + '\n';
  writeDeterministic(join(OUTPUT_DIR, 'entry.validation.json'), reportJson);

  if (!report.valid) {
    console.error(`POSTS.json check: ${report.reasons.length} problem(s) found`);
    for (const reason of report.reasons) {
      console.error(`- ${reason}`);
    }
  }
  process.exit(0);
}

main();
