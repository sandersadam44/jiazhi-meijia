import {
  CIRCLE_TYPES,
  SHOP_TYPES,
  type Baseline,
  type CircleType,
  type DimensionScore,
  type Economics,
  type EvalInput,
  type EvalResult,
  type Grade,
  type ShopType,
  type Warning,
} from "./types";

export const DIMENSIONS: { key: DimensionScore["key"]; label: string; weight: number }[] = [
  { key: "female", label: "女性目标客群密度", weight: 0.25 },
  { key: "beauty", label: "美业与时尚聚集度", weight: 0.2 },
  { key: "competition", label: "美甲竞品格局", weight: 0.2 },
  { key: "carrier", label: "商业载体与交通", weight: 0.15 },
  { key: "spending", label: "消费力匹配度", weight: 0.1 },
  { key: "rentValue", label: "租金性价比", weight: 0.1 },
];

export const MODEL = {
  openDays: 26,
  materialRate: 0.1,
  commissionRate: 0.3,
  baseSalary: 2500,
  otherAdmin: 800,
  mallMarketing: 1800,
  streetMarketing: 900,
};

export const ASSUMPTIONS = [
  "每月按 26 个营业日计算。",
  "耗材约占客单价 10%，技师业绩提成约占 30%，这两项算变动成本，不在固定成本里重复计算。",
  "技师底薪和社保分摊按每人 2500 元/月计入固定成本。",
  "单人日产能：商场店 4.5 单、街铺 5 单、写字楼工作室 4 单、社区底商 5.2 单。",
  "稳态上座率按店型打折：商场 62%、街铺 70%、写字楼 58%、社区 72%，不是满负荷。",
  "物业能耗按面积估算：商场 40 元/㎡、写字楼 30 元/㎡、街铺 16 元/㎡、社区 14 元/㎡。",
  "回本是静态回本：初始投入 ÷ 月净利润。月净利润不足 200 元视为无法回本。",
  "租金区间和客流指数是选址模型参考，不是报价，也不是实测客流。",
];

export function clamp(n: number, min = 0, max = 100): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function gradeOf(score: number): Grade {
  if (score >= 80) return "强烈推荐";
  if (score >= 66) return "可考虑";
  return "谨慎";
}

export function tierLabel(tier: 1 | 2 | 3 | 4): string {
  if (tier === 1) return "一线";
  if (tier === 2) return "新一线";
  if (tier === 3) return "区域中心";
  return "地级市场";
}

export function isShopType(value: unknown): value is ShopType {
  return typeof value === "string" && (SHOP_TYPES as readonly string[]).includes(value);
}

export function isCircleType(value: unknown): value is CircleType {
  return typeof value === "string" && (CIRCLE_TYPES as readonly string[]).includes(value);
}

export function shopFor(type: CircleType): ShopType {
  if (type === "核心购物中心") return "商场店";
  if (type === "写字楼商圈") return "写字楼工作室";
  if (type === "社区商业") return "社区底商";
  return "街铺";
}

export function defaultInvestment(tier: number, sinking: boolean, strong: boolean, shop: ShopType): number {
  let base = tier === 1 ? 22 : tier === 2 ? 16 : tier === 3 ? 12 : 9;
  if (sinking && !strong) base = Math.min(base, 8);
  if (strong) base = Math.max(base, 12);
  if (shop === "商场店") base += 3;
  if (shop === "写字楼工作室") base -= 1;
  return Math.max(6, base);
}

export function defaultScale(type: CircleType, sinking: boolean, strong: boolean): {
  shopType: ShopType;
  area: number;
  techs: number;
} {
  const shopType = shopFor(type);
  if (sinking && !strong) {
    return {
      shopType,
      area: type === "核心购物中心" ? 34 : 30,
      techs: type === "核心购物中心" ? 3 : 2,
    };
  }
  if (type === "核心购物中心") return { shopType, area: 42, techs: 4 };
  if (type === "写字楼商圈") return { shopType, area: 34, techs: 3 };
  if (type === "大学城") return { shopType, area: 28, techs: 3 };
  return { shopType, area: 36, techs: 3 };
}

export function competitionScore(count: number, type: CircleType, sinking: boolean, spending = 70): number {
  let ideal =
    type === "县城核心街" || (sinking && type !== "核心购物中心")
      ? 2
      : type === "核心购物中心"
        ? 6
        : type === "大学城"
          ? 5
          : type === "写字楼商圈"
            ? 3
            : type === "社区商业"
              ? 3
              : 4;
  if (!sinking && spending >= 88 && (type === "商业步行街" || type === "核心购物中心")) ideal += 4;
  else if (!sinking && spending >= 80) ideal += 2;
  if (count <= 0) return type === "核心购物中心" ? 58 : 64;
  const diff = Math.abs(count - ideal);
  let score = 94 - diff * 6.5;
  if (count > ideal + 6) score -= (count - ideal - 6) * 2;
  return clamp(score, 34, 97);
}

