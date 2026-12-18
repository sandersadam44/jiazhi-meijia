import { scanDistrict } from "../../../lib/amap";
import { listCircles, orderCircles } from "../../../lib/dataset";
import { allow, clientKey, cleanText } from "../../../lib/guard";
import { canSpendAmap } from "../../../lib/server/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!allow(`${clientKey(request)}:circles`, 60, 60_000)) {
    return Response.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }
  const url = new URL(request.url);
  const province = cleanText(url.searchParams.get("province") ?? undefined, 20);
  const city = cleanText(url.searchParams.get("city") ?? undefined, 20);
  const district = cleanText(url.searchParams.get("district") ?? undefined, 20);
  const sort = cleanText(url.searchParams.get("sort") ?? undefined, 20) ?? "score";
  const type = cleanText(url.searchParams.get("type") ?? undefined, 20) ?? "全部";
  let snap = null;
  let fallback: string | undefined;
  if (city && district && (await canSpendAmap(request))) {
    snap = await scanDistrict(city, district);
    if (!snap) fallback = "amap_failed";
  }
  const list = listCircles({ province, city, district }, snap);
  return Response.json({
    ...list,
    circles: orderCircles(list.circles, sort, type),
    fallback: list.source === "amap" ? undefined : fallback,
  });
}
