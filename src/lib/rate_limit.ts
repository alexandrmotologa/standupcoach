import { createHash } from "crypto";
import { isSupabaseConfigured, supabaseRestFetch } from "./supabase_rest";

const WINDOW_MS = 2 * 60 * 1000;
const MAX_AI_HITS = 10;

const memoryBuckets = new Map<string, number[]>();

export function hashClientIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT?.trim() || "standupcoach-local-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

function consumeMemoryLimit(key: string, maxHits: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (memoryBuckets.get(key) ?? []).filter((ts) => ts >= cutoff);
  if (recent.length >= maxHits) {
    memoryBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  memoryBuckets.set(key, recent);
  return true;
}

export async function consumeAiRateLimit(ip: string): Promise<boolean> {
  const key = `ai:${hashClientIp(ip)}`;
  if (!isSupabaseConfigured()) {
    return consumeMemoryLimit(key, MAX_AI_HITS, WINDOW_MS);
  }

  const rpcResult = await supabaseRestFetch<boolean>("rpc/standupcoach_consume_rate_limit", {
    method: "POST",
    body: JSON.stringify({
      p_key: key,
      p_max_hits: MAX_AI_HITS,
      p_window_ms: WINDOW_MS,
    }),
  });

  if (typeof rpcResult === "boolean") {
    return rpcResult;
  }
  // Safe local fallback if Supabase RPC is momentarily unreachable
  return consumeMemoryLimit(key, MAX_AI_HITS, WINDOW_MS);
}
