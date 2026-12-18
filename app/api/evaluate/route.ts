import { scanDistrict } from "../../../lib/amap";
import { listCircles, resolveBaseline } from "../../../lib/dataset";
import { allow, cleanText, clientKey, readJson } from "../../../lib/guard";
import { evaluate, parseEvalInput } from "../../../lib/model";
import { canSpendAmap } from "../../../lib/server/access";
import { resolveSurround } from "../../../lib/server/surround";
import type { Baseline, DataSource } from "../../../lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!allow(`${clientKey(request)}:evaluate`, 60, 60_000)) {
    return Response.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }
  const body = await readJson(request);
  if (body === "too-large") return Response.json({ error: "请求过大" }, { status: 413 });
  const parsed = parseEvalInput(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const record = body as Record<string, unknown>;
  const province = cleanText(record.province, 20);
  const city = cleanText(record.city, 20);
  const district = cleanText(record.district, 20);
  const circleId = cleanText(record.circleId, 80);
  const address = parsed.value.address;
  let baseline: Baseline = resolveBaseline({ province, city, district, circleId, address });
  let source: DataSource = "sample";
  let fallback: string | undefined;
  if (await canSpendAmap(request)) {
    const snap = await scanDistrict(city || address || "", district || "");
    if (!snap) {
      fallback = "amap_failed";
    } else {
      const blended = listCircles({ province, city, district }, snap);
      const chosen =
        (circleId ? blended.circles.find((item) => item.id === circleId) : undefined) ??
        blended.circles.find((item) => address && (item.name === address || address.includes(item.name)));
      if (chosen && blended.source === "amap") {
        baseline = address && address !== chosen.name ? { ...chosen.baseline, name: address, source: "amap" } : { ...chosen.baseline, source: "amap" };
        source = "amap";
      } else if (snap.nailCount !== null) {
        const weight = snap.nailSaturated ? 0.15 : 0.3;
        const toward = Math.max(1, Math.round(snap.nailCount / Math.max(blended.circles.length, 1)));
        baseline = {
          ...baseline,
          source: "amap",
          competitors: Math.max(0, Math.round(baseline.competitors * (1 - weight) + toward * weight)),
          note: `高德检索到美甲相关 POI 约 ${snap.nailCount}${snap.nailSaturated ? "+" : ""} 条。`,
        };
        source = "amap";
      } else {
        fallback = "amap_failed";
      }
    }
  }
  const result = evaluate(baseline, parsed.value);
  const surround = await resolveSurround(request, baseline);
  if (fallback && surround.source === "sample") surround.fallback = surround.fallback ?? fallback;
  return Response.json({ source, fallback, baseline, result, surround });
}
