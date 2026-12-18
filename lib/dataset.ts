import { CURATED, type CircleDraft } from "./curated";
import { PUBLIC_CIRCLE_CREDIT, PUBLIC_CIRCLE_ROWS, publicCircleId } from "./public-circles";
import {
  GEO,
  STRONG_COUNTY_CITIES,
  aliasesOf,
  coreName,
  defaultPlace,
  findCity,
  findDistrict,
  findProvince,
} from "./geo";
import { anchorOf, grainOf, MEITUAN_CHECK, provenanceOf } from "./grain";
import { defaultCosts, defaultInvestment, defaultScale, evaluate, studioRentBand, studioTicket, tierLabel } from "./model";
import { orderCircles } from "./order";

export { orderCircles };
import type {
  Baseline,
  BootPayload,
  CircleCard,
  CircleListPayload,
  CircleType,
  District,
  EvalInput,
  Hint,
  PlaceRef,
  SampleQuality,
  SearchHit,
} from "./types";

export interface AmapPlace {
  name: string;
  kind: "mall" | "street" | "office" | "campus" | "metro";
}

export interface AmapSnap {
  nailCount: number | null;
  nailSaturated: boolean;
  malls: { name: string }[];
  campuses: number;
  beautyCount: number | null;
  places: AmapPlace[];
}

interface Located extends PlaceRef {
  tier: 1 | 2 | 3 | 4;
  sinking: boolean;
  strong: boolean;
  custom: boolean;
  known: boolean;
}

interface IndexRow {
  kind: SearchHit["kind"];
  label: string;
  detail: string;
  province: string;
  city: string;
  district: string;
  circleId?: string;
  sinking: boolean;
  strong: boolean;
  alias: string;
}

const INDEX: IndexRow[] = [];

for (const province of GEO) {
  const firstCity = province.cities[0];
  const firstDistrict = firstCity.districts[0];
  for (const alias of aliasesOf(province.name)) {
    INDEX.push({
      kind: "province",
      label: province.name,
      detail: "省 / 直辖市",
      province: province.name,
      city: firstCity.name,
      district: firstDistrict.name,
      sinking: firstDistrict.sinking,
      strong: firstDistrict.strong,
      alias,
    });
  }
  for (const city of province.cities) {
    const district = city.districts[0];
    for (const alias of aliasesOf(city.name)) {
      INDEX.push({
        kind: "city",
        label: city.name,
        detail: `${province.name} · ${tierLabel(city.tier)}`,
        province: province.name,
        city: city.name,
        district: district.name,
        sinking: district.sinking,
        strong: district.strong,
        alias,
      });
    }
    for (const item of city.districts) {
      for (const alias of aliasesOf(item.name)) {
        INDEX.push({
          kind: "district",
          label: item.name,
          detail: `${province.name} · ${city.name}`,
          province: province.name,
          city: city.name,
          district: item.name,
          sinking: item.sinking,
          strong: item.strong,
          alias,
        });
      }
    }
  }
}

for (const [province, city, district, name] of PUBLIC_CIRCLE_ROWS) {
  if (CURATED.some((item) => item.province === province && item.city === city && item.district === district && overlapsName(item.name, name))) {
    continue;
  }
  const found = findDistrict(province, city, district);
  INDEX.push({
    kind: "circle",
    label: name,
    detail: `${city === "市辖区" ? province : city} · ${district} · 公开商圈`,
    province,
    city,
    district,
    circleId: publicCircleId(province, city, district, name),
    sinking: found?.district.sinking ?? false,
    strong: found?.district.strong ?? false,
    alias: name,
  });
}

for (const circle of CURATED) {
  const found = findDistrict(circle.province, circle.city, circle.district);
  const keys = new Set([circle.name, ...circle.name.split(/[·、/]/)]);
  for (const key of keys) {
    for (const alias of aliasesOf(key)) {
      INDEX.push({
        kind: "circle",
        label: circle.name,
        detail: `${circle.city === "市辖区" ? circle.province : circle.city} · ${circle.district}`,
        province: circle.province,
        city: circle.city,
        district: circle.district,
        circleId: circle.id,
        sinking: found?.district.sinking ?? false,
        strong: found?.district.strong ?? false,
        alias,
      });
    }
  }
}

