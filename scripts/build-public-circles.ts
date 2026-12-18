import { readFileSync, writeFileSync } from "node:fs";
import { GEO, findDistrict } from "../lib/geo";

/**
 * 全国商圈名来自 Luoyun：
 * https://github.com/46319943/BusinessDistrict
 * Apache-2.0。原始表在 /tmp/business_district.csv，本脚本只保留能对上现行区划的名称。
 * 整建制更名或合并过的旧区县，映射到现行区县；拆分过的不猜测归属。
 */
const CSV = "/tmp/business_district.csv";
const SUCCESSOR: Record<string, string> = {
  "北京市|宣武区": "西城区",
  "北京市|崇文区": "东城区",
  "北京市|延庆县": "延庆区",
  "天津市|蓟县": "蓟州区",
  "天津市|宁河县": "宁河区",
  "上海市|闸北区": "静安区",
  "上海市|卢湾区": "黄浦区",
  "南京市|白下区": "秦淮区",
  "南京市|下关区": "鼓楼区",
  "南京市|溧水县": "溧水区",
  "无锡市|南长区": "梁溪区",
  "无锡市|崇安区": "梁溪区",
  "无锡市|北塘区": "梁溪区",
  "苏州市|沧浪区": "姑苏区",
  "苏州市|平江区": "姑苏区",
  "苏州市|金阊区": "姑苏区",
  "苏州市|吴江市": "吴江区",
  "苏州市|虎丘区": "高新区",
  "杭州市|下城区": "拱墅区",
  "宁波市|江东区": "鄞州区",
  "广州市|增城市": "增城区",
  "广州市|从化市": "从化区",
  "成都市|双流县": "双流区",
  "成都市|郫县": "郫都区",
  "沈阳市|东陵区": "浑南区",
  "南昌市|新建县": "新建区",
};

const MUNICIPAL = new Set(["北京市", "上海市", "天津市", "重庆市"]);

function parseCsv(text: string): { province: string; city: string; county: string; name: string }[] {
  const lines = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).slice(1);
  return lines.map((line) => {
    const [province, city, county, name] = line.split(",");
    return { province, city, county, name };
  });
}

const csv = parseCsv(readFileSync(CSV, "utf8"));
const kept: [string, string, string, string][] = [];
const seen = new Set<string>();
let dropped = 0;
for (const row of csv) {
  if (!row.name || row.name.length > 40) {
    dropped += 1;
    continue;
  }
  const city = MUNICIPAL.has(row.province) ? "市辖区" : row.city;
  const district = SUCCESSOR[`${row.city}|${row.county}`] ?? row.county;
  if (!findDistrict(row.province, city, district)) {
    dropped += 1;
    continue;
  }
  const key = `${row.province}|${city}|${district}|${row.name}`;
  if (seen.has(key)) continue;
  seen.add(key);
  kept.push([row.province, city, district, row.name]);
}

const districts = new Set(kept.map((row) => row.slice(0, 3).join("|")));
const body = kept.map((row) => `  ${JSON.stringify(row)}`).join(",\n");
const file = `/* 由 scripts/build-public-circles.ts 生成。商圈名来自 Luoyun，https://github.com/46319943/BusinessDistrict ，Apache-2.0。 */
export const PUBLIC_CIRCLE_ROWS: readonly (readonly [string, string, string, string])[] = [
${body},
];
`;
writeFileSync(new URL("../lib/public-circles.data.ts", import.meta.url), file);
console.log(`kept ${kept.length} circles, ${districts.size} districts, dropped ${dropped}, geo cities ${GEO.length}`);
