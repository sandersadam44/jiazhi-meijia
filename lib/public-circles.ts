export { PUBLIC_CIRCLE_ROWS } from "./public-circles.data";

export const PUBLIC_CIRCLE_CREDIT = "Luoyun，https://github.com/46319943/BusinessDistrict ，Apache-2.0";

export function publicCircleId(province: string, city: string, district: string, name: string): string {
  let value = 2166136261;
  const seed = `${province}|${city}|${district}|${name}`;
  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return `pub-${(value >>> 0).toString(36)}`;
}
