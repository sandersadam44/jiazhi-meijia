import type { Grade, SampleQuality } from "./types";

export function qualityLabel(quality: SampleQuality): string {
  if (quality === "curated") return "精选样本 · 估算";
  if (quality === "public") return "公开商圈 · 估算";
  if (quality === "amap") return "高德校正 · 估算";
  if (quality === "mixed") return "混合 · 估算";
  return "结构估算";
}

export function gradeClass(grade: Grade): string {
  if (grade === "强烈推荐") return "grade-strong";
  if (grade === "可考虑") return "grade-mid";
  return "grade-weak";
}

export function yuan(value: number): string {
  const sign = value < 0 ? "-" : "";
  return sign + Math.abs(Math.round(value)).toLocaleString("zh-CN");
}

export function wanYuan(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 1000) return `${sign}${Math.round(abs).toLocaleString("zh-CN")} 元`;
  const amount = abs / 10000;
  const digits = amount >= 10 ? amount.toFixed(1) : amount.toFixed(2);
  return `${sign}${digits} 万`;
}

export function rentBandLabel(min: number, max: number): string {
  return `${wanYuan(min)} – ${wanYuan(max)}`;
}

export function paybackLabel(months: number | null): string {
  if (months === null) return "无法回本";
  if (months > 120) return "超过 10 年";
  if (months >= 10) return `${months.toFixed(0)} 个月`;
  return `${months.toFixed(1)} 个月`;
}

export function percent(ratio: number): string {
  if (!Number.isFinite(ratio)) return "—";
  const rounded = Math.round(ratio * 1000) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text}%`;
}

export function signedWan(value: number): string {
  if (value < 0) return wanYuan(value);
  return `+${wanYuan(value)}`;
}
