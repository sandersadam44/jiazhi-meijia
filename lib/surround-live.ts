import { aroundPlace, geocodePlace, type GeoPoint } from "./amap";
import { buildSample } from "./surround-sample";
import { layerOf, siteHeat, walkMinutes, type DealHeat, type PriceBandId, type SurroundGroup, type SurroundPoi, type SurroundReport } from "./surround-view";
import type { Baseline } from "./types";

const QUERIES: { keywords: string; group: SurroundGroup; subtype: string }[] = [
  { keywords: "美甲", group: "competitor", subtype: "美甲" },
  { keywords: "美睫", group: "competitor", subtype: "美甲美睫" },
  { keywords: "美容", group: "beauty", subtype: "美容" },
  { keywords: "咖啡", group: "beauty", subtype: "咖啡茶饮" },
  { keywords: "购物中心", group: "mall", subtype: "购物中心" },
  { keywords: "写字楼", group: "mall", subtype: "写字楼" },
  { keywords: "住宅小区", group: "community", subtype: "住宅小区" },
];

function refine(name: string, subtype: string): string {
  if (/穿戴甲|美甲贴|甲片/.test(name)) return "穿戴甲";
  if (/美睫|睫毛/.test(name)) return "美甲美睫";
  if (/美甲/.test(name)) return "美甲";
  if (/皮肤/.test(name)) return "皮肤管理";
  if (/美发|理发|造型/.test(name)) return "美发";
  if (/咖啡|奶茶|茶饮|茶社/.test(name)) return "咖啡茶饮";
  if (/女装|买手/.test(name)) return "女装";
  if (/地铁/.test(name)) return "地铁站出入口";
  if (/公交|客运/.test(name)) return "公交枢纽";
  if (/停车/.test(name)) return "停车场";
  if (/大学|学院/.test(name)) return "高校";
  if (subtype === "写字楼") return /中心|国际|广场|大厦/.test(name) ? "甲级写字楼" : "普通写字楼";
  return subtype;
}

function haversine(from: GeoPoint, to: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const step =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(step))));
}