export const QUICK = [
  { label: "杭州上城", province: "浙江省", city: "杭州市", district: "上城区", circleId: "hz-sc-hubin" },
  { label: "成都太古里", province: "四川省", city: "成都市", district: "锦江区", circleId: "cd-jj-taikoo" },
  { label: "深圳海岸城", province: "广东省", city: "深圳市", district: "南山区", circleId: "sz-ns-coast" },
  { label: "昆山万达", province: "江苏省", city: "苏州市", district: "昆山市", circleId: "sz-ks-wanda" },
  { label: "大理古城", province: "云南省", city: "大理白族自治州", district: "大理市", circleId: "dl-dl-old" },
  { label: "临海府城", province: "浙江省", city: "台州市", district: "临海市", circleId: "tz-lh-ziyang" },
  { label: "郑州万象城", province: "河南省", city: "郑州市", district: "金水区", circleId: "zz-js-mixc" },
  { label: "浏阳淮川", province: "湖南省", city: "长沙市", district: "浏阳市", circleId: "cs-ly-huaichuan" },
];

function hash(seed: string): number {
  let value = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0) / 4294967295;
}

function clampCount(value: number): number {
  return Math.max(0, Math.round(value));
}

export function hintFor(sinking: boolean, strong: boolean): Hint | null {
  if (!sinking) return null;
  if (strong) {
    return {
      tone: "strong-county",
      title: "县级市 · 数据口径已降级",
      body: "这里按县级市而不是市辖区评估。优先看核心综合体、主商业街和大社区入口。强县的消费力可以不低，但公开样本仍比市区稀，评分只做初筛，请把工作日午、工作日晚和周末下午的客流、竞品团购价和在座率核完再谈租金。",
    };
  }
  return {
    tone: "county",
    title: "县城 / 下沉市场 · 数据口径已降级",
    body: "县和县级市的客流、竞品公开数据比市区稀，模型主要覆盖核心综合体、主商业街和大社区入口。请把这些点当成初筛，并用踩点清单做实地核验，不要直接按市区逻辑交定金。",
  };
}

export function locate(input: Partial<PlaceRef> & { address?: string }): Located {
  const province = findProvince(input.province ?? "");
  const city = province?.cities.find((item) => item.name === input.city);
  const district = city?.districts.find((item) => item.name === input.district);
  if (province && city && district) {
    return {
      province: province.name,
      city: city.name,
      district: district.name,
      tier: city.tier,
      sinking: district.sinking,
      strong: district.strong,
      custom: false,
      known: true,
    };
  }
  if (province && city && input.district) {
    const name = input.district;
    const sinking = /县|旗|自治县/.test(name) || (/市$/.test(name) && name !== city.name);
    return {
      province: province.name,
      city: city.name,
      district: name,
      tier: city.tier,
      sinking,
      strong: STRONG_COUNTY_CITIES.has(name),
      custom: true,
      known: true,
    };
  }
  if (province && city) {
    const first = city.districts[0];
    return {
      province: province.name,
      city: city.name,
      district: first.name,
      tier: city.tier,
      sinking: first.sinking,
      strong: first.strong,
      custom: false,
      known: true,
    };
  }
  const blob = [input.address, input.district, input.city, input.province].filter(Boolean).join("");
  if (blob) {
    const hit = searchPlaces(blob).find((item) => item.kind !== "custom");
    if (hit) {
      const known = locate({ province: hit.province, city: hit.city, district: hit.district });
      if (known.known && input.district && input.district !== hit.district && !findDistrict(hit.province, hit.city, input.district)) {
        return locate({ province: hit.province, city: hit.city, district: input.district });
      }
      return known;
    }
  }
  const text = blob || "自定义地址";
  const sinking = /县|旗|自治县/.test(text);
  return {
    province: input.province || "自定义",
    city: input.city || "自定义",
    district: input.district || input.address || "自定义地址",
    tier: sinking ? 4 : 3,
    sinking,
    strong: STRONG_COUNTY_CITIES.has(input.district || "") || STRONG_COUNTY_CITIES.has(text),
    custom: true,
    known: false,
  };
}

function placeLabel(located: Located): string {
  if (located.district === "中心城区" || located.district === "市辖区") {
    const city = coreName(located.city);
    if (city !== "市辖区" && city !== "中心城区") return city;
    return coreName(located.province);
  }
  const district = coreName(located.district);
  if (district && district !== "市辖区" && district !== "中心城区") return district;
  return coreName(located.city);
}

