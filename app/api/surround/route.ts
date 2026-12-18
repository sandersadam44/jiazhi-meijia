import { resolveBaseline } from "../../../lib/dataset";
import { allow, cleanText, clientKey, readJson } from "../../../lib/guard";
import { resolveSurround } from "../../../lib/server/surround";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!allow(`${clientKey(request)}:surround`, 40, 60_000)) {
    return Response.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }
  const body = await readJson(request);
  if (body === "too-large") return Response.json({ error: "请求过大" }, { status: 413 });
  if (!body || typeof body !== "object") return Response.json({ error: "请求格式不正确" }, { status: 400 });
  const record = body as Record<string, unknown>;
  const province = cleanText(record.province, 20);
  const city = cleanText(record.city, 20);
  const district = cleanText(record.district, 20);
  const circleId = cleanText(record.circleId, 80);
  const address = cleanText(record.address, 80);
  if (!province && !city && !district && !circleId && !address) {
    return Response.json({ error: "请先选择商圈或填写地址" }, { status: 400 });
  }
  const baseline = resolveBaseline({ province, city, district, circleId, address });
  const surround = await resolveSurround(request, baseline);
  return Response.json(surround);
}
