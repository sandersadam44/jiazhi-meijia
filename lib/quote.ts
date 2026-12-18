export type Verdict = "可推进" | "需补实况" | "风险偏高";
export type Audience = "internal" | "customer";

export interface DealDraft {
  floor: string;
  area: string;
  rent: string;
  utilities: string;
  streetRent: string;
  investment: string;
  ticket: string;
  openDays: string;
  techs: string;
  ordersPerTech: string;
  price1: string;
  price2: string;
  price3: string;
  rating1: string;
  rating2: string;
  rating3: string;
  volumeBand: string;
  nearby: string;
  brandRate: number;
  materialRate: number;
  managerRate: number;
  /** month：直接是月租。sqm-day：元/㎡/天，必须再有面积才换算。 */
  rentUnit: "month" | "sqm-day";
  /** 目标回本月数，空着就不算回本极限租金。 */
  paybackTarget: "" | "12" | "18" | "24";
}

export const emptyDraft = (): DealDraft => ({
  floor: "",
  area: "",
  rent: "",
  utilities: "",
  streetRent: "",
  investment: "",
  ticket: "",
  openDays: "",
  techs: "",
  ordersPerTech: "",
  price1: "",
  price2: "",
  price3: "",
  rating1: "",
  rating2: "",
  rating3: "",
  volumeBand: "",
  nearby: "",
  brandRate: 0.1,
  materialRate: 0.03,
  managerRate: 0.05,
  rentUnit: "month",
  paybackTarget: "",
});

export interface QuoteLine {
  key: string;
  label: string;
  rate: number;
  amount: number | null;
  source: "财务公式";
  internalOnly: boolean;
}

export interface Quote {
  rent: number | null;
  utilities: number | null;
  streetRent: number | null;
  contributionRate: number;
  variableRate: number;
  breakEvenRevenue: number | null;
  breakEvenWithUtilities: number | null;
  streetBreakEven: number | null;
  dailyBreakEven: number | null;
  revenue: number | null;
  rentRatio: number | null;
  healthyRent: number | null;
  profit: number | null;
  grossExUtility: number | null;
  grossMarginExUtility: number | null;
  slowProfit: number | null;
  slowLoss: boolean | null;
  paybackMonths: number | null;
  ticket: number | null;
  openDays: number | null;
  /** 盈亏平衡极限月租 = 参考月营收 × 贡献率 − 月水电 */
  ceilingRent: number | null;
  /** 目标回本极限月租。缺参数时为 null。 */
  paybackCeiling: number | null;
  ceilingNegative: boolean;
  rentBasis: string;
  lines: QuoteLine[];
  verdict: Verdict;
  verdictNote: string;
}

const COMMISSION = 0.5;
const PLATFORM = 0.07;