function rentBand(located: Located, type: CircleType): [number, number] {
  const county = located.sinking && !located.strong;
  const tier = county ? 4 : located.strong ? (Math.min(located.tier, 3) as 1 | 2 | 3 | 4) : located.tier;
  const table = {
    1: { mall: [28000, 62000], street: [16000, 38000], office: [15000, 36000], community: [9000, 20000], campus: [10000, 22000], county: [6000, 14000] },
    2: { mall: [14000, 32000], street: [8000, 18000], office: [7000, 16000], community: [4500, 11000], campus: [5000, 12000], county: [3500, 8000] },
    3: { mall: [8000, 18000], street: [4500, 10000], office: [4000, 9000], community: [2800, 6500], campus: [3000, 7000], county: [2200, 5500] },
    4: { mall: [4500, 10000], street: [2500, 6000], office: [2200, 5200], community: [1800, 4200], campus: [1800, 4500], county: [1500, 3800] },
  } as const;
  const key =
    type === "核心购物中心"
      ? "mall"
      : type === "写字楼商圈"
        ? "office"
        : type === "社区商业"
          ? "community"
          : type === "大学城"
            ? "campus"
            : type === "县城核心街"
              ? "county"
              : "street";
  return [...table[tier][key]];
}

function ticketFor(located: Located, type: CircleType): number {
  const tier = located.sinking && !located.strong ? 4 : located.tier;
  const table = {
    1: { mall: 308, street: 228, office: 268, community: 178, campus: 148, county: 138 },
    2: { mall: 218, street: 168, office: 198, community: 148, campus: 118, county: 128 },
    3: { mall: 168, street: 138, office: 158, community: 118, campus: 98, county: 108 },
    4: { mall: 128, street: 108, office: 118, community: 98, campus: 88, county: 88 },
  } as const;
  const key =
    type === "核心购物中心"
      ? "mall"
      : type === "写字楼商圈"
        ? "office"
        : type === "社区商业"
          ? "community"
          : type === "大学城"
            ? "campus"
            : type === "县城核心街"
              ? "county"
              : "street";
  return table[tier][key];
}

function estimatedAdvice(name: string, type: CircleType, female: number, competitors: number, sinking: boolean): string {
  const head = `${name}是结构片区，不是已核实的商场或美团商圈名，不要把它当成锚点。`;
  if (type === "县城核心街" || (sinking && type === "商业步行街")) {
    return `${head}女性指数约 ${female}，竞品约 ${competitors} 家。先找真实主街外溢的公寓，月租按 1000–3000 元问。`;
  }
  if (type === "核心购物中心") {
    return `${head}女性指数约 ${female}。先到美团核对真实综合体，再看周边写字楼或公寓，不要按商场一楼租金建模。`;
  }
  if (type === "大学城") {
    return `${head}年轻客多、价格敏感，竞品约 ${competitors} 家。客单价用 88–108 元，店开在校外公寓而不是底商橱窗。`;
  }
  if (type === "写字楼商圈") {
    return `${head}先看同楼美业、门禁能不能上、夜间电梯是否安全，没有临街门头不算否决。`;
  }
  return `${head}女性指数约 ${female}。社区公寓适合私域复购，先核入住率、团购价和水电是商用还是民用。`;
}

