import { isCircleType } from "./model";
import type { CircleCard, Grain } from "./types";
import { GRAINS } from "./types";

export function orderCircles(circles: CircleCard[], sort: string, type: string, grain = "全部"): CircleCard[] {
  let filtered = type && type !== "全部" && isCircleType(type) ? circles.filter((item) => item.type === type) : [...circles];
  if (grain && grain !== "全部" && (GRAINS as readonly string[]).includes(grain)) {
    filtered = filtered.filter((item) => item.grain === (grain as Grain));
  }
  if (sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  else filtered.sort((a, b) => a.grain.localeCompare(b.grain, "zh-CN") || a.name.localeCompare(b.name, "zh-CN"));
  return filtered;
}
