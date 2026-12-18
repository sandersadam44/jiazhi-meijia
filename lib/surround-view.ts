export const RADII = [500, 1000, 3000] as const;
export type Radius = (typeof RADII)[number];

export type SurroundGroup = "competitor" | "beauty" | "mall" | "community" | "transit";
export type SurroundLayer = "competitor" | "beauty" | "anchor" | "transit";
export type PriceBandId = "引流" | "中端" | "高端";
export type DealHeat = "内卷" | "有活动" | "平稳";

export interface SurroundPoi {
  id: string;
  name: string;
  group: SurroundGroup;
  layer: SurroundLayer;
  subtype: string;
  distance: number;
  minutes: number;
  angle: number;
  /** 仅高德返回了坐标时才有，沙盘只用这个落点。 */
  lng?: number;
  lat?: number;
  ticket?: number;
  band?: PriceBandId;
  deal?: DealHeat;
  note: string;
  origin: "sample" | "amap";
}

export interface HeatSlot {
  period: "工作日午休" | "工作日晚高峰" | "周末下午";
  score: number;
  level: "活跃" | "一般" | "偏淡";
  note: string;
}

export interface SurroundContext {
  spending: number;
  sinking: boolean;
  circleType: string;
  female: number;
}

export interface SurroundReport {
  source: "sample" | "amap" | "mixed" | "none";
  fallback?: string;
  /** 没有高德实测时为 true，此时不得填入编造的门店。 */
  unavailable?: boolean;
  center: string;
  /** 高德地理编码得到的中心点。没有则沙盘不摆放周边建筑。 */
  centerPoint?: { lng: number; lat: number } | null;
  /** 某一类检索的 count ≥ 600，该类数量不可引用。 */
  cappedCategories?: string[];
  note: string;
  pois: SurroundPoi[];
  heat: HeatSlot[];
  context: SurroundContext;
}

export const DIRECTORY_NOTE = "未获取高德实测数据";

export function unavailableSurround(center: string, note = DIRECTORY_NOTE): SurroundReport {
  return {
    source: "none",
    unavailable: true,
    center,
    centerPoint: null,
    note,
    pois: [],
    heat: [],
    context: { spending: 0, sinking: false, circleType: "", female: 0 },
  };
}

export interface PriceBand {
  band: PriceBandId;
  label: string;
  range: string;
  count: number;
  share: number;
  gap: boolean;
  crowded: boolean;
  hint: string;
}

export const GROUP_TABS: { id: SurroundGroup; label: string }[] = [
  { id: "competitor", label: "竞品" },
  { id: "beauty", label: "美业配套" },
  { id: "mall", label: "商场写字楼" },
  { id: "community", label: "社区高校" },
  { id: "transit", label: "交通" },
];

export const LAYER_META: { id: SurroundLayer; label: string; color: string }[] = [
  { id: "competitor", label: "直接竞品", color: "#b4334e" },
  { id: "beauty", label: "美业与女性消费", color: "#c47b32" },
  { id: "anchor", label: "客流载体", color: "#3c6d90" },
  { id: "transit", label: "交通节点", color: "#2c7a62" },
];

export function layerOf(group: SurroundGroup): SurroundLayer {
  if (group === "competitor") return "competitor";
  if (group === "beauty") return "beauty";
  if (group === "transit") return "transit";
  return "anchor";
}

export function layerColor(layer: SurroundLayer): string {
  return LAYER_META.find((item) => item.id === layer)?.color ?? "#746861";
}

export function walkMinutes(distance: number): number {
  return Math.max(1, Math.round(distance / 83));
}

export function radiusLabel(radius: Radius): string {
  if (radius === 500) return "500m · 约 6 分钟";
  if (radius === 1000) return "1km · 约 12 分钟";
  return "3km · 辐射圈";
}