function generate(located: Located): CircleDraft[] {
  const label = placeLabel(located);
  const seed = `${located.province}|${located.city}|${located.district}`;
  const roll = hash(seed);
  const templates: { type: CircleType; name: string }[] = located.sinking
    ? [
        { type: "核心购物中心", name: `${label}综合体片区（结构）` },
        { type: "县城核心街", name: `${label}主街片区（结构）` },
        { type: "社区商业", name: `${label}社区片区（结构）` },
        roll > 0.55
          ? { type: "大学城", name: `${label}学校片区（结构）` }
          : { type: "商业步行街", name: `${label}老城片区（结构）` },
      ]
    : [
        { type: "核心购物中心", name: `${label}商场片区（结构）` },
        { type: "商业步行街", name: `${label}步行街片区（结构）` },
        { type: "写字楼商圈", name: `${label}写字楼片区（结构）` },
        { type: "社区商业", name: `${label}社区片区（结构）` },
        ...(located.tier <= 3 || roll > 0.45 ? [{ type: "大学城" as const, name: `${label}高校片区（结构）` }] : []),
      ];
  return templates.map((item) => {
    const jitter = hash(`${seed}|${item.type}`);
    const tierBoost = located.tier === 1 ? 8 : located.tier === 2 ? 4 : located.tier === 3 ? 0 : -4;
    const sinkDrop = located.sinking && !located.strong ? -6 : 0;
    const strongBoost = located.strong ? 4 : 0;
    const femaleBase =
      item.type === "大学城" ? 84 : item.type === "核心购物中心" ? 78 : item.type === "写字楼商圈" ? 70 : 74;
    const female = Math.max(42, Math.min(94, Math.round(femaleBase + tierBoost + sinkDrop + strongBoost + (jitter - 0.5) * 8)));
    const competitorBase =
      item.type === "核心购物中心" ? 5 : item.type === "大学城" ? 5 : item.type === "县城核心街" ? 2 : item.type === "社区商业" ? 3 : 4;
    const competitors = clampCount(competitorBase + (jitter > 0.7 ? 2 : jitter < 0.3 ? -1 : 0));
    const [rentMin, rentMax] = rentBand(located, item.type).map((value, index) =>
      Math.round(value * (index === 0 ? 0.94 + jitter * 0.08 : 0.96 + jitter * 0.1)),
    ) as [number, number];
    return {
      id: `est-${located.province}-${located.city}-${located.district}-${item.type}`,
      province: located.province,
      city: located.city,
      district: located.district,
      name: item.name,
      type: item.type,
      female,
      beauty: Math.max(40, female - 6),
      competitors,
      carrier: Math.max(48, Math.min(90, female - (located.sinking ? 6 : 0) + (item.type === "写字楼商圈" ? 4 : 0))),
      spending: Math.max(42, Math.min(90, (located.tier === 1 ? 84 : located.tier === 2 ? 76 : located.tier === 3 ? 66 : 56) + (located.strong ? 6 : 0) - (located.sinking && !located.strong ? 8 : 0))),
      rentMin,
      rentMax,
      ticket: ticketFor(located, item.type),
      energy: located.sinking ? "县城核心" : located.tier <= 2 ? "城市级" : "区域级",
      advice: estimatedAdvice(item.name, item.type, female, competitors, located.sinking),
      highlights: ["结构估算", tierLabel(located.tier), item.type],
    };
  });
}

function present(draft: CircleDraft, located: Located, quality: SampleQuality, note?: string): CircleCard {
  const scale = defaultScale(draft.type, located.sinking, located.strong);
  const shopType = scale.shopType;
  const area = scale.area;
  const techs = scale.techs;
  const investment = defaultInvestment(located.tier, located.sinking, located.strong, shopType);
  const [rentMin, rentMax] = studioRentBand(located.tier, located.sinking, located.strong);
  const ticket = studioTicket(located.tier, located.sinking);
  const grain = grainOf(draft.type, draft.name);
  const provenance = provenanceOf(quality);
  const anchor = anchorOf(draft.name, quality);
  const studioNote =
    provenance === "结构估算"
      ? "结构片区没有核实过的商场名，这里不补造锚点。"
      : `核心锚点沿用已收录名称：${anchor}。`;
  const advice = `${provenance} · ${grain}${anchor ? ` · 锚点 ${anchor}` : ""}。这是名录或检索到的名称，不是客流、竞品数或美团销量。`;
  const baseline: Baseline = {
    id: draft.id,
    source: quality === "amap" ? "amap" : "sample",
    quality,
    province: located.province,
    city: located.city,
    district: located.district,
    circleId: draft.id,
    name: draft.name,
    circleType: draft.type,
    sinking: located.sinking,
    strong: located.strong,
    tier: located.tier,
    female: draft.female,
    beauty: draft.beauty,
    competitors: draft.competitors,
    carrier: draft.carrier,
    spending: draft.spending,
    rentMin,
    rentMax,
    recommendedTicket: ticket,
    energy: draft.energy,
    advice,
    highlights: [...new Set([...draft.highlights, grain, provenance])],
    addressHint: `${located.province}${located.city === "市辖区" ? "" : located.city}${located.district} ${draft.name}`,
    note: [note, studioNote, MEITUAN_CHECK].filter(Boolean).join(""),
  };
  const prefill: EvalInput = {
    shopType,
    area,
    rent: Math.round((rentMin + rentMax) / 2),
    ticket,
    techs,
    investment,
    address: draft.name,
    ordersPerTech: 5,
    ...defaultCosts(shopType),
  };
  const result = evaluate(baseline, prefill);
  return {
    id: draft.id,
    province: located.province,
    city: located.city,
    district: located.district,
    name: draft.name,
    type: draft.type,
    shopType,
    energy: draft.energy,
    advice,
    highlights: baseline.highlights,
    addressHint: baseline.addressHint,
    quality,
    female: draft.female,
    beauty: draft.beauty,
    competitors: draft.competitors,
    carrier: draft.carrier,
    spending: draft.spending,
    rentMin,
    rentMax,
    ticket,
    area,
    techs,
    investment,
    score: result.score,
    grade: result.grade,
    dimensions: result.dimensions,
    grain,
    anchor,
    provenance,
    profit: result.economics.expectedProfit,
    paybackMonths: result.economics.paybackMonths,
    dailyBreakEven: result.economics.dailyBreakEven,
    tight: result.warnings.some((item) => item.level === "red"),
    baseline,
    prefill,
  };
}

