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
  /** 预估月营收用营业日，避免把歇业日算进单量。 */
  openDays: 26,
  /** 日保本单数按自然月摊。 */
  calendarDays: 30,
  benchmarkVariableRate: 0.75,
  benchmarkContributionRate: 0.25,
  benchmarkRentRate: 0.1,
  benchmarkMarginExUtility: 0.15,
};

export const COST_DEFAULTS = {
  commissionRate: 0.5,
  platformRate: 0.07,
  brandRate: 0.1,
  materialRate: 0.03,
  managerRate: 0.05,
  utilities: 450,
};

export const ASSUMPTIONS = [
  "本品类按中低端美甲：默认写字楼或公寓工作室，很少做临街底商。月租常见 1000–3000 元，没有临街门头不算红线。",
  "变动成本全部按营业额计：美甲师提成 50%，平台综合抽点 7%，品牌方抽点默认 10%（可在 5%–10%），耗材默认 3%（可在 2.5%–3%），店长分润及杂项默认 5%（可在 0%–10%）。",
  "最保守变动扣点 50%+7%+10%+3%+5%=75%。扣完变动项、尚未扣房租和水电时，贡献率为 25%。",
  "房租占预估月营收 10% 时，不含水电毛利率 = 25%−10% = 15%。这是最保守基准，用来避免把利润估高。",
  "水电物业是固定月费，不打进 15% 里。保本营业额（含预估水电）=（月租金 + 月水电）÷ 贡献率；日保本单数 = 该营业额 ÷ 30 ÷ 客单价。",
  "预估月营收 = 人数 × 每人每天单量（默认 5，可在 4–6 调整）× 26 个营业日 × 客单价。这是工位假设，不是客流预测，也不是美团核销。",
  "健康房租是预估月营收的 10% 以内。超过 10% 提示偏高，超过 13% 进入红线，超过 15% 时最保守贡献率几乎被房租吃光。",
  "回本是静态回本：初始投入 ÷ 月净利润。扣水电后月净利润不足 200 元视为无法回本。",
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
  if (type === "写字楼商圈" || type === "核心购物中心") return "写字楼工作室";
  return "公寓工作室";
}

export function studioRentBand(tier: 1 | 2 | 3 | 4, sinking: boolean, strong: boolean): [number, number] {
  if (sinking && !strong) return [1000, 2200];
  if (strong) return [1200, 2600];
  if (tier === 1) return [1800, 3000];
  if (tier === 2) return [1600, 2800];
  if (tier === 3) return [1200, 2500];
  return [1000, 2200];
}

export function studioTicket(tier: 1 | 2 | 3 | 4, sinking: boolean): number {
  if (sinking) return 88;
  if (tier === 1) return 108;
  if (tier === 2) return 98;
  return 88;
}

export function defaultUtilities(shop: ShopType): number {
  if (shop === "商场店") return 1500;
  if (shop === "街铺" || shop === "社区底商") return 700;
  return COST_DEFAULTS.utilities;
}

export function defaultCosts(shop: ShopType) {
  return { ...COST_DEFAULTS, utilities: defaultUtilities(shop) };
}

export function defaultInvestment(tier: number, sinking: boolean, strong: boolean, shop: ShopType): number {
  if (shop === "写字楼工作室" || shop === "公寓工作室") {
    if (tier === 1) return 6;
    if (sinking && !strong) return 3.5;
    if (tier === 2 || strong) return 5;
    return 4;
  }
  if (shop === "商场店") return tier <= 2 ? 12 : 8;
  return sinking ? 5 : 7;
}

export function defaultScale(type: CircleType, sinking: boolean, _strong: boolean): {
  shopType: ShopType;
  area: number;
  techs: number;
} {
  const shopType = shopFor(type);
  if (shopType === "写字楼工作室") return { shopType, area: sinking ? 26 : 28, techs: 2 };
  return { shopType, area: sinking ? 30 : 32, techs: 2 };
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
  if (shop === "公寓工作室") return 6.5;
  if (shop === "写字楼工作室") return 6;
  if (shop === "社区底商") return 6;
  if (shop === "街铺") return 5.5;
  return 4.5;
}