export function spendingScore(ticket: number, recommended: number, spendingPower: number): number {
  if (!(recommended > 0) || !(ticket > 0)) return 50;
  const ratio = ticket / recommended;
  let fit = 96 - Math.abs(Math.log(ratio)) * 90;
  if (spendingPower >= 82 && ratio < 0.72) fit -= 10;
  if (spendingPower <= 48 && ratio > 1.4) fit -= 12;
  return clamp(fit, 28, 98);
}

export function rentValueScore(rent: number, rentMin: number, rentMax: number, suggestedMax: number): number {
  const mid = Math.max(1, (rentMin + rentMax) / 2);
  const relative = 90 - Math.abs(rent / mid - 0.95) * 62;
  let afford = 88;
  if (suggestedMax > 0) {
    const ratio = rent / suggestedMax;
    afford = ratio <= 1 ? 90 - (1 - Math.min(ratio, 1)) * 6 : 90 - (ratio - 1) * 48;
  }
  return clamp(relative * 0.4 + afford * 0.6, 8, 98);
}

function perTech(shop: ShopType): number {
  if (shop === "商场店") return 4.5;
  if (shop === "街铺") return 5;
  if (shop === "写字楼工作室") return 4;
  return 5.2;
}

function steadyUtil(shop: ShopType): number {
  if (shop === "商场店") return 0.62;
  if (shop === "街铺") return 0.7;
  if (shop === "写字楼工作室") return 0.58;
  return 0.72;
}

function propertyPerSqm(shop: ShopType): number {
  if (shop === "商场店") return 40;
  if (shop === "写字楼工作室") return 30;
  if (shop === "街铺") return 16;
  return 14;
}

export function computeEconomics(input: EvalInput): Economics {
  const days = MODEL.openDays;
  const dailyCapacity = perTech(input.shopType) * input.techs;
  const utilization = steadyUtil(input.shopType);
  const variableRate = MODEL.materialRate + MODEL.commissionRate;
  const contributionPerOrder = input.ticket * (1 - variableRate);
  const labor = input.techs * MODEL.baseSalary;
  const property = input.area * propertyPerSqm(input.shopType);
  const other = MODEL.otherAdmin + (input.shopType === "商场店" ? MODEL.mallMarketing : MODEL.streetMarketing);
  const fixedWithoutRent = labor + property + other;
  const fixed = fixedWithoutRent + input.rent;
  const safeContrib = Math.max(contributionPerOrder, 1);
  const monthlyBreakEvenOrders = fixed / safeContrib;
  const dailyBreakEven = monthlyBreakEvenOrders / days;
  const capacityLoad = dailyCapacity > 0 ? dailyBreakEven / dailyCapacity : 99;
  const expectedOrders = dailyCapacity * utilization * days;
  const expectedRevenue = expectedOrders * input.ticket;
  const expectedProfit = expectedRevenue - expectedRevenue * variableRate - fixed;
  const rentRatio = expectedRevenue > 0 ? input.rent / expectedRevenue : 99;
  const ratioCap = expectedRevenue * 0.22;
  const capacityCap = 0.55 * dailyCapacity * days * contributionPerOrder - fixedWithoutRent;
  const suggestedMaxRent = Math.max(0, Math.floor(Math.min(ratioCap, capacityCap)));
  const paybackMonths = expectedProfit > 200 ? (input.investment * 10000) / expectedProfit : null;
  return {
    fixed: Math.round(fixed),
    fixedBreakdown: {
      rent: Math.round(input.rent),
      labor: Math.round(labor),
      property: Math.round(property),
      other: Math.round(other),
    },
    contributionPerOrder: Math.round(contributionPerOrder * 10) / 10,
    variableRate,
    monthlyBreakEvenOrders: Math.round(monthlyBreakEvenOrders * 10) / 10,
    dailyBreakEven: Math.round(dailyBreakEven * 10) / 10,
    dailyCapacity: Math.round(dailyCapacity * 10) / 10,
    capacityLoad: Math.round(capacityLoad * 1000) / 1000,
    suggestedMaxRent,
    expectedOrders: Math.round(expectedOrders * 10) / 10,
    expectedRevenue: Math.round(expectedRevenue),
    expectedProfit: Math.round(expectedProfit),
    paybackMonths: paybackMonths === null ? null : Math.round(paybackMonths * 10) / 10,
    rentRatio: Math.round(rentRatio * 1000) / 1000,
    openDays: days,
    utilization,
  };
}