function listQuality(cards: CircleCard[]): SampleQuality {
  const kinds = new Set(cards.map((card) => card.quality));
  if (kinds.size === 1) return [...kinds][0];
  return "mixed";
}

function noteFor(cards: CircleCard[], source: "sample" | "amap"): string {
  if (cards.length === 0) {
    return "当前未接通高德实测，以下仅展示公开商圈名录（来自 46319943/BusinessDistrict），不编造周边门店数和画像。这个区县名录里没有商圈名，可以直接去做经营算账。";
  }
  const hasPublic = cards.some((card) => card.quality === "public");
  const hasCurated = cards.some((card) => card.quality === "curated");
  const focus = focusLine(cards[0]);
  const head = focus ? `${focus}${MEITUAN_CHECK}` : MEITUAN_CHECK;
  if (hasPublic && hasCurated) {
    return `${head}公开商圈名来自 ${PUBLIC_CIRCLE_CREDIT}，并保留已收录的精选名称。没有客流指数，也没有美团销量。`;
  }
  if (hasPublic) {
    return `${head}这个区县的商圈名来自 ${PUBLIC_CIRCLE_CREDIT}。没有客流指数，也没有美团销量。`;
  }
  if (source === "amap") return `${head}片区名称来自高德 POI 检索。点名不是核销，也不是人口画像。`;
  if (hasCurated) return `${head}这里用的是已收录名称，不是推算出来的商圈，也不是美团销量。`;
  return `${head}当前没有可展示的商圈名。不编造。`;
}

const FOCUS_DISTRICTS = new Set(["椒江区", "黄岩区", "路桥区", "临海市", "温岭市", "玉环市"]);

function focusLine(card: CircleCard | undefined): string {
  if (!card || card.province !== "浙江省") return "";
  if (card.city === "杭州市") return "杭州按片区看：核心综合体、主商业街、社区生活圈、写字楼片区和大学城分开筛。锚点只用已收录名称。";
  if (card.city === "台州市" && FOCUS_DISTRICTS.has(card.district)) {
    return `${card.district}按美团式片区标注。椒江、临海、温岭有精选锚点；黄岩、路桥、玉环若只有结构片区，说明公开名录没有具体商场名。`;
  }
  return "";
}

function amapDrafts(located: Located, snap: AmapSnap): CircleDraft[] {
  const places = snap.places ?? [];
  if (places.length === 0) return [];
  const nail = snap.nailCount;
  return places.slice(0, 8).map((place, index) => {
    const type: CircleType =
      place.kind === "mall" ? "核心购物中心" : place.kind === "street" ? "商业步行街" : place.kind === "campus" ? "大学城" : "写字楼商圈";
    const base = generate(located).find((item) => item.type === type) ?? generate(located)[0];
    const kindLabel = { mall: "购物中心", street: "商业街", office: "写字楼", campus: "高校", metro: "地铁站" }[place.kind];
    const name = place.kind === "metro" ? `${place.name.replace(/站$/, "")}片区` : place.name;
    const heat = nail === null ? "" : `区县美甲相关 POI 约 ${nail}${snap.nailSaturated ? "+" : ""} 条，这是检索条数，不是核销。`;
    return {
      ...base,
      id: `amap-${located.district}-${place.kind}-${index}`,
      name: name.slice(0, 40),
      type,
      competitors: Math.max(1, nail === null ? base.competitors : Math.round(nail / Math.max(places.length, 1))),
      advice: `${name}来自高德${kindLabel}检索，只说明这个点存在。${heat}按外溢写字楼或公寓工作室看，月租不要套商场一楼。`,
      highlights: ["高德实测聚类", grainOf(type, name), kindLabel],
      energy: located.sinking ? "县城核心" : located.tier <= 2 ? "城市级" : "区域级",
    };
  });
}

