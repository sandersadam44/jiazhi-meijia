import type { SurroundPoi, SurroundReport } from "./surround-view";

export interface Diagnosis {
  measured: boolean;
  headline: string;
  offices500: number | null;
  homes500: number | null;
  malls1000: number | null;
  campuses3000: number | null;
  nearestMetro: number | null;
  nails500: number | null;
  capped: string[];
  pois: SurroundPoi[];
}

function count(pois: SurroundPoi[], radius: number, test: (poi: SurroundPoi) => boolean): number {
  return pois.filter((poi) => poi.origin === "amap" && poi.distance <= radius && test(poi)).length;
}

export function diagnose(report: SurroundReport | null | undefined): Diagnosis {
  const pois = (report?.pois ?? []).filter((poi) => poi.origin === "amap");
  const measured = Boolean(report && report.source === "amap" && !report.unavailable && pois.length > 0);
  if (!measured) {
    return {
      measured: false,
      headline: "未获取高德实测数据",
      offices500: null,
      homes500: null,
      malls1000: null,
      campuses3000: null,
      nearestMetro: null,
      nails500: null,
      capped: [],
      pois: [],
    };
  }
  const capped = report?.cappedCategories ?? [];
  const offices500 = capped.includes("写字楼") ? null : count(pois, 500, (poi) => poi.subtype.includes("写字楼"));
  const homes500 = count(pois, 500, (poi) => /公寓|住宅/.test(poi.subtype));
  const malls1000 = count(pois, 1000, (poi) => poi.subtype.includes("购物中心"));
  const campuses3000 = count(pois, 3000, (poi) => poi.subtype.includes("高校"));
  const metros = pois.filter((poi) => poi.subtype.includes("地铁"));
  const nearestMetro = metros.length ? Math.min(...metros.map((poi) => poi.distance)) : null;
  const nailCapped = capped.some((word) => word === "美甲" || word === "美睫");
  const nails500 = nailCapped ? null : count(pois, 500, (poi) => poi.group === "competitor");
  const metroText = nearestMetro === null ? "3km 内未返回地铁站" : `最近地铁 ${nearestMetro} 米`;
  const nailText = nailCapped ? "美甲/美睫已达接口上限，不可引用" : `500m 内美甲/美睫 ${nails500} 家`;
  return {
    measured: true,
    headline: `${offices500 === null ? "写字楼已达接口上限，不可引用" : `500m 内写字楼 ${offices500} 处`} · 公寓/住宅 ${homes500} 处 · 1km 内商场 ${malls1000} 处 · 3km 内高校 ${campuses3000} 处 · ${metroText} · ${nailText}。条数已按名称、地址、坐标去重。高德实测，直线距离，不能判断是否同楼。`,
    offices500,
    homes500,
    malls1000,
    campuses3000,
    nearestMetro,
    nails500,
    capped,
    pois,
  };
}
