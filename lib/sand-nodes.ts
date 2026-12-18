import { CITY_CENTER, DISTRICT_CENTER, PROVINCE_CENTER } from "./admin-centers";
import type { PlaceRef, Province } from "./types";

export type SandKind = "province" | "city" | "district" | "office" | "home" | "mall" | "campus" | "metro" | "competitor" | "transit";

export interface SandNode {
  id: string;
  kind: SandKind;
  label: string;
  detail: string;
  lng: number;
  lat: number;
  place?: PlaceRef;
}

export function nationNodes(geo: Province[], place: PlaceRef): SandNode[] {
  const nodes: SandNode[] = [];
  for (const province of geo) {
    const center = PROVINCE_CENTER[province.name];
    const firstCity = province.cities[0];
    const firstDistrict = firstCity?.districts[0];
    if (center && firstCity && firstDistrict) {
      nodes.push({
        id: `province:${province.name}`,
        kind: "province",
        label: province.name,
        detail: "省级行政区中心。来源：行政区划中心，不是客流。",
        lng: center[0],
        lat: center[1],
        place: { province: province.name, city: firstCity.name, district: firstDistrict.name },
      });
    }
    if (province.name !== place.province) continue;
    for (const city of province.cities) {
      const cityCenter = city.name === "市辖区" ? PROVINCE_CENTER[province.name] : CITY_CENTER[`${province.name}|${city.name}`];
      const district = city.districts[0];
      if (!cityCenter || !district) continue;
      nodes.push({
        id: `city:${province.name}|${city.name}`,
        kind: "city",
        label: city.name,
        detail: "城市行政区中心。商圈名录没有单独经纬度，不在这里另画点。",
        lng: cityCenter[0],
        lat: cityCenter[1],
        place: { province: province.name, city: city.name, district: district.name },
      });
      if (city.name !== place.city) continue;
      for (const item of city.districts) {
        const point = DISTRICT_CENTER[`${province.name}|${city.name}|${item.name}`];
        if (!point) continue;
        nodes.push({
          id: `district:${item.name}`,
          kind: "district",
          label: item.name,
          detail: "区县行政区中心，不是商场或楼宇的实测坐标。",
          lng: point[0],
          lat: point[1],
          place: { province: province.name, city: city.name, district: item.name },
        });
      }
    }
  }
  return nodes;
}

export function poiKind(subtype: string, group: string): SandKind {
  if (group === "competitor") return "competitor";
  if (subtype.includes("写字楼")) return "office";
  if (/公寓|住宅/.test(subtype)) return "home";
  if (subtype.includes("购物中心")) return "mall";
  if (subtype.includes("高校")) return "campus";
  if (subtype.includes("地铁")) return "metro";
  return "transit";
}
