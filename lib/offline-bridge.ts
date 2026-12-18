import type { Baseline, CircleListPayload, PlaceRef, SearchHit } from "./types";
import type { SurroundReport } from "./surround-view";

export interface OfflineQuery {
  province: string;
  city: string;
  district: string;
  circleId?: string;
  address?: string;
}

export interface OfflineEngine {
  circles: (place: PlaceRef) => CircleListPayload;
  search: (query: string, place: PlaceRef) => SearchHit[];
  evaluate: (query: OfflineQuery) => { baseline: Baseline; surround: SurroundReport };
  surround: (query: OfflineQuery) => SurroundReport;
}

const KEY = "__JIAZHI_OFFLINE__";

export function installOffline(engine: OfflineEngine): void {
  (globalThis as typeof globalThis & { [KEY]?: OfflineEngine })[KEY] = engine;
}

export function offlineEngine(): OfflineEngine | null {
  return (globalThis as typeof globalThis & { [KEY]?: OfflineEngine })[KEY] ?? null;
}
