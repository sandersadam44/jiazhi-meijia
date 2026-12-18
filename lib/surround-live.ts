import { aroundPlace, geocodePlace, type GeoPoint } from "./amap";
import { countIsCapped, dedupePois } from "./poi-clean";
import { layerOf, walkMinutes, type SurroundGroup, type SurroundPoi, type SurroundReport } from "./surround-view";
import type { Baseline } from "./types";

const QUERIES: { keywords: string; group: SurroundGroup; subtype: string }[] = [
  { keywords: "美甲", group: "competitor", subtype: "美甲" },
  { keywords: "美睫", group: "competitor", subtype: "美睫" },
  { keywords: "写字楼", group: "mall", subtype: "写字楼" },
  { keywords: "住宅小区", group: "community", subtype: "公寓/住宅" },
  { keywords: "购物中心", group: "mall", subtype: "购物中心" },
  { keywords: "大学", group: "community", subtype: "高校" },
  { keywords: "地铁站", group: "transit", subtype: "地铁" },
  { keywords: "公交站", group: "transit", subtype: "公交" },
  { keywords: "停车场", group: "transit", subtype: "停车" },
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

function noteFor(group: SurroundGroup, subtype: string): string {
  if (group === "competitor") return "高德返回的门店和直线距离。没有客单价，也没有核销。";
  if (group === "transit") return `高德返回的${subtype}，距离是直线。`;
  return `高德返回的${subtype}，距离是直线，不是客流。`;
}

export async function liveSurround(base: Baseline): Promise<SurroundReport | null> {
  const city = base.city === "市辖区" ? base.province : base.city;
  const address = `${base.district}${base.name}`.replace(/\s+/g, "").slice(0, 40);
  const center = await geocodePlace(address, city);
  if (!center) return null;
  const batches = await Promise.all(QUERIES.map(async (query) => ({ query, page: await aroundPlace(center, query.keywords) })));
  const cappedCategories = batches.flatMap((batch) =>
    countIsCapped(batch.page?.reportedCount ?? null) ? [batch.query.keywords] : [],
  );
  const gathered: (SurroundPoi & { address: string })[] = [];
  for (const batch of batches) {
    for (const row of batch.page?.pois ?? []) {
      const distance = row.distance ?? (row.location ? haversine(center, row.location) : null);
      if (distance === null || distance > 3000 || distance < 0) continue;
      const subtype = refine(row.name, batch.query.subtype);
      const group = batch.query.group;
      const located = row.location;
      gathered.push({
        id: `amap-${gathered.length}`,
        name: row.name,
        group,
        layer: layerOf(group),
        subtype,
        distance: Math.max(30, Math.round(distance)),
        minutes: walkMinutes(Math.max(30, distance)),
        angle: located ? bearing(center, located) : 0,
        lng: located?.lng,
        lat: located?.lat,
        note: noteFor(group, subtype),
        origin: "amap",
        address: row.address,
      });
    }
  }
  const pois = dedupePois(gathered).map(({ address: _address, ...poi }, index) => ({ ...poi, id: `amap-${index}` }));
  if (pois.length === 0) return null;
  return {
    source: "amap",
    center: base.name,
    centerPoint: { lng: center.lng, lat: center.lat },
    cappedCategories,
    note: "这些点都是高德周边检索返回的名称和直线距离。没有人口画像、消费力、客单价或美团核销。",
    pois: pois.sort((a, b) => a.distance - b.distance).slice(0, 80),
    heat: [],
    context: { spending: 0, sinking: base.sinking, circleType: base.circleType, female: 0 },
  };
}
