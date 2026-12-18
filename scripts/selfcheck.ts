import { CHECKS } from "../lib/checklist";
import { CURATED } from "../lib/curated";
import { listCircles, resolveBaseline, searchPlaces } from "../lib/dataset";
import { GEO, findDistrict } from "../lib/geo";
import { DIMENSIONS, evaluate, parseEvalInput } from "../lib/model";
import { buildReport } from "../lib/report";
import { buildSample } from "../lib/surround-sample";
import { priceBands, walkMinutes, within } from "../lib/surround-view";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const weight = DIMENSIONS.reduce((sum, item) => sum + item.weight, 0);
assert(Math.abs(weight - 1) < 1e-9, `权重之和不是 1：${weight}`);

for (const province of GEO) {
  assert(province.cities.length > 0, `${province.name} 没有城市`);
  for (const city of province.cities) {
    assert(city.districts.length > 0, `${province.name}${city.name} 没有区县`);
    const names = new Set<string>();
    for (const district of city.districts) {
      assert(!names.has(district.name), `${city.name} 区县重复：${district.name}`);
      names.add(district.name);
    }
  }
}

for (const circle of CURATED) {
  assert(findDistrict(circle.province, circle.city, circle.district), `样本区划不存在：${circle.province}/${circle.city}/${circle.district}（${circle.name}）`);
}

const flags = [
  ["hz-sc-hubin", 84, 96],
  ["cd-jj-taikoo", 78, 90],
  ["sz-ns-coast", 82, 96],
  ["sz-ft-hqb", 0, 66],
  ["hz-sc-hefang", 0, 70],
  ["dl-dl-old", 0, 74],
  ["tz-lh-ziyang", 64, 80],
  ["sz-ks-wanda", 78, 92],
  ["zz-zm-shangdu", 0, 74],
] as const;

const board: string[] = [];
for (const [id, min, max] of flags) {
  const circle = CURATED.find((item) => item.id === id);
  assert(circle, `缺少样本 ${id}`);
  const card = listCircles({ province: circle!.province, city: circle!.city, district: circle!.district }).circles.find((item) => item.id === id);
  assert(card, `列表里没有 ${id}`);
  board.push(`${id} ${card!.score} ${card!.grade} 净利${card!.profit} 竞品${card!.competitors}`);
  assert(card!.score >= min && card!.score <= max, `${id} 分数 ${card!.score} 不在 ${min}-${max}`);
}

const linhai = listCircles({ province: "浙江省", city: "台州市", district: "临海市" });
assert(linhai.hint?.tone === "county", "临海应出现县城降级提示");
assert(linhai.sinking, "临海应为下沉");
assert(linhai.circles.length >= 3, "临海商圈不足");

const kunshan = listCircles({ province: "江苏省", city: "苏州市", district: "昆山市" });
assert(kunshan.hint?.tone === "strong-county", "昆山应出现强县降级提示");

const shangcheng = listCircles({ province: "浙江省", city: "杭州市", district: "上城区" });
assert(!shangcheng.sinking && shangcheng.hint === null, "上城不应降级");
assert(shangcheng.quality === "curated" || shangcheng.quality === "mixed", "上城应有精选样本");

const handan = listCircles({ province: "河北省", city: "邯郸市", district: "中心城区" });
assert(handan.circles.length >= 4, "邯郸结构估算不足");
assert(handan.quality === "estimated", `邯郸质量应为估算，实际 ${handan.quality}`);

const nanjingRoad = searchPlaces("上海南京西路");
assert(nanjingRoad[0]?.circleId === "sh-ja-nanjingx", `上海南京西路应命中静安，实际 ${nanjingRoad[0]?.label} ${nanjingRoad[0]?.city}`);
assert(!nanjingRoad.some((item) => item.province.startsWith("海南") || item.city.startsWith("海南")), `上海南京西路不应拆出海南：${nanjingRoad.map((item) => item.label).join("、")}`);
assert(searchPlaces("临海")[0]?.district === "临海市", "搜索临海失败");
assert(searchPlaces("大理古城")[0]?.circleId === "dl-dl-old", "搜索大理古城失败");
const chaoyang = searchPlaces("朝阳", { province: "吉林省", city: "长春市", district: "朝阳区" });
assert(chaoyang.some((item) => item.city === "长春市" && item.district === "朝阳区"), "朝阳没有带到长春");
assert(searchPlaces("昆山")[0]?.district === "昆山市", "搜索昆山失败");
assert(searchPlaces("中牟")[0]?.district === "中牟县", "搜索中牟失败");
assert(searchPlaces("简阳")[0]?.district === "简阳市", "搜索简阳失败");
assert(searchPlaces("浏阳")[0]?.district === "浏阳市", "搜索浏阳失败");

