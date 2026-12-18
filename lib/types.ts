export const SHOP_TYPES = ["商场店", "街铺", "写字楼工作室", "社区底商"] as const;
export type ShopType = (typeof SHOP_TYPES)[number];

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

export interface Economics {
  fixed: number;
  fixedBreakdown: { rent: number; labor: number; property: number; other: number };
  contributionPerOrder: number;
  variableRate: number;
  monthlyBreakEvenOrders: number;
  dailyBreakEven: number;
  dailyCapacity: number;
  capacityLoad: number;
  suggestedMaxRent: number;
  expectedOrders: number;
  expectedRevenue: number;
  expectedProfit: number;
  paybackMonths: number | null;
  rentRatio: number;
  openDays: number;
  utilization: number;
}

export interface EvalInput {
  shopType: ShopType;
  area: number;
  rent: number;
  ticket: number;
  techs: number;
  investment: number;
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
}

export interface PersistedState {
  spots: SavedSpot[];
  checks: Record<string, Record<string, boolean>>;
  notes: Record<string, Record<string, string>>;
  place?: PlaceRef;
  activeId?: string;
}