function adjust(base: Baseline, shop: ShopType): { female: number; beauty: number; carrier: number } {
  let female = base.female;
  let beauty = base.beauty;
  let carrier = base.carrier;
  const type = base.circleType;
  const matched =
    (shop === "商场店" && type === "核心购物中心") ||
    (shop === "街铺" && (type === "商业步行街" || type === "县城核心街" || type === "大学城")) ||
    (shop === "写字楼工作室" && type === "写字楼商圈") ||
    (shop === "社区底商" && type === "社区商业");
  carrier += matched ? 6 : -9;
  if (shop === "写字楼工作室" && type !== "写字楼商圈") female -= 7;
  if (shop === "商场店" && base.sinking) {
    carrier -= 5;
    female -= 3;
  }
  return { female: clamp(female), beauty: clamp(beauty), carrier: clamp(carrier) };
}

function buildWarnings(base: Baseline, input: EvalInput, eco: Economics): Warning[] {
  const list: Warning[] = [];
  const rentPct = Math.round(eco.rentRatio * 100);
  if (eco.rentRatio > 0.35) {
    list.push({
      level: "red",
      title: "租金占比过高",
      detail: `租金约占稳态营收的 ${rentPct}%，超过 35% 红线。同样的客单和人手，建议月租谈到 ${eco.suggestedMaxRent.toLocaleString("zh-CN")} 元以内。`,
    });
  } else if (eco.rentRatio > 0.25) {
    list.push({
      level: "amber",
      title: "租金占比偏高",
      detail: `租金约占稳态营收的 ${rentPct}%，高于 25% 预警线。砍不下来的话，这个铺会一直紧。`,
    });
  }
  const loadPct = Math.round(eco.capacityLoad * 100);
  if (eco.capacityLoad > 0.9) {
    list.push({
      level: "red",
      title: "产能盖不住保本单数",
      detail: `每天要做 ${eco.dailyBreakEven} 单才保本，约占工位产能的 ${loadPct}%。几乎要天天坐满，没有淡季余地。`,
    });
  } else if (eco.capacityLoad > 0.7) {
    list.push({
      level: "amber",
      title: "保本单数占产能偏高",
      detail: `日保本 ${eco.dailyBreakEven} 单，约占产能 ${loadPct}%。过了七成，周末客流一下滑就会亏。`,
    });
  }
  if (eco.expectedProfit <= 0) {
    list.push({
      level: "red",
      title: "稳态测算无法回本",
      detail: "按这个店型的上座率，扣掉租金、底薪、提成和耗材后赚不到钱，初始投入没有回收路径。",
    });
  } else if (eco.paybackMonths !== null && eco.paybackMonths > 36) {
    list.push({
      level: "red",
      title: "回本周期过长",
      detail: `静态回本约 ${eco.paybackMonths} 个月，超过 36 个月红线。`,
    });
  } else if (eco.paybackMonths !== null && eco.paybackMonths > 18) {
    list.push({
      level: "amber",
      title: "回本偏慢",
      detail: `静态回本约 ${eco.paybackMonths} 个月。超过一年半，要确认现金流扛得住。`,
    });
  }
  if (input.area < 18 && input.techs >= 2) {
    list.push({
      level: "amber",
      title: "面积偏小",
      detail: "不到 18㎡ 还要放两个工位，排风、洗手和顾客等候都会挤。",
    });
  } else if (input.area > 85 && input.techs <= 2) {
    list.push({
      level: "amber",
      title: "面积相对人手偏大",
      detail: "铺子偏大、技师偏少，空出来的面积会把租金吃掉。",
    });
  }
  if (input.shopType === "商场店" && base.sinking) {
    list.push({
      level: "amber",
      title: "县城商场店要单独核验",
      detail: "下沉市场的商场客流常常是超市和周末家庭客，年轻女性未必会留下来做美甲。",
    });
  }
  if (input.ticket < base.recommendedTicket * 0.65) {
    list.push({
      level: "amber",
      title: "客单价低于商圈带",
      detail: `这个点位更匹配约 ${base.recommendedTicket} 元的客单。压得太低，店会被做成低价店，租金却降不下来。`,
    });
  } else if (input.ticket > base.recommendedTicket * 1.55) {
    list.push({
      level: "amber",
      title: "客单价高于本地消费带",
      detail: "客单明显高于周边承受力时，获客会变慢，上座率要用踩点结果再打折。",
    });
  }
  if (input.shopType === "商场店" && input.techs < 2) {
    list.push({
      level: "amber",
      title: "商场班次人手不够",
      detail: "商场店通常要盖住午市和晚市，1 位技师很难守住营业时间。",
    });
  }
  const rank = { red: 0, amber: 1 };
  return list.sort((a, b) => rank[a.level] - rank[b.level]).slice(0, 4);
}