const custom = resolveBaseline({ address: "某县人民路 8 号" });
assert(custom.sinking || custom.district.includes("县") || custom.name.includes("县"), "自定义县城地址没有识别到下沉或县");
assert(Number.isFinite(evaluate(custom, { shopType: "街铺", area: 30, rent: 3000, ticket: 98, techs: 2, investment: 8 }).score), "自定义地址分数不是数字");

const wangjiang = shangcheng.circles.find((item) => item.id === "hz-sc-wangjiang");
assert(wangjiang && wangjiang.profit > 5000 && wangjiang.grade === "强烈推荐", "望江社区应是算得过来的强烈推荐");
const nanjing = listCircles({ province: "上海市", city: "市辖区", district: "静安区" }).circles.find((item) => item.id === "sh-ja-nanjingx");
assert(nanjing && nanjing.profit < 0 && nanjing.tight, "南京西路应按参考租金显示模型偏紧");
assert(listCircles({ province: "广东省", city: "深圳市", district: "福田区" }).circles.find((item) => item.id === "sz-ft-hqb")?.grade === "谨慎", "华强北应为谨慎");
assert(shangcheng.circles.find((item) => item.id === "hz-sc-hefang")?.grade === "谨慎", "河坊街应为谨慎");

const hubin = shangcheng.circles.find((item) => item.id === "hz-sc-hubin");
assert(hubin, "没有湖滨");
const bad = evaluate(hubin!.baseline, { ...hubin!.prefill, rent: 180000, ticket: 80, techs: 1, area: 20, investment: 30 });
assert(bad.warnings.some((item) => item.level === "red"), "极端租金没有红线");
assert(bad.economics.paybackMonths === null || bad.economics.expectedProfit <= 0, "极端条件仍显示能回本");
assert(Number.isFinite(bad.economics.dailyBreakEven), "日保本不是有限数");

const mild = evaluate(hubin!.baseline, hubin!.prefill);
const richer = evaluate(hubin!.baseline, { ...hubin!.prefill, rent: hubin!.prefill.rent + 20000 });
assert(richer.economics.expectedProfit < mild.economics.expectedProfit, "租金升高后利润没有下降");

const invalid = parseEvalInput({ shopType: "商场店", area: 1, rent: 100, ticket: 10, techs: 0, investment: 0 });
assert(!invalid.ok, "非法输入没有被拒绝");

const report = buildReport({
  meta: { mode: "sample", amapConfigured: false, label: "示例数据" },
  list: shangcheng,
  spots: [
    {
      id: "spot-1",
      savedAt: Date.now(),
      label: hubin!.name,
      place: { province: "浙江省", city: "杭州市", district: "上城区" },
      sinking: false,
      inputs: hubin!.prefill,
      baseline: hubin!.baseline,
      result: mild,
    },
  ],
  checks: { "spot-1": { [CHECKS[0].id]: true } },
  notes: { "spot-1": { _general: "晚上人还可以" } },
  activeId: "spot-1",
});
assert(report.includes("保本") && report.includes("湖滨银泰") && report.includes("晚上人还可以"), "报告内容不完整");