function steadyUtil(shop: ShopType): number {
  if (shop === "公寓工作室") return 0.72;
  if (shop === "写字楼工作室") return 0.68;
  if (shop === "社区底商") return 0.7;
  if (shop === "街铺") return 0.62;
  return 0.55;
}

export interface CostRates {
  commissionRate: number;
  platformRate: number;
  brandRate: number;
  materialRate: number;
  managerRate: number;
}

export function ratesOf(input: Partial<EvalInput>): CostRates & { utilities: number } {
  return {
    commissionRate: clampRate(input.commissionRate, COST_DEFAULTS.commissionRate, 0.4, 0.6),
    platformRate: clampRate(input.platformRate, COST_DEFAULTS.platformRate, 0.05, 0.12),
    brandRate: clampRate(input.brandRate, COST_DEFAULTS.brandRate, 0.05, 0.1),
    materialRate: clampRate(input.materialRate, COST_DEFAULTS.materialRate, 0.025, 0.03),
    managerRate: clampRate(input.managerRate, COST_DEFAULTS.managerRate, 0, 0.1),
    utilities: clampMoney(input.utilities, defaultUtilities(input.shopType ?? "写字楼工作室"), 0, 30000),
  };
}

function clampRate(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const ratio = value > 1 ? value / 100 : value;
  return Math.min(max, Math.max(min, ratio));
}