function bearing(from: GeoPoint, to: GeoPoint): number {
  const rad = Math.PI / 180;
  const y = Math.sin((to.lng - from.lng) * rad) * Math.cos(to.lat * rad);
  const x =
    Math.cos(from.lat * rad) * Math.sin(to.lat * rad) -
    Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos((to.lng - from.lng) * rad);
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

function bandOf(name: string, ticketBase: number): { band: PriceBandId; ticket: number } {
  if (/私|定制|沙龙|日式|高端|atelier/i.test(name)) return { band: "高端", ticket: Math.round(ticketBase * 1.3) };
  if (/快|特惠|学生|穿戴|9\.9|团购/.test(name)) return { band: "引流", ticket: Math.round(ticketBase * 0.45) };
  return { band: "中端", ticket: Math.round(ticketBase * 0.85) };
}

function dealOf(name: string, band: PriceBandId, nearby: number): DealHeat {
  if (nearby >= 4 || /快|特惠|团购|9\.9/.test(name)) return band === "高端" ? "有活动" : "内卷";
  if (band === "引流") return "有活动";
  return "平稳";
}

function noteFor(group: SurroundGroup, subtype: string): string {
  if (group === "competitor") return "高德周边检索到的店。客单价和团购标签是按店名估算的，签约前打开美团核对。";
  if (subtype === "地铁站出入口") return "高德检索到的地铁站。出入口到铺位的绕行要自己走一遍。";
  if (subtype === "高校") return "高德检索到的高校。学期中和寒暑假要分开估。";
  if (group === "beauty") return "高德检索到的女性消费点，用来看这一侧有没有停留。";
  if (group === "mall") return "高德检索到的载体。先确认是不是年轻女性会停留的那一层或那个出入口。";
  return "高德检索到的周边点，距离是直线。";
}

export async function liveSurround(base: Baseline): Promise<SurroundReport | null> {
  const city = base.city === "市辖区" ? base.province : base.city;
  const address = `${base.district}${base.name}`.replace(/\s+/g, "").slice(0, 40);
  const center = await geocodePlace(address, city);
  if (!center) return null;
  const transit = !base.sinking || base.strong ? "地铁站" : "公交站";
  const queries = [
    ...QUERIES,
    {
      keywords: base.circleType === "大学城" ? "大学" : transit,
      group: base.circleType === "大学城" ? "community" : "transit",
      subtype: base.circleType === "大学城" ? "高校" : transit === "地铁站" ? "地铁站出入口" : "公交枢纽",
    } as const,
  ];
  const batches = await Promise.all(queries.map(async (query) => ({ query, rows: await aroundPlace(center, query.keywords) })));
  const seen = new Set<string>();
  const pois: SurroundPoi[] = [];
  for (const batch of batches) {
    for (const row of batch.rows ?? []) {
      const key = row.name.replace(/\s+/g, "");
      if (seen.has(key)) continue;
      const distance = row.distance ?? (row.location ? haversine(center, row.location) : null);
      if (distance === null || distance > 3000 || distance < 0) continue;
      seen.add(key);
      const subtype = refine(row.name, batch.query.subtype);
      const group = batch.query.group;
      const angle = row.location ? bearing(center, row.location) : Math.round((pois.length * 47) % 360);
      const priced = group === "competitor" ? bandOf(row.name, base.recommendedTicket) : null;
      pois.push({
        id: `amap-${pois.length}`,
        name: row.name,
        group,
        layer: layerOf(group),
        subtype,
        distance: Math.max(30, Math.round(distance)),
        minutes: walkMinutes(Math.max(30, distance)),
        angle,
        ticket: priced ? Math.max(49, Math.min(699, priced.ticket)) : undefined,
        band: priced?.band,
        note: noteFor(group, subtype),
        origin: "amap",
      });
    }
  }
  if (pois.filter((item) => item.distance <= 3000).length < 5) return null;
  const competitorDistances = pois.filter((item) => item.group === "competitor" && item.distance < 800);
  for (const poi of pois) {
    if (poi.group === "competitor" && poi.band) poi.deal = dealOf(poi.name, poi.band, competitorDistances.length);
  }
  const sample = buildSample(base);
  const groups = new Set(pois.map((item) => item.group));
  const subtypes = new Set(pois.map((item) => item.subtype));
  const fill = sample.pois.filter((item) => {
    if (item.group === "competitor") return !groups.has("competitor");
    if (!groups.has(item.group)) return true;
    if (item.subtype === "停车场" && !subtypes.has("停车场")) return true;
    if (item.subtype === "女装" && !subtypes.has("女装")) return true;
    if (item.subtype === "皮肤管理" && !subtypes.has("皮肤管理")) return true;
    if (item.group === "community" && item.subtype === "高校" && base.circleType === "大学城" && !subtypes.has("高校")) return true;
    return false;
  });
  const cappedFill: SurroundPoi[] = [];
  const fillCount = new Map<string, number>();
  for (const item of fill) {
    const count = fillCount.get(item.subtype) ?? 0;
    if (count >= 2) continue;
    fillCount.set(item.subtype, count + 1);
    cappedFill.push(item);
  }
  const merged = [...pois, ...cappedFill]
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 64);
  const mixed = cappedFill.length > 0;
  return {
    source: mixed ? "mixed" : "amap",
    center: base.name,
    note: mixed
      ? "点位主要来自高德周边检索，缺的品类用示例补上，并标了「示例」。距离是直线。客单价和团购内卷度仍是模型估算。"
      : "点位来自高德周边检索，距离是直线。客单价和团购内卷度是按店名做的模型估算，高德不提供成交价。",
    pois: merged,
    heat: siteHeat(base),
    context: { spending: base.spending, sinking: base.sinking, circleType: base.circleType, female: base.female },
  };
}
