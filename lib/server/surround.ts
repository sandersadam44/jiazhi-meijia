import { canSpendAmap } from "./access";
import { liveSurround } from "../surround-live";
import { buildSample } from "../surround-sample";
import type { SurroundReport } from "../surround-view";
import type { Baseline } from "../types";

export async function resolveSurround(request: Request, baseline: Baseline): Promise<SurroundReport> {
  const sample = buildSample(baseline);
  if (!(await canSpendAmap(request))) return sample;
  try {
    const live = await liveSurround(baseline);
    if (!live) return { ...sample, fallback: "amap_failed" };
    return live;
  } catch {
    return { ...sample, fallback: "amap_failed" };
  }
}
