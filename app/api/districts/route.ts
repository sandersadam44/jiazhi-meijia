import { overlayDistricts, searchPlaces } from "../../../lib/dataset";
import { GEO, findCity } from "../../../lib/geo";
import { childDistrictNames } from "../../../lib/amap";
import { allow, clientKey, cleanText } from "../../../lib/guard";
import { canSpendAmap } from "../../../lib/server/access";
import { hasAmapKey } from "../../../lib/server/runtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!allow(`${clientKey(request)}:districts`, 90, 60_000)) {
    return Response.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }
  const url = new URL(request.url);
  const query = cleanText(url.searchParams.get("q") ?? undefined, 40);
  const province = cleanText(url.searchParams.get("province") ?? undefined, 20) ?? "";
  const city = cleanText(url.searchParams.get("city") ?? undefined, 20) ?? "";
  const district = cleanText(url.searchParams.get("district") ?? undefined, 20) ?? "";
  if (query) {
    const hits = searchPlaces(query, { province, city, district });
    return Response.json({ source: "sample", amapConfigured: hasAmapKey(), hits });
  }
  if (province && city) {
    const found = findCity(province, city);
    if (!found) return Response.json({ error: "没有找到这个城市" }, { status: 404 });
    let districts = found.city.districts;
    let source: "sample" | "amap" = "sample";
    let fallback: string | undefined;
    const sparse = districts.length === 1 && districts[0]?.name === "中心城区";
    if (sparse && (await canSpendAmap(request))) {
      const names = await childDistrictNames(city);
      const merged = names ? overlayDistricts(province, city, names) : null;
      if (merged) {
        districts = merged;
        source = "amap";
      } else fallback = "amap_failed";
    }
    return Response.json({ source, fallback, districts });
  }
  return Response.json({
    source: "sample",
    amapConfigured: hasAmapKey(),
    provinces: GEO,
  });
}