const around = buildSample(hubin!.baseline);
const inner = within(around.pois, 500);
const mid = within(around.pois, 1000);
const outer = within(around.pois, 3000);
assert(inner.some((item) => item.group === "competitor"), "500 米圈没有竞品");
assert(outer.length > mid.length && mid.length > inner.length, "半径扩大后点位没有变多");
assert(walkMinutes(500) === 6 && walkMinutes(1000) === 12, "步行分钟折算不对");
assert(new Set(around.pois.map((item) => item.id)).size === around.pois.length, "周边点位 id 重复");
assert(around.pois.every((item) => item.distance <= 3000 && item.angle >= 0 && item.angle < 360), "点位超出 3 公里或角度非法");
const hubinBands = priceBands(around.pois, 1000, around.context);
assert(Math.abs(hubinBands.reduce((sum, item) => sum + item.share, 0) - 1) < 0.001, "价格带占比没有加总");
const ziyang = linhai.circles.find((item) => item.id === "tz-lh-ziyang");
assert(ziyang && !buildSample(ziyang.baseline).pois.some((item) => item.subtype.includes("地铁")), "临海示例不应出现地铁");
const ziyangAround = ziyang ? buildSample(ziyang.baseline) : undefined;
const ziyangBands = ziyangAround ? priceBands(ziyangAround.pois, 1000, ziyangAround.context) : [];
assert(ziyangBands.find((item) => item.band === "引流")?.crowded, "临海低价带应标成偏挤");
assert(ziyangBands.some((item) => item.band === "高端" && !item.gap && item.count === 0), "临海高端带不应被标成空位");
const liangzhu = listCircles({ province: "浙江省", city: "杭州市", district: "余杭区" }).circles.find((item) => item.id === "hz-yh-liangzhu");
assert(liangzhu && priceBands(buildSample(liangzhu.baseline).pois, 1000, buildSample(liangzhu.baseline).context).some((item) => item.gap), "良渚应有价格带空位");
const hqb = listCircles({ province: "广东省", city: "深圳市", district: "福田区" }).circles.find((item) => item.id === "sz-ft-hqb");
const hqbHeat = hqb ? buildSample(hqb.baseline).heat.find((item) => item.period === "周末下午") : undefined;
const hubinHeat = around.heat.find((item) => item.period === "周末下午");
assert(hqbHeat && hubinHeat && hqbHeat.score < hubinHeat.score, "华强北周末女性活跃度应低于湖滨");
const campus = listCircles({ province: "浙江省", city: "杭州市", district: "余杭区" }).circles.find((item) => item.id === "hz-yh-cangqian");
assert(campus && within(buildSample(campus.baseline).pois, 1000).some((item) => item.subtype === "高校"), "大学城 1 公里内应有高校");
const tonglu = listCircles({ province: "浙江省", city: "杭州市", district: "桐庐县" });
assert(tonglu.circles.some((item) => item.name === "分水" && item.quality === "public"), "桐庐应显示公开商圈分水");
assert(tonglu.circles.every((item) => item.quality === "public"), "桐庐有公开商圈名时不应再混入结构估算名");
assert((tonglu.note ?? "").includes("估算") && (tonglu.note ?? "").includes("BusinessDistrict"), "桐庐说明应标明来源和估算");
assert(!tonglu.circles.some((item) => item.name.includes("核心综合体")), "桐庐不应编造综合体名称");
const kunshanList = listCircles({ province: "江苏省", city: "苏州市", district: "昆山市" });
assert(kunshanList.circles.some((item) => item.name === "玉山" && item.quality === "public"), "昆山应有公开商圈玉山");
assert(kunshanList.circles.some((item) => item.id === "sz-ks-wanda" && item.quality === "curated"), "昆山万达精选样本应保留");
const shangchengPublic = listCircles({ province: "浙江省", city: "杭州市", district: "上城区" });
assert(shangchengPublic.circles.some((item) => item.id === "hz-sc-hubin"), "上城精选湖滨应保留");
assert(shangchengPublic.circles.some((item) => item.quality === "public"), "上城应补充公开商圈名");
const fenShui = tonglu.circles.find((item) => item.name === "分水");
assert(fenShui && resolveBaseline({ province: "浙江省", city: "杭州市", district: "桐庐县", circleId: fenShui.id, address: "分水" }).name === "分水", "公开商圈应能按 id 取回");

let provinces = 0;
let cities = 0;
let districts = 0;
for (const province of GEO) {
  provinces += 1;
  cities += province.cities.length;
  for (const city of province.cities) districts += city.districts.length;
}
console.log(board.join("\n"));
console.log(`区划 ${provinces} 省 / ${cities} 市 / ${districts} 区县，精选商圈 ${CURATED.length}`);
console.log("selfcheck ok");