function buildAdvice(
  base: Baseline,
  input: EvalInput,
  grade: Grade,
  eco: Economics,
  warnings: Warning[],
): string {
  const reds = warnings.filter((item) => item.level === "red");
  const maxRent = eco.suggestedMaxRent.toLocaleString("zh-CN");
  const parts: string[] = [];
  if (reds.length > 0) {
    parts.push(`先不要交定金。${reds[0].title}。`);
    if (eco.suggestedMaxRent > 0) {
      parts.push(`若客单价维持 ${input.ticket} 元、${input.techs} 位技师，模型建议月租不要超过 ${maxRent} 元。`);
    }
  } else if (grade === "强烈推荐") {
    parts.push("位置和结构都说得过去，可以进入商务谈判。优先把免租期、递增和物业费写清楚，再用踩点清单核对竞品在座率。");
  } else if (grade === "可考虑") {
    parts.push("可以留在对比里，不适合当作唯一候选。把租金和客单价各做一版，看保本单数会不会压过产能的七成。");
  } else {
    parts.push("这个点位更适合放弃，或者把条件改到位再谈。租金降不下来、客群也不比模型更集中的话，很容易陷进低价拉扯。");
  }
  if (base.sinking) {
    parts.push("县城口径下，工作日午、工作日晚和周末下午都要各看一次，不要只看周末综合体。");
  }
  if (base.quality === "estimated") {
    parts.push("这一版是按城市能级做的结构估算，用来比较方向，不能代替实地踩点。");
  } else if (base.quality === "public") {
    parts.push("商圈名来自公开名单。评分、竞品和租金是模型估算，不是实测。");
  } else if (base.quality === "amap") {
    parts.push("竞品和载体参考了高德 POI，租金仍是城市能级模型，签约前以实报价为准。");
  }
  return parts.join("");
}

export function evaluate(base: Baseline, input: EvalInput): EvalResult {
  const economics = computeEconomics(input);
  const tuned = adjust(base, input.shopType);
  const raw = {
    female: tuned.female,
    beauty: tuned.beauty,
    competition: competitionScore(base.competitors, base.circleType, base.sinking, base.spending),
    carrier: tuned.carrier,
    spending: spendingScore(input.ticket, base.recommendedTicket, base.spending),
    rentValue: rentValueScore(input.rent, base.rentMin, base.rentMax, economics.suggestedMaxRent),
  };
  const dimensions: DimensionScore[] = DIMENSIONS.map((item) => ({
    key: item.key,
    label: item.label,
    weight: item.weight,
    score: Math.round(raw[item.key]),
  }));
  const score = Math.round(dimensions.reduce((sum, item) => sum + item.score * item.weight, 0));
  const grade = gradeOf(score);
  const warnings = buildWarnings(base, input, economics);
  return {
    dimensions,
    score,
    grade,
    economics,
    warnings,
    advice: buildAdvice(base, input, grade, economics, warnings),
    assumptions: ASSUMPTIONS,
  };
}

function readNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseEvalInput(raw: unknown): { ok: true; value: EvalInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "请求格式不正确" };
  const body = raw as Record<string, unknown>;
  if (!isShopType(body.shopType)) return { ok: false, error: "请选择铺位类型" };
  const area = readNumber(body.area);
  const rent = readNumber(body.rent);
  const ticket = readNumber(body.ticket);
  const techs = readNumber(body.techs);
  const investment = readNumber(body.investment);
  if (area === null || area < 8 || area > 200) return { ok: false, error: "面积请填 8–200 ㎡" };
  if (rent === null || rent < 500 || rent > 300000) return { ok: false, error: "月租金请填 500–300000 元" };
  if (ticket === null || ticket < 40 || ticket > 1500) return { ok: false, error: "客单价请填 40–1500 元" };
  if (techs === null || techs < 1 || techs > 20 || !Number.isInteger(techs)) {
    return { ok: false, error: "美甲师人数请填 1–20 的整数" };
  }
  if (investment === null || investment < 1 || investment > 300) return { ok: false, error: "初始投入请填 1–300 万元" };
  const address =
    typeof body.address === "string" ? body.address.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80) : undefined;
  return {
    ok: true,
    value: { shopType: body.shopType, area, rent, ticket, techs, investment, address },
  };
}