function overlapsName(left: string, right: string): boolean {
  const norm = (value: string) => value.replace(/[·・\s]/g, "");
  const a = norm(left);
  const b = norm(right);
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.includes(short);
}

function publicType(name: string, sinking: boolean): CircleType {
  if (/大学城|高校/.test(name) || (/大学|学院/.test(name) && !/路|街/.test(name))) return "大学城";
  if (/写字楼|CBD|金融城|商务区/.test(name)) return "写字楼商圈";
  if (/万达|银泰|万象城|大悦城|吾悦|印象城|凯德|天街|百货|购物中心|奥特莱斯|万象汇|来福士|恒隆|太古里|永旺/.test(name)) {
    return "核心购物中心";
  }
  if (sinking) return "县城核心街";
  return "商业步行街";
}

function publicDrafts(located: Located): CircleDraft[] {
  const template = generate(located);
  return PUBLIC_CIRCLE_ROWS.filter((row) => row[0] === located.province && row[1] === located.city && row[2] === located.district).map(
    (row) => {
      const name = row[3];
      const type = publicType(name, located.sinking);
      const base = template.find((item) => item.type === type) ?? template[0];
      const jitter = hash(`${located.province}|${located.city}|${located.district}|pub|${name}`);
      const competitors = clampCount(base.competitors + (jitter > 0.72 ? 1 : jitter < 0.28 ? -1 : 0));
      return {
        ...base,
        id: publicCircleId(located.province, located.city, located.district, name),
        name,
        type,
        competitors,
        advice: `${name}来自公开商圈名录，不是美团实时热度。片区按名称归成${grainOf(type, name)}。竞品约 ${competitors} 家，是估算。工作室月租按 1000–3000 元参考，不是商场底商。`,
        highlights: ["公开名录", grainOf(type, name), type],
        energy: located.sinking ? "县城核心" : located.tier <= 2 ? "城市级" : "区域级",
      };
    },
  );
}

export function listCircles(input: Partial<PlaceRef>, snap?: AmapSnap | null): CircleListPayload {
  const located = locate(input);
  const curated = CURATED.filter(
    (item) => item.province === located.province && item.city === located.city && item.district === located.district,
  );
  const named = publicDrafts(located).filter((item) => !curated.some((draft) => overlapsName(draft.name, item.name)));
  const measured = snap ? amapDrafts(located, snap) : [];
  let drafts = [...curated, ...named];
  for (const item of measured) {
    if (!drafts.some((draft) => overlapsName(draft.name, item.name))) drafts.push(item);
  }
  let usedAmap = measured.length > 0;
  drafts = drafts.filter((item) => !item.id.startsWith("est-"));
  if (snap && snap.nailCount !== null && !usedAmap && drafts.length > 0) {
    const current = drafts.reduce((sum, item) => sum + item.competitors, 0) || 1;
    const weight = snap.nailSaturated ? 0.15 : 0.3;
    drafts = drafts.map((item) => {
      const toward = Math.max(1, Math.round((snap.nailCount as number) * (item.competitors / current)));
      return {
        ...item,
        competitors: clampCount(item.competitors * (1 - weight) + toward * weight),
      };
    });
    usedAmap = true;
  }
  const qualityFor = (draft: CircleDraft): SampleQuality => {
    if (draft.id.startsWith("amap-")) return "amap";
    if (draft.id.startsWith("est-")) return "estimated";
    if (draft.id.startsWith("pub-")) return "public";
    return "curated";
  };
  const publicNote = `名称来自 ${PUBLIC_CIRCLE_CREDIT}。本卡评分、竞品、租金、客单均为估算，不是实测。`;
  const amapNote =
    usedAmap && snap?.nailCount !== null
      ? `高德检索到美甲相关 POI 约 ${snap?.nailCount}${snap?.nailSaturated ? "+" : ""} 条（区县口径，含未营业）。`
      : undefined;
  const circles = drafts
    .map((draft) => present(draft, located, qualityFor(draft), qualityFor(draft) === "public" ? publicNote : amapNote))
    .sort((a, b) => b.score - a.score);
  const quality = listQuality(circles);
  const source = usedAmap ? "amap" : "sample";
  return {
    source,
    quality,
    sinking: located.sinking,
    strong: located.strong,
    hint: hintFor(located.sinking, located.strong),
    place: {
      province: located.province,
      city: located.city,
      district: located.district,
      tier: located.tier,
      tierLabel: tierLabel(located.tier),
    },
    circles,
    note: noteFor(circles, source),
  };
}

