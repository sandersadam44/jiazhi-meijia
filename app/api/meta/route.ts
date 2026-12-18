import { hasAmapKey } from "../../../lib/server/runtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  const amapConfigured = hasAmapKey();
  return Response.json({
    mode: amapConfigured ? "amap" : "sample",
    amapConfigured,
    label: amapConfigured ? "高德优先" : "示例数据",
  });
}
