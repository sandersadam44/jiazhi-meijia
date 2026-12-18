export function hasAmapKey(): boolean {
  const value = process.env.AMAP_WEB_KEY;
  return typeof value === "string" && value.trim().length > 0;
}
