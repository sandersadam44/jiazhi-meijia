import { listCircles, resolveBaseline, searchPlaces } from "../lib/dataset";
import { installOffline, type OfflineEngine, type OfflineQuery } from "../lib/offline-bridge";
import { unavailableSurround } from "../lib/surround-view";
import type { PlaceRef } from "../lib/types";

function baselineFor(query: OfflineQuery) {
  return resolveBaseline({
    province: query.province,
    city: query.city,
    district: query.district,
    circleId: query.circleId,
    address: query.address,
  });
}

export function createOfflineEngine(): OfflineEngine {
  return {
    circles(place: PlaceRef) {
      return listCircles(place);
    },
    search(query: string, place: PlaceRef) {
      return searchPlaces(query, place);
    },
    evaluate(query: OfflineQuery) {
      const baseline = baselineFor(query);
      return { baseline, surround: unavailableSurround(baseline.name) };
    },
    surround(query: OfflineQuery) {
      return unavailableSurround(baselineFor(query).name);
    },
  };
}

export function bootOffline(): void {
  installOffline(createOfflineEngine());
}
