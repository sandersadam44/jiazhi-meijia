import { CHECKS } from "../lib/checklist";
import { CURATED } from "../lib/curated";
import { listCircles, resolveBaseline, searchPlaces } from "../lib/dataset";
import { GEO, findDistrict } from "../lib/geo";
import { CITY_CENTER, DISTRICT_CENTER } from "../lib/admin-centers";
import { dedupePois, countIsCapped } from "../lib/poi-clean";
import { emptyDraft, marginalDailyOrders, quoteDraft } from "../lib/quote";
import { judgeField } from "../lib/field";
import { DIMENSIONS, evaluate, parseEvalInput } from "../lib/model";
import { buildReport } from "../lib/report";
import { walkMinutes } from "../lib/surround-view";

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

const flags = ["hz-sc-hubin", "cd-jj-taikoo", "sz-ns-coast", "sz-ft-hqb", "hz-sc-hefang", "dl-dl-old", "tz-lh-ziyang", "sz-ks-wanda", "zz-zm-shangdu"] as const;

const board: string[] = [];
for (const id of flags) {
  const circle = CURATED.find((item) => item.id === id);
  assert(circle, `缺少样本 ${id}`);
  const card = listCircles({ province: circle!.province, city: circle!.city, district: circle!.district }).circles.find((item) => item.id === id);
  assert(card, `列表里没有 ${id}`);
  board.push(`${id} ${card!.provenance} ${card!.grain} 月租${card!.rentMin}-${card!.rentMax}`);
  assert(card!.rentMax <= 3000 && card!.rentMin >= 1000, `${id} 月租不是工作室区间`);
  assert(!card!.advice.includes("女性指数"), `${id} 文案还在写女性指数`);
  assert(card!.shopType === "写字楼工作室" || card!.shopType === "公寓工作室", `${id} 默认店型不是工作室`);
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
assert(handan.circles.every((item) => item.provenance !== "结构估算"), "没有名录时不应编造结构商圈");
assert((handan.note ?? "").includes("不编造"), "空名录应说明不编造");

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
assert(wangjiang && wangjiang.grain === "社区生活圈", "望江应标成社区生活圈");
const nanjing = listCircles({ province: "上海市", city: "市辖区", district: "静安区" }).circles.find((item) => item.id === "sh-ja-nanjingx");
assert(nanjing && nanjing.rentMax <= 3000, "南京西路参考月租应按工作室，而不是商场底商");
assert(listCircles({ province: "广东省", city: "深圳市", district: "福田区" }).circles.some((item) => item.id === "sz-ft-hqb"), "华强北名称应保留");
assert(shangcheng.circles.some((item) => item.id === "hz-sc-hefang"), "河坊街名称应保留");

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

assert(walkMinutes(500) === 6 && walkMinutes(1000) === 12, "步行分钟折算不对");
const hangzhouCenter = CITY_CENTER["浙江省|杭州市"];
const shangchengCenter = DISTRICT_CENTER["浙江省|杭州市|上城区"];
const chaoyangCenter = DISTRICT_CENTER["北京市|市辖区|朝阳区"];
assert(hangzhouCenter && hangzhouCenter[0] > 119 && hangzhouCenter[0] < 121 && hangzhouCenter[1] > 29 && hangzhouCenter[1] < 31, "杭州中心坐标异常");
assert(shangchengCenter && chaoyangCenter, "上城或朝阳缺少行政区中心");
const blank = judgeField(hubin!.prefill);
assert(!blank.ready && blank.lines[0].includes("待录入"), "未填实况不应下竞品结论");
const crowded = judgeField({ ...hubin!.prefill, price1: 39.9, price2: 88, price3: 108, volumeBand: "b300", nearbyStudios: 3 });
assert(crowded.ready && crowded.lines.some((line) => line.includes("恶性内卷")), "39.9 应标成低价内卷");
const steady = evaluate(hubin!.baseline, { ...hubin!.prefill, rent: 2600, ticket: 100, techs: 2, ordersPerTech: 5, utilities: 0, commissionRate: 0.5, platformRate: 0.07, brandRate: 0.1, materialRate: 0.03, managerRate: 0.05 });
assert(Math.abs(steady.economics.variableRate - 0.75) < 1e-9, "最保守变动扣点不是 75%");
assert(Math.abs(steady.economics.contributionRate - 0.25) < 1e-9, "贡献率不是 25%");
const revenue = steady.economics.expectedRevenue;
assert(revenue === Math.round(2 * 5 * 26 * 100), `月营收应按工位假设，实际 ${revenue}`);
assert(steady.economics.suggestedMaxRent === Math.floor(revenue * 0.1), "极限月租不是营收的 10%");
assert(Math.abs(steady.economics.grossMarginExUtility - 0.15) < 0.02, "房租约占 10% 时不含水电毛利率应接近 15%");
assert(steady.economics.slowRevenue === Math.round(revenue * 0.7), "淡季营收没有按 70%");
const ziyang = linhai.circles.find((item) => item.id === "tz-lh-ziyang");
assert(ziyang && ziyang.grain === "主商业街" && ziyang.provenance === "精选样本", "临海紫阳街应是精选主商业街");
const huangyan = listCircles({ province: "浙江省", city: "台州市", district: "黄岩区" });
assert(!huangyan.circles.some((item) => /万达|银泰|吾悦|宝龙/.test(item.name)), "黄岩不应编造商场名");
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
const duped = dedupePois([
  { name: "甲社", address: "12层", lng: 120.1, lat: 30.2 },
  { name: "甲社", address: "12层", lng: 120.1, lat: 30.2 },
  { name: "甲社", address: "3层", lng: 120.2, lat: 30.2 },
]);
assert(duped.length === 2, "竞品没有按名称地址坐标去重");
assert(countIsCapped(600) && !countIsCapped(20), "600 上限判断不对");
const converted = quoteDraft({ ...emptyDraft(), rentUnit: "sqm-day", rent: "2", area: "30" });
assert(converted.rent === Math.round((2 * 30 * 365) / 12), "元/㎡/天没有换算成月租");
assert(converted.rentBasis.includes("365 / 12"), "换算式没有写入台账口径");
const cappedQuote = quoteDraft({
  ...emptyDraft(),
  rent: "2000",
  utilities: "450",
  ticket: "100",
  openDays: "26",
  techs: "2",
  ordersPerTech: "5",
  investment: "6",
  paybackTarget: "12",
});
assert(cappedQuote.ceilingRent === Math.round(26000 * 0.25 - 450), "盈亏平衡极限月租不对");
assert(cappedQuote.paybackCeiling === Math.round(26000 * 0.25 - 450 - 60000 / 12), "目标回本极限月租不对");
const negative = quoteDraft({
  ...emptyDraft(),
  rent: "2000",
  utilities: "450",
  ticket: "80",
  openDays: "20",
  techs: "1",
  ordersPerTech: "4",
  investment: "30",
  paybackTarget: "12",
});
assert(negative.ceilingNegative, "负的极限月租没有标出");
const dear = quoteDraft({ ...emptyDraft(), rent: "3000", ticket: "100", openDays: "26", utilities: "0" });
const cheap = quoteDraft({ ...emptyDraft(), rent: "2000", ticket: "100", openDays: "26", utilities: "0" });
assert(marginalDailyOrders(dear, cheap).includes("每天多卖"), "边际日单差没有算出来");
const missing = quoteDraft(emptyDraft());
assert(missing.breakEvenRevenue === null && missing.rentBasis.includes("未计算"), "缺月租时不应编造保本");
console.log(board.join("\n"));
console.log(`区划 ${provinces} 省 / ${cities} 市 / ${districts} 区县，精选商圈 ${CURATED.length}`);
console.log("selfcheck ok");