function num(raw: string, min: number, max: number): number | null {
  const text = raw.trim();
  if (!text) return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

function money(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}

export function uncalculated(missing: string): string {
  return `未计算（缺${missing}）`;
}

export function quoteDraft(draft: DealDraft): Quote {
  const area = num(draft.area, 1, 500);
  const unitRent = num(draft.rent, draft.rentUnit === "sqm-day" ? 0.1 : 800, draft.rentUnit === "sqm-day" ? 80 : 80000);
  let rent: number | null = null;
  let rentBasis = uncalculated("月租");
  if (draft.rentUnit === "sqm-day") {
    if (unitRent === null) rentBasis = uncalculated("元/㎡/天单价");
    else if (area === null) rentBasis = uncalculated("面积");
    else {
      rent = (unitRent * area * 365) / 12;
      rentBasis = `${unitRent} 元/㎡/天 × ${area} ㎡ × 365 / 12 = ${Math.round(rent)} 元/月`;
    }
  } else if (unitRent !== null) {
    rent = unitRent;
    rentBasis = `月租按录入 ${Math.round(unitRent)} 元/月`;
  }
  const utilities = num(draft.utilities, 0, 30000);
  const streetRent = num(draft.streetRent, 800, 200000);
  const ticket = num(draft.ticket, 40, 1500);
  const investment = num(draft.investment, 1, 300);
  const openDays = num(draft.openDays, 1, 31);
  const techs = num(draft.techs, 1, 20);
  const ordersPerTech = num(draft.ordersPerTech, 1, 12);
  const brand = Math.min(0.1, Math.max(0.05, draft.brandRate));
  const material = Math.min(0.03, Math.max(0.025, draft.materialRate));
  const manager = Math.min(0.1, Math.max(0, draft.managerRate));
  const variableRate = COMMISSION + PLATFORM + brand + material + manager;
  const contributionRate = Math.max(0.05, 1 - variableRate);
  const breakEvenRevenue = rent === null ? null : rent / contributionRate;
  const breakEvenWithUtilities = rent === null || utilities === null ? null : (rent + utilities) / contributionRate;
  const streetBreakEven = streetRent === null ? null : streetRent / contributionRate;
  const dailyBreakEven =
    breakEvenWithUtilities !== null && ticket !== null ? breakEvenWithUtilities / 30 / ticket : null;
  const revenueKnown =
    ticket !== null && openDays !== null && techs !== null && ordersPerTech !== null;
  const revenue = revenueKnown ? techs * ordersPerTech * openDays * ticket : null;
  const rentRatio = revenue !== null && rent !== null && revenue > 0 ? rent / revenue : null;
  const healthyRent = revenue === null ? null : revenue * 0.1;
  const grossExUtility = revenue !== null && rent !== null ? revenue * contributionRate - rent : null;
  const profit = grossExUtility === null || utilities === null ? null : grossExUtility - utilities;
  const grossMarginExUtility = revenue !== null && grossExUtility !== null && revenue > 0 ? grossExUtility / revenue : null;
  const slowProfit = revenue !== null && rent !== null && utilities !== null ? revenue * 0.7 * contributionRate - rent - utilities : null;
  const slowLoss = slowProfit === null ? null : slowProfit <= 0;
  const paybackMonths =
    investment !== null && profit !== null && profit > 200 ? (investment * 10000) / profit : null;
  const ceilingRent = revenue !== null && utilities !== null ? revenue * contributionRate - utilities : null;
  const targetMonths = draft.paybackTarget === "" ? null : Number(draft.paybackTarget);
  const paybackCeiling =
    ceilingRent !== null && investment !== null && targetMonths !== null
      ? ceilingRent - (investment * 10000) / targetMonths
      : null;
  const ceilingNegative = (ceilingRent !== null && ceilingRent < 0) || (paybackCeiling !== null && paybackCeiling < 0);

  const amount = (rate: number) => (revenue === null ? null : Math.round(revenue * rate));
  const lines: QuoteLine[] = [
    { key: "commission", label: "美甲师提成", rate: COMMISSION, amount: amount(COMMISSION), source: "财务公式", internalOnly: false },
    { key: "platform", label: "抖音/美团平台综合抽点", rate: PLATFORM, amount: amount(PLATFORM), source: "财务公式", internalOnly: false },
    { key: "brand", label: "品牌方抽点", rate: brand, amount: amount(brand), source: "财务公式", internalOnly: true },
    { key: "material", label: "耗材损耗", rate: material, amount: amount(material), source: "财务公式", internalOnly: false },
    { key: "manager", label: "店长分润及其他", rate: manager, amount: amount(manager), source: "财务公式", internalOnly: true },
    { key: "variable", label: "经营成本率", rate: variableRate, amount: amount(variableRate), source: "财务公式", internalOnly: false },
    { key: "keep", label: "扣点后留存（未扣房租、水电）", rate: contributionRate, amount: amount(contributionRate), source: "财务公式", internalOnly: false },
  ];

  let verdict: Verdict = "需补实况";
  let verdictNote = "先填写月租。保本月营收按最保守贡献率 25% 计算，客单价、营业天数和初始投入不预填。";
  if (rent !== null && revenue === null) {
    verdict = "需补实况";
    verdictNote = "月租已能算出保本月营收。房租占比和淡季是否仍盈利，要等客单价、人数、每人每天单量和营业天数都填了才计算。";
  } else if (rent !== null && revenue !== null && profit !== null && slowLoss !== null && rentRatio !== null) {
    if (profit <= 0 || slowLoss || rentRatio > 0.1) {
      verdict = "风险偏高";
      verdictNote =
        rentRatio > 0.15
          ? "房租已超过营收的 15%，最保守 25% 贡献率几乎被房租吃掉。"
          : rentRatio > 0.1
            ? "房租高于营收的 10% 健康线。"
            : slowLoss
              ? "淡季营收打七折后，扣掉房租和已填水电后不盈利。"
              : "按已填数字，扣点、房租和水电之后不盈利。";
    } else {
      verdict = "可推进";
      verdictNote = "按已填数字，房租不超过营收的 10%，淡季打七折后仍有利润。这不是回本承诺。";
    }
  }

  return {
    rent,
    utilities,
    streetRent,
    contributionRate,
    variableRate,
    breakEvenRevenue: money(breakEvenRevenue),
    breakEvenWithUtilities: money(breakEvenWithUtilities),
    streetBreakEven: money(streetBreakEven),
    dailyBreakEven: dailyBreakEven === null ? null : Math.round(dailyBreakEven * 10) / 10,
    revenue: money(revenue),
    rentRatio: rentRatio === null ? null : Math.round(rentRatio * 1000) / 1000,
    healthyRent: money(healthyRent),
    profit: money(profit),
    grossExUtility: money(grossExUtility),
    grossMarginExUtility: grossMarginExUtility === null ? null : Math.round(grossMarginExUtility * 1000) / 1000,
    slowProfit: money(slowProfit),
    slowLoss,
    paybackMonths: paybackMonths === null ? null : Math.round(paybackMonths * 10) / 10,
    ticket,
    openDays,
    ceilingRent: money(ceilingRent),
    paybackCeiling: money(paybackCeiling),
    ceilingNegative,
    rentBasis,
    lines,
    verdict,
    verdictNote,
  };
}

export function assumptionLines(draft: DealDraft, quote: Quote): string[] {
  const lines = [
    `租金口径：${quote.rentBasis}`,
    `贡献率 ${Math.round(quote.contributionRate * 1000) / 10}% = 1 −（提成 50% + 平台 7% + 品牌 ${Math.round(draft.brandRate * 1000) / 10}% + 耗材 ${Math.round(draft.materialRate * 1000) / 10}% + 店长及杂项 ${Math.round(draft.managerRate * 1000) / 10}%）`,
  ];
  if (quote.utilities === null) lines.push(uncalculated("月水电物业") + "，极限月租先不减水电");
  else lines.push(`月水电物业按录入 ${quote.utilities} 元，从极限月租里扣除`);
  if (quote.revenue === null) lines.push(uncalculated("客单价、人数、每人每天单量或营业天数") + "，所以没有参考月营收");
  else lines.push(`参考月营收 ${quote.revenue} 元 = ${draft.techs} 人 × ${draft.ordersPerTech} 单/天 × ${draft.openDays} 天 × ${draft.ticket} 元`);
  if (draft.paybackTarget === "") lines.push(uncalculated("目标回本月数"));
  else if (investmentMissing(draft)) lines.push(uncalculated("初始投入"));
  return lines;
}

function investmentMissing(draft: DealDraft): boolean {
  return draft.investment.trim() === "";
}

export function marginalDailyOrders(left: Quote, right: Quote): string {
  if (left.rent === null || right.rent === null) return uncalculated("月租");
  if (left.ticket === null || left.openDays === null) return uncalculated("客单价或营业天数");
  const diff = Math.abs(left.rent - right.rent);
  const perDay = diff / left.contributionRate / left.openDays / left.ticket;
  const dearer = left.rent >= right.rent ? "前一个点" : "后一个点";
  return `${dearer}月租高 ${Math.round(diff)} 元，按前一个点的贡献率、营业天数和客单价，约每天多卖 ${Math.round(perDay * 10) / 10} 单`;
}
