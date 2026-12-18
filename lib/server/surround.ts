import { canSpendAmap } from "./access";
import { liveSurround } from "../surround-live";
import { unavailableSurround, type SurroundReport } from "../surround-view";
import type { Baseline } from "../types";

export async function resolveSurround(request: Request, baseline: Baseline): Promise<SurroundReport> {
  if (!(await canSpendAmap(request))) return unavailableSurround(baseline.name);
  try {
    const live = await liveSurround(baseline);
    if (!live) {
      return unavailableSurround(baseline.name, "高德这次没有返回可核实的周边点，所以不展示门店列表，也不编造数量。");
    }
    return live;
  } catch {
    return unavailableSurround(baseline.name, "高德周边检索没有完成，不编造门店和画像。");
  }
}
