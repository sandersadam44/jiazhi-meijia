import type { EvalInput } from "./types";

export const VOLUME_BANDS = [
  { id: "lt100", label: "<100" },
  { id: "b100", label: "100–300" },
  { id: "b300", label: "300–1000" },
  { id: "b1000", label: "1000+" },
] as const;

export interface FieldJudgement {
  ready: boolean;
  lines: string[];
}

function pricesOf(input: EvalInput): number[] {
  return [input.price1, input.price2, input.price3].filter((value): value is number => typeof value === "number" && value > 0);
}

export function judgeField(input: EvalInput): FieldJudgement {
  const prices = pricesOf(input);
  const volume = input.volumeBand ?? "";
  const nearby = input.nearbyStudios;
  const hasNearby = typeof nearby === "number" && Number.isFinite(nearby);
  if (prices.length === 0 && !volume && !hasNearby) {
    return { ready: false, lines: ["待录入实况，暂不打竞品结论。"] };
  }
  const lines: string[] = [];
  if (!volume) {
    lines.push("头部店月售/半年售还没填，不能判断需求有没有被验证。");
  } else if (volume === "b300" || volume === "b1000") {
    lines.push("头部店月售或半年售落在 300 单以上，需求已被你看到的实况验证。");
  } else if (volume === "b100") {
    lines.push("头部店销量在 100–300，有人做，但还不算被充分验证。");
  } else {
    lines.push("头部店销量不到 100，需求还没有被这组实况验证。");
  }
  if (prices.length === 0) {
    lines.push("还没有主推团购价，不能判断价带能不能打。");
  } else {
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    if (low <= 49.9) {
      lines.push(`已填主推价里有 ${low} 元，触及 39.9/49.9 低价带，存在恶性内卷。`);
    } else {
      lines.push("已填主推价都高于 49.9 元，这组实况里还没看到 39.9/49.9 恶性低价。");
    }
    if (!(input.ticket > 0)) {
      lines.push("本店客单价还没填，先不判断价带能不能打。");
    } else if (input.ticket >= low * 0.85 && input.ticket <= high * 1.15) {
      lines.push(`本店客单 ${input.ticket} 元落在头部主推 ${low}–${high} 元附近，价带打得动。`);
    } else if (input.ticket > high * 1.15) {
      lines.push(`本店客单 ${input.ticket} 元高于头部主推 ${high} 元，团购价带偏高。`);
    } else {
      lines.push(`本店客单 ${input.ticket} 元低于头部主推 ${low} 元，先确认扣点后还剩不剩利润。`);
    }
  }
  if (!hasNearby) {
    lines.push("同楼或 500 米内的同类工作室数量还没填。");
  } else if (nearby === 0) {
    lines.push("你填的范围内还没有同类工作室。这只是你看到的数量，不是平台普查。");
  } else {
    lines.push(`你填了 ${nearby} 家同类工作室。店多只说明这里有人做，不代表核销好。`);
  }
  return { ready: true, lines };
}
