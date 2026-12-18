export const SHOP_TYPES = ["写字楼工作室", "公寓工作室", "社区底商", "街铺", "商场店"] as const;
export type ShopType = (typeof SHOP_TYPES)[number];

export const GRAINS = ["核心综合体", "主商业街", "社区生活圈", "写字楼片区", "大学城"] as const;
export type Grain = (typeof GRAINS)[number];

export const PROVENANCE = ["高德实测聚类", "公开名录", "精选样本", "结构估算"] as const;
export type Provenance = (typeof PROVENANCE)[number];

export const CIRCLE_TYPES = [
  "核心购物中心",
  "商业步行街",
  "大学城",
  "写字楼商圈",
  "社区商业",
  "县城核心街",
] as const;
export type CircleType = (typeof CIRCLE_TYPES)[number];

export type Grade = "强烈推荐" | "可考虑" | "谨慎";
export type AdminLevel = "district" | "county" | "county-city" | "town";
export type DataSource = "sample" | "amap";
export type SampleQuality = "curated" | "estimated" | "amap" | "mixed" | "public";

export interface District {
  name: string;
  level: AdminLevel;
  sinking: boolean;
  strong: boolean;
}

export interface City {
  name: string;
  tier: 1 | 2 | 3 | 4;
  districts: District[];
}

export interface Province {
  name: string;
  cities: City[];
}

export interface PlaceRef {
  province: string;
  city: string;
  district: string;
}

export interface Hint {
  tone: "county" | "strong-county";
  title: string;
  body: string;
}

export interface DimensionScore {
  key: "female" | "beauty" | "competition" | "carrier" | "spending" | "rentValue";
  label: string;
  weight: number;
  score: number;
}

export interface Warning {
  level: "red" | "amber";
  title: string;
  detail: string;
}

export interface CostLine {
  key: string;
  label: string;
  /** 占预估月营业额的比例。房租和水电是固定金额，这里仍给出占营业额的结果，方便对照。 */
  rate: number;
  amount: number;
}

export interface Economics {
  commissionRate: number;
  platformRate: number;
  brandRate: number;
  materialRate: number;
  managerRate: number;
  utilities: number;
  variableRate: number;
  contributionRate: number;
  contributionPerOrder: number;
  /** 不含水电：月租金 ÷ 贡献率 */
  breakEvenRevenueExUtility: number;
  /** 含预估水电物业：(月租金 + 月水电) ÷ 贡献率 */
  breakEvenRevenue: number;
  dailyBreakEvenExUtility: number;
  /** 含预估水电的日保本单数，按自然月 30 天摊 */
  dailyBreakEven: number;
  monthlyBreakEvenOrders: number;
  calendarDays: number;
  openDays: number;
  dailyCapacity: number;
  utilization: number;
  /** 顾问假设的每人每天单量，常见 4–6，不是客流预测。 */
  ordersPerTech: number;
  capacityLoad: number;
  suggestedMaxRent: number;
  expectedOrders: number;
  expectedRevenue: number;
  rentRatio: number;
  /** 扣除变动项和房租、不扣水电 */
  grossProfitExUtility: number;
  grossMarginExUtility: number;
  /** 再扣水电物业之后的月净利润 */
  expectedProfit: number;
  profitMargin: number;
  /** 最保守基准：变动扣点 75%、房租占营业额 10% 时，不含水电毛利率 */
  benchmarkMarginExUtility: number;
  paybackMonthsExUtility: number | null;
  paybackMonths: number | null;
  /** 单量按假设下降 30% 后的月营收和扣水电净利润。 */
  slowRevenue: number;
  slowProfit: number;
  slowLoss: boolean;
  lines: CostLine[];
}

