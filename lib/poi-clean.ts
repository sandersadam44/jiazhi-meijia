export interface CleanPoi {
  name: string;
  address: string;
  lng?: number;
  lat?: number;
}

/** 名称、地址、坐标都参与去重，避免同一家店被高德拆成多条。 */
export function poiIdentity(poi: CleanPoi): string {
  const name = poi.name.replace(/\s+/g, "");
  const address = poi.address.replace(/\s+/g, "");
  const loc =
    poi.lng !== undefined && poi.lat !== undefined ? `${poi.lng.toFixed(4)},${poi.lat.toFixed(4)}` : "";
  return `${name}|${address}|${loc}`;
}

export function dedupePois<T extends CleanPoi>(rows: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const key = poiIdentity(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

/** 高德 place 的 count 到 600 时，条数已被接口截断，不能当真实总数引用。 */
export function countIsCapped(reported: number | null): boolean {
  return reported !== null && reported >= 600;
}
