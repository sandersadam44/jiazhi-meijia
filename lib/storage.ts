import type { PersistedState } from "./types";

export const STORAGE_KEY = "jia-zhi.v1";

export function emptyState(): PersistedState {
  return { spots: [], checks: {}, notes: {} };
}

export function loadState(): PersistedState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return emptyState();
    const record = parsed as Partial<PersistedState>;
    const spots = Array.isArray(record.spots)
      ? record.spots.filter((spot) => {
          if (!spot || typeof spot !== "object") return false;
          const row = spot as Partial<PersistedState["spots"][number]>;
          return Boolean(row.id && row.label && row.inputs && row.baseline && row.result && row.place);
        }).slice(0, 4)
      : [];
    return {
      spots,
      checks: record.checks && typeof record.checks === "object" ? record.checks : {},
      notes: record.notes && typeof record.notes === "object" ? record.notes : {},
      place: record.place,
      activeId: typeof record.activeId === "string" ? record.activeId : undefined,
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 配额满了就放弃这次写入，页面仍可继续用。
  }
}