export interface EvalInput {
  shopType: ShopType;
  area: number;
  rent: number;
  ticket: number;
  techs: number;
  investment: number;
  /** 占营业额。缺省时按最保守口径补齐。 */
  commissionRate?: number;
  platformRate?: number;
  brandRate?: number;
  materialRate?: number;
  managerRate?: number;
  /** 月水电物业，元 */
  utilities?: number;
  /** 每人每天假设单量，4–6 */
  ordersPerTech?: number;
  /** 顾问在美团/抖音看到的主推团购价，未填则不判断 */
  price1?: number;
  price2?: number;
  price3?: number;
  /** lt100 | b100 | b300 | b1000 */
  volumeBand?: string;
  /** 同楼或 500 米内同类工作室数量 */
  nearbyStudios?: number;
  address?: string;
}

export interface EvalResult {
  dimensions: DimensionScore[];
  score: number;
  grade: Grade;
  economics: Economics;
  warnings: Warning[];
  advice: string;
  assumptions: string[];
}

export interface Baseline {
  id: string;
  source: DataSource;
  quality: SampleQuality;
  province: string;
  city: string;
  district: string;
  circleId?: string;
  name: string;
  circleType: CircleType;
  sinking: boolean;
  strong: boolean;
  tier: 1 | 2 | 3 | 4;
  female: number;
  beauty: number;
  competitors: number;
  carrier: number;
  spending: number;
  rentMin: number;
  rentMax: number;
  recommendedTicket: number;
  energy: string;
  advice: string;
  highlights: string[];
  addressHint: string;
  amapNailCount?: number;
  note?: string;
}

export interface CircleCard {
  id: string;
  province: string;
  city: string;
  district: string;
  name: string;
  type: CircleType;
  shopType: ShopType;
  energy: string;
  advice: string;
  highlights: string[];
  addressHint: string;
  quality: SampleQuality;
  female: number;
  beauty: number;
  competitors: number;
  carrier: number;
  spending: number;
  rentMin: number;
  rentMax: number;
  ticket: number;
  area: number;
  techs: number;
  investment: number;
  score: number;
  grade: Grade;
  dimensions: DimensionScore[];
  grain: Grain;
  /** 只使用已收录名称或高德返回的点名；结构估算不填。 */
  anchor?: string;
  provenance: Provenance;
  profit: number;
  paybackMonths: number | null;
  dailyBreakEven: number;
  tight: boolean;
  baseline: Baseline;
  prefill: EvalInput;
}

export interface SearchHit {
  kind: "province" | "city" | "district" | "circle" | "custom";
  label: string;
  detail: string;
  province: string;
  city: string;
  district: string;
  circleId?: string;
  sinking: boolean;
  strong: boolean;
  custom: boolean;
}

export interface QuickPick {
  label: string;
  province: string;
  city: string;
  district: string;
  circleId?: string;
}

export interface CircleListPayload {
  source: DataSource;
  fallback?: string;
  quality: SampleQuality;
  sinking: boolean;
  strong: boolean;
  hint: Hint | null;
  place: PlaceRef & { tier: 1 | 2 | 3 | 4; tierLabel: string };
  circles: CircleCard[];
  note?: string;
}

export interface EvaluatePayload {
  source: DataSource;
  fallback?: string;
  baseline: Baseline;
  result: EvalResult;
}

export interface MetaPayload {
  mode: "sample" | "amap";
  amapConfigured: boolean;
  label: string;
}

export interface BootPayload {
  meta: MetaPayload;
  geo: Province[];
  quick: QuickPick[];
  list: CircleListPayload;
}

export interface SavedSpot {
  id: string;
  savedAt: number;
  label: string;
  place: PlaceRef;
  sinking: boolean;
  inputs: EvalInput;
  baseline: Baseline;
  result: EvalResult;
  deal?: import("./quote").DealDraft;
}

export interface PersistedState {
  spots: SavedSpot[];
  checks: Record<string, Record<string, boolean>>;
  notes: Record<string, Record<string, string>>;
  place?: PlaceRef;
  activeId?: string;
}