function matchAlias(alias: string, query: string): { mode: "contains" | "prefix"; rest: number } | null {
  if (alias.length < 2 || query.length < 1) return null;
  if (query.includes(alias)) return { mode: "contains", rest: 0 };
  if (query.length >= 2 && alias.startsWith(query)) {
    const rest = alias.slice(query.length);
    if (rest.length === 0) return { mode: "prefix", rest: 0 };
    if (/^(特别行政区|自治区|自治州|新区|街道|地区|省|市|区|县|州|旗|盟)$/.test(rest)) {
      return { mode: "prefix", rest: rest.length };
    }
    if (rest.length <= 2) return { mode: "prefix", rest: rest.length };
  }
  return null;
}

export function searchPlaces(raw: string, context?: Partial<PlaceRef>): SearchHit[] {
  const query = raw.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, "").trim().slice(0, 40);
  if (!query) return [];
  const candidates: { row: IndexRow; start: number; end: number; score: number }[] = [];
  for (const row of INDEX) {
    const matched = matchAlias(row.alias, query);
    if (!matched) continue;
    const start = matched.mode === "contains" ? query.indexOf(row.alias) : 0;
    const end = matched.mode === "contains" ? start + row.alias.length : query.length;
    const kindBonus = row.kind === "circle" ? 36 : row.kind === "district" ? 22 : row.kind === "city" ? 12 : 6;
    const curatedBonus = row.kind === "circle" && row.circleId && !row.circleId.startsWith("pub-") ? 24 : 0;
    let score = row.alias.length * 10 + kindBonus + curatedBonus + (matched.mode === "contains" ? 8 : 0);
    if (row.alias === query) score += 40;
    if (row.alias === query && row.kind !== "circle") score += 30;
    if (matched.mode === "prefix" && matched.rest > 1) score -= 12;
    if (context?.district && row.district === context.district) score += 18;
    else if (context?.city && row.city === context.city) score += 8;
    candidates.push({ row, start, end, score });
  }
  const kept = candidates.filter((candidate) => {
    const span = candidate.end - candidate.start;
    return !candidates.some((other) => {
      const longer = other.end - other.start > span;
      const overlaps = candidate.start < other.end && other.start < candidate.end;
      return longer && overlaps;
    });
  });
  const best = new Map<string, { row: IndexRow; score: number }>();
  for (const candidate of kept) {
    const key = `${candidate.row.kind}|${candidate.row.province}|${candidate.row.city}|${candidate.row.district}|${candidate.row.circleId ?? ""}`;
    const previous = best.get(key);
    if (!previous || candidate.score > previous.score) best.set(key, { row: candidate.row, score: candidate.score });
  }
  const hits = [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ row }) => ({
      kind: row.kind,
      label: row.label,
      detail: row.detail,
      province: row.province,
      city: row.city,
      district: row.district,
      circleId: row.circleId,
      sinking: row.sinking,
      strong: row.strong,
      custom: false,
    }));
  if (query.length >= 2) {
    const anchor = hits.find((item) => item.kind === "district" || item.kind === "city" || item.kind === "circle");
    hits.push({
      kind: "custom",
      label: `评估「${query}」`,
      detail: anchor ? "把它当作具体铺位或未收录地址" : "未匹配到标准区划，按地址估算",
      province: anchor?.province || "自定义",
      city: anchor?.city || "自定义",
      district: anchor?.kind === "province" ? anchor.district : anchor?.district || query,
      circleId: undefined,
      sinking: anchor?.sinking || /县|旗|自治县/.test(query),
      strong: anchor?.strong || STRONG_COUNTY_CITIES.has(query),
      custom: true,
    });
  }
  return hits;
}