export function within(pois: SurroundPoi[], radius: number): SurroundPoi[] {
  return pois.filter((item) => item.distance <= radius).sort((a, b) => a.distance - b.distance);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function levelOf(score: number): HeatSlot["level"] {
  if (score >= 75) return "活跃";
  if (score >= 55) return "一般";
  return "偏淡";
}

export function siteHeat(input: { name: string; circleType: string; female: number; spending: number }): HeatSlot[] {
  let noon = 58;
  let evening = 70;
  let weekend = 74;
  if (input.circleType === "核心购物中心") {
    noon = 64;
    evening = 78;
    weekend = 88;
  } else if (input.circleType === "商业步行街") {
    noon = 60;
    evening = 72;
    weekend = 86;
  } else if (input.circleType === "大学城") {
    noon = 76;
    evening = 82;
    weekend = 58;
  } else if (input.circleType === "写字楼商圈") {
    noon = 84;
    evening = 80;
    weekend = 36;
  } else if (input.circleType === "社区商业") {
    noon = 46;
    evening = 82;
    weekend = 74;
  } else if (input.circleType === "县城核心街") {
    noon = 52;
    evening = 68;
    weekend = 80;
  }
  const shift = (input.female - 75) * 0.35;
  noon += shift;
  evening += shift;
  weekend += shift;
  if (input.female < 60) {
    noon -= 22;
    evening -= 18;
    weekend -= 24;
  }
  if (input.circleType === "商业步行街" && input.spending < 70) weekend += 6;
  const scores = [clamp(Math.round(noon), 18, 96), clamp(Math.round(evening), 18, 96), clamp(Math.round(weekend), 18, 96)];
  const notes = [
    scores[0] >= 75 ? "午休有人下楼或进商场，适合接办公和购物的顺路客。" : "午休年轻女性不多，别把保本押在中午这一档。",
    scores[1] >= 75 ? "下班后愿意进店，而不只是路过吃饭。晚高峰要在工作日看一次。" : "晚高峰更多是吃饭人流，美甲留不住的话就降预期。",
    scores[2] >= 75 ? "周末下午是这一圈最像目标客的时段，踩点优先排在这里。" : "周末不一定更热闹。学生城看学期，写字楼看工作日。",
  ];
  const periods: HeatSlot["period"][] = ["工作日午休", "工作日晚高峰", "周末下午"];
  return periods.map((period, index) => ({
    period,
    score: scores[index],
    level: levelOf(scores[index]),
    note: notes[index],
  }));
}

export function priceBands(pois: SurroundPoi[], radius: number, context: SurroundContext): PriceBand[] {
  const comps = within(pois, radius).filter((item) => item.group === "competitor");
  const total = comps.length;
  const campus = context.circleType === "大学城" || context.spending < 66;
  const specs: { band: PriceBandId; label: string; range: string; hint: string }[] = [
    { band: "引流", label: "低价引流店", range: "客单低于参考价六成", hint: "低价带是空的。若客流本身价格敏感，可以留一个引流款，不要把整店做成 9.9。" },
    { band: "中端", label: "中端品质店", range: "接近本商圈参考客单", hint: "中端品质店偏少，日常款和会员有位置，适合大多数首店。" },
    { band: "高端", label: "高端定制店", range: "高于参考价，预约为主", hint: "高端带还空着。消费力撑得住再做预约制，不要用团购去填这个带。" },
  ];
  return specs.map((spec) => {
    const count = comps.filter((item) => item.band === spec.band).length;
    const share = total === 0 ? 0 : count / total;
    const gap =
      spec.band === "引流"
        ? count === 0 && (context.circleType === "大学城" || context.spending < 68)
        : spec.band === "中端"
          ? share < 0.22 && total >= 4 && !campus
          : count === 0 && context.spending >= 78 && !context.sinking && context.circleType !== "大学城";
    return { ...spec, count, share, gap, crowded: spec.band === "引流" && share >= 0.5 && total >= 3 };
  });
}

export function opportunity(bands: PriceBand[], competitorCount: number): string {
  if (competitorCount === 0) return "这一圈还没有直接竞品。先到现场确认是真的空，而不是样本没画到。";
  const gaps = bands.filter((item) => item.gap);
  if (gaps.length > 0) return `${gaps.map((item) => item.label).join("、")}出现价格带空位。${gaps[0].hint}`;
  const crowded = bands.find((item) => item.crowded);
  if (crowded) return `低价引流已经占了 ${Math.round(crowded.share * 100)}%。再开一家拼团购的店，很容易陷进价格战。`;
  const missing = bands.filter((item) => item.count === 0);
  if (missing.length > 0) return `${missing.map((item) => item.label).join("、")}这一圈还没看到。先到现场确认是真没有，还是样本没画到。`;
  if (competitorCount >= 8) return `这一圈直接竞品 ${competitorCount} 家，价格带没有明显空档。新店要错开款式，不要再压低价。`;
  return "三个价格带都有店。新店至少和最近一家错开 30 元客单，并用美团核对真实团购价。";
}