function clampMoney(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function payback(investmentWan: number, monthly: number): number | null {
  if (!(monthly > 200)) return null;
  return Math.round(((investmentWan * 10000) / monthly) * 10) / 10;
}

export function computeEconomics(input: EvalInput): Economics {
  const rates = ratesOf(input);
  const variableRate =
    rates.commissionRate + rates.platformRate + rates.brandRate + rates.materialRate + rates.managerRate;
  const contributionRate = Math.max(0.05, 1 - variableRate);
  const days = MODEL.openDays;
  const ordersPerTech = clampMoney(input.ordersPerTech, 5, 4, 6);
  const dailyCapacity = ordersPerTech * input.techs;
  const utilization = 1;
  const expectedOrders = dailyCapacity * days;
  const expectedRevenue = expectedOrders * input.ticket;
  const rent = input.rent;
  const utilities = rates.utilities;
  const variableAmount = expectedRevenue * variableRate;
  const grossProfitExUtility = expectedRevenue * contributionRate - rent;
  const expectedProfit = grossProfitExUtility - utilities;
  const slowRevenue = expectedRevenue * 0.7;
  const slowProfit = slowRevenue * contributionRate - rent - utilities;
  const rentRatio = expectedRevenue > 0 ? rent / expectedRevenue : 99;
  const grossMarginExUtility = expectedRevenue > 0 ? grossProfitExUtility / expectedRevenue : 0;
  const profitMargin = expectedRevenue > 0 ? expectedProfit / expectedRevenue : 0;
  const breakEvenRevenueExUtility = rent / contributionRate;
  const breakEvenRevenue = (rent + utilities) / contributionRate;
  const ticket = Math.max(input.ticket, 1);
  const dailyBreakEvenExUtility = breakEvenRevenueExUtility / MODEL.calendarDays / ticket;
  const dailyBreakEven = breakEvenRevenue / MODEL.calendarDays / ticket;
  const capacityLoad = dailyCapacity > 0 ? dailyBreakEven / dailyCapacity : 99;
  const suggestedMaxRent = Math.max(0, Math.floor(expectedRevenue * MODEL.benchmarkRentRate));
  const line = (key: string, label: string, rate: number, amount: number) => ({
    key,
    label,
    rate: Math.round(rate * 10000) / 10000,
    amount: Math.round(amount),
  });
  return {
    commissionRate: rates.commissionRate,
    platformRate: rates.platformRate,
    brandRate: rates.brandRate,
    materialRate: rates.materialRate,
    managerRate: rates.managerRate,
    utilities: Math.round(utilities),
    variableRate: Math.round(variableRate * 10000) / 10000,
    contributionRate: Math.round(contributionRate * 10000) / 10000,
    contributionPerOrder: Math.round(input.ticket * contributionRate * 10) / 10,
    breakEvenRevenueExUtility: Math.round(breakEvenRevenueExUtility),
    breakEvenRevenue: Math.round(breakEvenRevenue),
    dailyBreakEvenExUtility: Math.round(dailyBreakEvenExUtility * 10) / 10,
    dailyBreakEven: Math.round(dailyBreakEven * 10) / 10,
    monthlyBreakEvenOrders: Math.round((breakEvenRevenue / ticket) * 10) / 10,
    calendarDays: MODEL.calendarDays,
    openDays: days,
    dailyCapacity: Math.round(dailyCapacity * 10) / 10,
    ordersPerTech,
    utilization,
    capacityLoad: Math.round(capacityLoad * 1000) / 1000,
    suggestedMaxRent,
    expectedOrders: Math.round(expectedOrders * 10) / 10,
    expectedRevenue: Math.round(expectedRevenue),
    rentRatio: Math.round(rentRatio * 1000) / 1000,
    grossProfitExUtility: Math.round(grossProfitExUtility),
    grossMarginExUtility: Math.round(grossMarginExUtility * 1000) / 1000,
    expectedProfit: Math.round(expectedProfit),
    profitMargin: Math.round(profitMargin * 1000) / 1000,
    benchmarkMarginExUtility: MODEL.benchmarkMarginExUtility,
    paybackMonthsExUtility: payback(input.investment, grossProfitExUtility),
    paybackMonths: payback(input.investment, expectedProfit),
    slowRevenue: Math.round(slowRevenue),
    slowProfit: Math.round(slowProfit),
    slowLoss: slowProfit <= 0,
    lines: [
      line("commission", "美甲师提成", rates.commissionRate, expectedRevenue * rates.commissionRate),
      line("platform", "平台综合抽点", rates.platformRate, expectedRevenue * rates.platformRate),
      line("brand", "品牌方抽点", rates.brandRate, expectedRevenue * rates.brandRate),
      line("material", "耗材损耗", rates.materialRate, expectedRevenue * rates.materialRate),
      line("manager", "店长分润及杂项", rates.managerRate, expectedRevenue * rates.managerRate),
      line("variable", "变动成本合计", variableRate, variableAmount),
      line("contribution", "贡献毛利（扣房租、水电前）", contributionRate, expectedRevenue * contributionRate),
      line("rent", "房租", rentRatio, rent),
      line("gross", "不含水电毛利", grossMarginExUtility, grossProfitExUtility),
      line("utilities", "水电物业", expectedRevenue > 0 ? utilities / expectedRevenue : 0, utilities),
      line("profit", "扣水电后净利润", profitMargin, expectedProfit),
    ],
  };
}

function adjust(base: Baseline, shop: ShopType): { female: number; beauty: number; carrier: number } {
  let female = base.female;
  let beauty = base.beauty;
  let carrier = base.carrier;
  const type = base.circleType;
  const studio = shop === "写字楼工作室" || shop === "公寓工作室";
  const matched =
    studio ||
    (shop === "商场店" && type === "核心购物中心") ||
    (shop === "街铺" && (type === "商业步行街" || type === "县城核心街" || type === "大学城")) ||
    (shop === "社区底商" && type === "社区商业");
  carrier += matched ? (studio ? 4 : 6) : -6;
  if (shop === "商场店" && base.sinking) {
    carrier -= 4;
    female -= 3;
  }
  return { female: clamp(female), beauty: clamp(beauty), carrier: clamp(carrier) };
}

function buildWarnings(base: Baseline, input: EvalInput, eco: Economics): Warning[] {
  const list: Warning[] = [];
  const rentPct = Math.round(eco.rentRatio * 100);
  if (eco.rentRatio > 0.15) {
    list.push({
      level: "red",
      title: "房租超过 15%",
      detail: `房租约占预估月营收的 ${rentPct}%。最保守贡献率只有 25%，房租过了 15% 几乎没有利润空间。健康线是 ${eco.suggestedMaxRent.toLocaleString("zh-CN")} 元（营收的 10%）以内。`,
    });
  } else if (eco.rentRatio > 0.13) {
    list.push({
      level: "red",
      title: "房租进入红线",
      detail: `房租约占预估月营收的 ${rentPct}%，已过 13% 红线。建议谈到 ${eco.suggestedMaxRent.toLocaleString("zh-CN")} 元以内。`,
    });
  } else if (eco.rentRatio > 0.1) {
    list.push({
      level: "amber",
      title: "房租占比偏高",
      detail: `房租约占预估月营收的 ${rentPct}%，高于 10% 健康线。工作室常见月租是 1000–3000 元，仍要看它占不占营收的一成。`,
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
      detail: "按营业额扣点后，再去掉房租和水电物业，这个上座率下赚不到钱。没有临街门头不是原因，先看月租和客单。",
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
  if (input.shopType === "商场店") {
    list.push({
      level: "amber",
      title: "商场底商不是默认店型",
      detail: "中低端美甲很少租商场一楼。若仍做商场店，月租和扣点要按商场合同另填，不要用工作室的 1000–3000 元去套。",
    });
  }
  if (eco.slowLoss) {
    list.push({
      level: "red",
      title: "淡季单量降 30% 会亏损",
      detail: `按你填的每人每天 ${eco.ordersPerTech} 单估算，淡季只做七成时，扣水电后月净利润约 ${eco.slowProfit.toLocaleString("zh-CN")} 元。`,
    });
  }
  const rank = { red: 0, amber: 1 };
  return list.sort((a, b) => rank[a.level] - rank[b.level]).slice(0, 4);
}

function buildAdvice(
  _base: Baseline,
  input: EvalInput,
  _grade: Grade,
  eco: Economics,
  warnings: Warning[],
): string {
  const reds = warnings.filter((item) => item.level === "red");
  const maxRent = eco.suggestedMaxRent.toLocaleString("zh-CN");
  const parts: string[] = [];
  parts.push(
    `月营收按 ${input.techs} 人 × 每天 ${eco.ordersPerTech} 单 × ${eco.openDays} 个营业日估算，这是工位假设，不是客流预测。`,
  );
  if (eco.suggestedMaxRent > 0) {
    parts.push(`房租健康线是月营收的 10%，约 ${maxRent} 元。`);
  }
  if (reds.length > 0) parts.push(`先看红线：${reds[0].title}。`);
  if (eco.slowLoss) parts.push("淡季单量下降 30% 后，这笔账会亏。");
  else parts.push(`淡季打七折后，扣水电月净利润约 ${eco.slowProfit.toLocaleString("zh-CN")} 元。`);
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
  if (rent === null || rent < 800 || rent > 5000) return { ok: false, error: "月租金请填 800–5000 元，工作室常用 1000–3000" };
  if (ticket === null || ticket < 40 || ticket > 1500) return { ok: false, error: "客单价请填 40–1500 元" };
  if (techs === null || techs < 1 || techs > 20 || !Number.isInteger(techs)) {
    return { ok: false, error: "美甲师人数请填 1–20 的整数" };
  }
  if (investment === null || investment < 1 || investment > 300) return { ok: false, error: "初始投入请填 1–300 万元" };
  const address =
    typeof body.address === "string" ? body.address.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80) : undefined;
  const costs = ratesOf({
    shopType: body.shopType,
    commissionRate: readNumber(body.commissionRate) ?? undefined,
    platformRate: readNumber(body.platformRate) ?? undefined,
    brandRate: readNumber(body.brandRate) ?? undefined,
    materialRate: readNumber(body.materialRate) ?? undefined,
    managerRate: readNumber(body.managerRate) ?? undefined,
    utilities: readNumber(body.utilities) ?? undefined,
  });
  const ordersPerTech = clampMoney(readNumber(body.ordersPerTech) ?? undefined, 5, 4, 6);
  const price1 = optionalMoney(body.price1, 1, 1500);
  const price2 = optionalMoney(body.price2, 1, 1500);
  const price3 = optionalMoney(body.price3, 1, 1500);
  const nearbyStudios = optionalMoney(body.nearbyStudios, 0, 30);
  const volumeBand = typeof body.volumeBand === "string" ? body.volumeBand.slice(0, 12) : undefined;
  return {
    ok: true,
    value: {
      shopType: body.shopType,
      area,
      rent,
      ticket,
      techs,
      investment,
      address,
      ordersPerTech,
      price1,
      price2,
      price3,
      nearbyStudios,
      volumeBand,
      ...costs,
    },
  };
}

function optionalMoney(value: unknown, min: number, max: number): number | undefined {
  const parsed = readNumber(value);
  if (parsed === null) return undefined;
  return Math.min(max, Math.max(min, parsed));
}
