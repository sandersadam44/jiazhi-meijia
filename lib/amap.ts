import type { AmapPlace, AmapSnap } from "./dataset";

const ORIGIN = "https://restapi.amap.com";
const cache = new Map<string, { at: number; value: unknown }>();
let recentCalls: number[] = [];

export function amapKeyword(input: string): string | null {
  const text = input.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 30);
  if (text.length < 1) return null;
  if (/https?:|\\|\/\//i.test(text)) return null;
  return text;
}

function withinBudget(): boolean {
  const now = Date.now();
  recentCalls = recentCalls.filter((stamp) => now - stamp < 10 * 60 * 1000);
  if (recentCalls.length >= 40) return false;
  recentCalls.push(now);
  return true;
}

const PATHS = new Set(["/v3/place/text", "/v3/place/around", "/v3/config/district", "/v3/geocode/geo"]);

async function amapGet(path: string, params: Record<string, string>): Promise<unknown | null> {
  if (!PATHS.has(path)) return null;
  const key = process.env.AMAP_WEB_KEY?.trim();
  if (!key) return null;
  const cacheKey = `${path}?${new URLSearchParams(params).toString()}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.value;
  if (!withinBudget()) return null;
  const url = new URL(ORIGIN + path);
  url.searchParams.set("key", key);
  for (const [name, value] of Object.entries(params)) {
    if (value) url.searchParams.set(name, value);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || (data as { status?: string }).status !== "1") return null;
    cache.set(cacheKey, { at: Date.now(), value: data });
    if (cache.size > 100) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function readPois(data: unknown): { name: string; address: string; adname: string }[] {
  if (!data || typeof data !== "object") return [];
  const list = (data as { pois?: unknown }).pois;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const name = typeof row.name === "string" ? row.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40) : "";
    if (!name) return [];
    return [
      {
        name,
        address: typeof row.address === "string" ? row.address.slice(0, 80) : "",
        adname: typeof row.adname === "string" ? row.adname.slice(0, 20) : "",
      },
    ];
  });
}

function inDistrict(rows: { name: string; address: string; adname: string }[], district: string): typeof rows {
  const token = district.replace(/(新区|街道|自治县|区|县|市|旗)$/u, "");
  if (!token || token === "中心城区" || token === "市辖区") return rows;
  const matched = rows.filter((row) => `${row.adname}${row.address}${row.name}`.includes(token));
  return matched.length > 0 ? matched : rows;
}

function namedPlaces(
  data: unknown,
  district: string,
  kind: AmapPlace["kind"],
  limit: number,
): AmapPlace[] {
  return inDistrict(readPois(data), district)
    .slice(0, limit)
    .map((item) => ({ name: item.name, kind }));
}

export async function scanDistrict(city: string, district: string): Promise<AmapSnap | null> {
  const cityName = amapKeyword(city === "市辖区" || city === "自定义" ? district : city);
  if (!cityName) return null;
  const query = { city: cityName, citylimit: "true", extensions: "base", page: "1" };
  const [nailData, mallData, campusData, streetData, officeData, metroData] = await Promise.all([
    amapGet("/v3/place/text", { ...query, keywords: "美甲", offset: "20" }),
    amapGet("/v3/place/text", { ...query, keywords: "购物中心", offset: "8" }),
    amapGet("/v3/place/text", { ...query, keywords: "大学", offset: "6" }),
    amapGet("/v3/place/text", { ...query, keywords: "步行街", offset: "6" }),
    amapGet("/v3/place/text", { ...query, keywords: "写字楼", offset: "6" }),
    amapGet("/v3/place/text", { ...query, keywords: "地铁站", offset: "4" }),
  ]);
  if (!nailData && !mallData && !campusData && !streetData && !officeData && !metroData) return null;
  const nails = inDistrict(readPois(nailData), district);
  const malls = namedPlaces(mallData, district, "mall", 4);
  const campuses = namedPlaces(campusData, district, "campus", 2);
  const streets = namedPlaces(streetData, district, "street", 3);
  const offices = namedPlaces(officeData, district, "office", 3);
  const metros = namedPlaces(metroData, district, "metro", 2);
  const seen = new Set<string>();
  const places = [...malls, ...streets, ...offices, ...campuses, ...metros].filter((item) => {
    const key = item.name.replace(/\s/g, "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    nailCount: nailData ? nails.length : null,
    nailSaturated: nails.length >= 20,
    malls: malls.map((item) => ({ name: item.name })),
    campuses: campuses.length,
    beautyCount: null,
    places,
  };
}

export async function childDistrictNames(keyword: string): Promise<string[] | null> {
  const text = amapKeyword(keyword);
  if (!text || text === "市辖区" || text === "中心城区") return null;
  const data = await amapGet("/v3/config/district", { keywords: text, subdistrict: "1", extensions: "base" });
  if (!data || typeof data !== "object") return null;
  const roots = (data as { districts?: unknown }).districts;
  if (!Array.isArray(roots) || !roots[0] || typeof roots[0] !== "object") return null;
  const children = (roots[0] as { districts?: unknown }).districts;
  if (!Array.isArray(children)) return null;
  const names = children.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { name?: unknown; level?: unknown };
    if (row.level !== "district" || typeof row.name !== "string") return [];
    return [row.name.trim().slice(0, 20)];
  });
  return names.length > 0 ? names : null;
}

export interface GeoPoint {
  lng: number;
  lat: number;
}

export function parseAmapLocation(raw: string): GeoPoint | null {
  const [left, right] = raw.split(",");
  const lng = Number(left);
  const lat = Number(right);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < 73 || lng > 135 || lat < 3 || lat > 54) return null;
  return { lng, lat };
}

export async function geocodePlace(address: string, city: string): Promise<GeoPoint | null> {
  const text = amapKeyword(address);
  const cityName = amapKeyword(city);
  if (!text || !cityName) return null;
  const data = await amapGet("/v3/geocode/geo", { address: text, city: cityName });
  if (!data || typeof data !== "object") return null;
  const list = (data as { geocodes?: unknown }).geocodes;
  if (!Array.isArray(list) || !list[0] || typeof list[0] !== "object") return null;
  const location = (list[0] as { location?: unknown }).location;
  return typeof location === "string" ? parseAmapLocation(location) : null;
}

export interface AroundPoi {
  name: string;
  address: string;
  distance: number | null;
  location: GeoPoint | null;
}

export interface AroundPage {
  pois: AroundPoi[];
  reportedCount: number | null;
}

export async function aroundPlace(center: GeoPoint, keywords: string): Promise<AroundPage | null> {
  const text = amapKeyword(keywords);
  if (!text) return null;
  const location = `${center.lng.toFixed(6)},${center.lat.toFixed(6)}`;
  const data = await amapGet("/v3/place/around", {
    location,
    keywords: text,
    radius: "3000",
    offset: "20",
    page: "1",
    extensions: "base",
    sortrule: "distance",
  });
  if (!data || typeof data !== "object") return null;
  const reportedRaw = (data as { count?: unknown }).count;
  const reportedCount = typeof reportedRaw === "string" || typeof reportedRaw === "number" ? Number(reportedRaw) : null;
  const list = (data as { pois?: unknown }).pois;
  if (!Array.isArray(list)) return { pois: [], reportedCount: Number.isFinite(reportedCount) ? reportedCount : null };
  const pois = list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const name = typeof row.name === "string" ? row.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40) : "";
    if (!name) return [];
    const distance = typeof row.distance === "string" || typeof row.distance === "number" ? Number(row.distance) : null;
    const point = typeof row.location === "string" ? parseAmapLocation(row.location) : null;
    return [
      {
        name,
        address: typeof row.address === "string" ? row.address.replace(/[\u0000-\u001f]/g, "").slice(0, 80) : "",
        distance: distance !== null && Number.isFinite(distance) ? distance : null,
        location: point,
      },
    ];
  });
  return { pois, reportedCount: reportedCount !== null && Number.isFinite(reportedCount) ? reportedCount : null };
}
