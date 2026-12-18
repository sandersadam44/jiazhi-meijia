import type { CircleType, Grain, Provenance, SampleQuality } from "./types";

export function grainOf(type: CircleType, name: string): Grain {
  if (/大学城|高校|高教园|大学|学院/.test(name) && !/路|街|道/.test(name)) return "大学城";
  if (/写字楼|软件园|商务区|CBD|金融城/.test(name)) return "写字楼片区";
  if (/社区|小区/.test(name)) return "社区生活圈";
  if (type === "核心购物中心") return "核心综合体";
  if (type === "写字楼商圈") return "写字楼片区";
  if (type === "社区商业") return "社区生活圈";
  if (type === "大学城") return "大学城";
  return "主商业街";
}

export function provenanceOf(quality: SampleQuality): Provenance {
  if (quality === "amap") return "高德实测聚类";
  if (quality === "public") return "公开名录";
  if (quality === "curated") return "精选样本";
  return "结构估算";
}

/** 结构估算没有核实过的商场名，不拿片区模板冒充锚点。 */
export function anchorOf(name: string, quality: SampleQuality): string | undefined {
  if (quality === "estimated") return undefined;
  const text = name.trim();
  return text || undefined;
}

export const MEITUAN_CHECK =
  "美团口径只用来核对片区：看团购核销热度，以及低价引流套餐占套餐数的比例。本页没有美团实时销量，也不要用这里的估算代替核销。";
