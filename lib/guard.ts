const buckets = new Map<string, { count: number; reset: number }>();

export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 5000) buckets.clear();
  const row = buckets.get(key);
  if (!row || now > row.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (row.count >= limit) return false;
  row.count += 1;
  return true;
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const raw = forwarded || request.headers.get("x-real-ip") || "local";
  return raw.replace(/[\u0000-\u001f]/g, "").slice(0, 64) || "local";
}

export function cleanText(value: unknown, max = 40): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, max);
  return text || undefined;
}

export async function readJson(request: Request, max = 8000): Promise<unknown | "too-large" | null> {
  const text = await request.text();
  if (text.length > max) return "too-large";
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