function cardById(id: string): CircleCard | null {
  const curated = CURATED.find((item) => item.id === id);
  if (curated) {
    return (
      listCircles({ province: curated.province, city: curated.city, district: curated.district }).circles.find(
        (item) => item.id === id,
      ) ?? null
    );
  }
  const row = PUBLIC_CIRCLE_ROWS.find((item) => publicCircleId(item[0], item[1], item[2], item[3]) === id);
  if (!row) return null;
  return listCircles({ province: row[0], city: row[1], district: row[2] }).circles.find((item) => item.id === id) ?? null;
}

function tweak(base: Baseline, address: string): Baseline {
  const drift = hash(`${address}|${base.district}`);
  const shift = Math.round((drift - 0.5) * 8);
  return {
    ...base,
    id: `addr-${Math.round(drift * 1e8).toString(36)}`,
    circleId: undefined,
    name: address,
    female: Math.max(35, Math.min(96, base.female + shift)),
    beauty: Math.max(35, Math.min(96, base.beauty + Math.round((drift - 0.5) * 6))),
    competitors: Math.max(0, base.competitors + (drift > 0.7 ? 1 : drift < 0.3 ? -1 : 0)),
    quality: base.quality === "amap" ? "amap" : base.quality === "curated" ? "curated" : "estimated",
    note: "按所在区县样本推演这个地址，不是该铺位的实测。",
    advice: `${address}放在${base.district}的样本里看。${base.advice}`,
  };
}

export function resolveBaseline(input: {
  province?: string;
  city?: string;
  district?: string;
  circleId?: string;
  address?: string;
}): Baseline {
  if (input.circleId) {
    const card = cardById(input.circleId);
    if (card) {
      if (input.address && input.address !== card.name) return { ...card.baseline, name: input.address };
      return card.baseline;
    }
  }
  const address = input.address?.trim() ?? "";
  if (address.length >= 2) {
    const circleHit = searchPlaces(address, input).find((item) => item.kind === "circle" && item.circleId);
    if (circleHit?.circleId) {
      const named = circleHit.label;
      const mentioned = address.includes(named) || named.includes(address) || named.split("·").some((part) => address.includes(part));
      if (mentioned) {
        const card = cardById(circleHit.circleId);
        if (card) return address === card.name ? card.baseline : { ...card.baseline, name: address };
      }
    }
  }
  const list = listCircles(input);
  const top = list.circles[0];
  if (!top) {
    const located = locate(input);
    const fallback = present(generate(located)[0], located, "estimated");
    return address ? tweak(fallback.baseline, address) : fallback.baseline;
  }
  if (address && !top.name.includes(address) && !address.includes(top.name)) return tweak(top.baseline, address);
  return top.baseline;
}

export function districtsFromNames(names: string[]): District[] {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  return unique
    .filter((name) => name !== "市辖区" && name !== "城区")
    .map((name) => {
      const county = /县$|旗$|自治县$/.test(name);
      const countyCity = /市$/.test(name);
      return {
        name,
        level: county ? "county" : countyCity ? "county-city" : "district",
        sinking: county || countyCity,
        strong: STRONG_COUNTY_CITIES.has(name),
      } as District;
    });
}

export function overlayDistricts(provinceName: string, cityName: string, names: string[]): District[] | null {
  const found = findCity(provinceName, cityName);
  if (!found) return null;
  const incoming = districtsFromNames(names);
  if (incoming.length < 2) return null;
  const onlyCenter = found.city.districts.length === 1 && found.city.districts[0].name === "中心城区";
  if (onlyCenter) return incoming.slice(0, 24);
  const extras = incoming.filter((item) => !found.city.districts.some((district) => district.name === item.name));
  if (extras.length === 0) return null;
  return [...found.city.districts, ...extras].slice(0, 40);
}

export function buildBoot(amapConfigured: boolean): BootPayload {
  return {
    meta: {
      mode: amapConfigured ? "amap" : "sample",
      amapConfigured,
      label: amapConfigured ? "高德优先" : "示例数据",
    },
    geo: GEO,
    quick: QUICK,
    list: listCircles(defaultPlace()),
  };
}

export function weightsOk(): boolean {
  return true;
}
