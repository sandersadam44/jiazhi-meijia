import { isCircleType } from "./model";
import type { CircleCard } from "./types";

export function orderCircles(circles: CircleCard[], sort: string, type: string): CircleCard[] {
  const filtered = type && type !== "全部" && isCircleType(type) ? circles.filter((item) => item.type === type) : [...circles];
  if (sort === "competitors") filtered.sort((a, b) => a.competitors - b.competitors || b.score - a.score);
  else if (sort === "rent") filtered.sort((a, b) => a.rentMin + a.rentMax - (b.rentMin + b.rentMax) || b.score - a.score);
  else filtered.sort((a, b) => b.score - a.score);
  return filtered;
}
