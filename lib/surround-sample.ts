import type { Baseline } from "./types";
import {
  layerOf,
  siteHeat,
  walkMinutes,
  type DealHeat,
  type PriceBandId,
  type SurroundGroup,
  type SurroundPoi,
  type SurroundReport,
} from "./surround-view";

interface StopSeed {
  name: string;
  kind: "地铁站出入口" | "公交枢纽";
}

interface Flavor {
  streets: string[];
  malls: string[];
  offices: string[];
  homes: string[];
  schools: string[];
  stops: StopSeed[];
  cafes: string[];
  clothes: string[];
}

const FLAVOR: Record<string, Flavor> = {
  "hz-sc-hubin": flavor(
    ["延安路", "平海路", "邮电路", "龙翔桥", "仁和路", "湖滨步行街"],
    ["湖滨银泰 in88", "湖滨名品街"],
    ["解百商务楼", "平海路写字楼"],
    ["清波小区", "涌金花园", "吴山公寓"],
    ["杭州高级中学"],
    [{ name: "龙翔桥站 D 口", kind: "地铁站出入口" }, { name: "凤起路站", kind: "地铁站出入口" }, { name: "延安路公交枢纽", kind: "公交枢纽" }],
    ["湖滨咖啡", "平海路茶饮"],
    ["in88 女装", "湖滨买手店"],
  ),
  "cd-jj-taikoo": flavor(
    ["中纱帽街", "香榭街", "总府路", "红星路", "盐市口"],
    ["太古里", "成都 IFS"],
    ["盐市口写字楼", "红星路商务楼"],
    ["东风小区", "暑袜街公寓"],
    ["四川大学华西校区"],
    [{ name: "春熙路站 E 口", kind: "地铁站出入口" }, { name: "太古里地铁口", kind: "地铁站出入口" }],
    ["太古里咖啡", "红星路茶饮"],
    ["太古里买手店", "IFS 女装"],
  ),
  "sz-ns-coast": flavor(
    ["文心五路", "海德三道", "后海大道", "登良路"],
    ["海岸城", "保利文化广场"],
    ["后海大厦", "科技园写字楼"],
    ["蔚蓝海岸", "阳光棕榈"],
    ["深圳大学"],
    [{ name: "后海站 D 口", kind: "地铁站出入口" }, { name: "登良站", kind: "地铁站出入口" }],
    ["海岸城咖啡", "后海茶饮"],
    ["海岸城女装", "后海买手店"],
  ),
  "sz-ft-hqb": flavor(
    ["华强北路", "振华路", "华发路", "深南中路"],
    ["茂业百货", "华强广场"],
    ["赛格大厦", "华强电子世界"],
    ["华新村", "华发小区"],
    [],
    [{ name: "华强北站 A 口", kind: "地铁站出入口" }, { name: "华新站", kind: "地铁站出入口" }],
    ["华强北茶饮", "振华路咖啡"],
    ["华强北女装档", "深南女装"],
  ),
  "dl-dl-old": flavor(
    ["人民路", "复兴路", "洋人街", "护国路"],
    ["大理古城", "下关泰业"],
    ["下关写字楼"],
    ["下关小区", "古城南门公寓"],
    ["大理大学"],
    [{ name: "古城北门公交", kind: "公交枢纽" }, { name: "大理公交枢纽", kind: "公交枢纽" }],
    ["人民路咖啡", "洋人街茶饮"],
    ["古城女装", "扎染集市"],
  ),
  "tz-lh-ziyang": flavor(
    ["紫阳街", "台州府城", "大桥路", "靖江中路"],
    ["临海市区综合体", "府城商业街"],
    ["临海政务商务楼"],
    ["靖江小区", "府城社区"],
    ["台州学院临海校区"],
    [{ name: "紫阳街公交", kind: "公交枢纽" }, { name: "临海客运站", kind: "公交枢纽" }],
    ["紫阳街茶饮", "府城咖啡"],
    ["紫阳街女装", "府城服饰"],
  ),
  "sz-ks-wanda": flavor(
    ["前进路", "人民路", "黄河路", "萧林路"],
    ["昆山万达广场", "昆城广场"],
    ["花桥商务楼", "前进路写字楼"],
    ["中大未来城", "裕元实验学校旁小区"],
    ["昆山杜克"],
    [{ name: "兆丰路站", kind: "地铁站出入口" }, { name: "前进路公交枢纽", kind: "公交枢纽" }],
    ["万达咖啡", "人民路茶饮"],
    ["万达女装", "人民路女装"],
  ),
  "sh-ja-nanjingx": flavor(
    ["南京西路", "威海路", "吴江路", "陕西北路"],
    ["恒隆广场", "兴业太古汇", "久光百货"],
    ["恒隆写字楼", "中信泰富"],
    ["静安别墅", "吴江路公寓"],
    ["上海市第一中学"],
    [{ name: "南京西路站 2 号口", kind: "地铁站出入口" }, { name: "石门一路站", kind: "地铁站出入口" }],
    ["吴江路咖啡", "威海路茶饮"],
    ["恒隆女装", "吴江路买手店"],
  ),
  "bj-cy-sanlitun": flavor(
    ["三里屯路", "工体北路", "幸福村", "新东路"],
    ["三里屯太古里", "三里屯 CHAO"],
    ["盈科中心", "三里屯 SOHO"],
    ["幸福村小区", "三里屯北小区"],
    ["北京服装学院"],
    [{ name: "团结湖站", kind: "地铁站出入口" }, { name: "东大桥站", kind: "地铁站出入口" }],
    ["太古里咖啡", "工体茶饮"],
    ["太古里买手店", "三里屯女装"],
  ),
  "zz-zm-shangdu": flavor(
    ["商都大道", "建设路", "青年路"],
    ["中牟综合体", "商都大道商业街"],
    ["中牟政务楼"],
    ["商都小区", "建设路社区"],
    ["中牟县实验中学"],
    [{ name: "商都大道公交", kind: "公交枢纽" }, { name: "中牟客运站", kind: "公交枢纽" }],
    ["商都茶饮"],
    ["商都女装"],
  ),
  "hz-sc-wangjiang": flavor(
    ["望江路", "秋涛路", "婺江路", "江城路"],
    ["望江银泰", "近江时代"],
    ["望江商务楼"],
    ["望江新园", "近江家园", "婺江家园"],
    ["浙江工业大学"],
    [{ name: "近江站", kind: "地铁站出入口" }, { name: "江城路公交", kind: "公交枢纽" }],
    ["望江茶饮", "秋涛路咖啡"],
    ["望江女装"],
  ),
  "hz-sc-hefang": flavor(
    ["河坊街", "高银街", "大井巷", "南宋御街"],
    ["河坊街", "吴山夜市"],
    ["清河坊商务楼"],
    ["吴山小区", "高银巷公寓"],
    [],
    [{ name: "定安路站", kind: "地铁站出入口" }, { name: "鼓楼公交", kind: "公交枢纽" }],
    ["河坊街茶饮", "高银街咖啡"],
    ["河坊街女装", "南宋御街服饰"],
  ),
};

function flavor(
  streets: string[],
  malls: string[],
  offices: string[],
  homes: string[],
  schools: string[],
  stops: StopSeed[],
  cafes: string[],
  clothes: string[],
): Flavor {
  return { streets, malls, offices, homes, schools, stops, cafes, clothes };
}

function hash(seed: string): number {
  let value = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0) / 4294967296;
}

function coreName(name: string): string {
  return name.split(/[·、]/)[0] || name;
}

function metroCity(base: Baseline): boolean {
  return (!base.sinking || base.strong) && base.tier <= 2;
}

function fallbackFlavor(base: Baseline): Flavor {
  const core = coreName(base.name);
  const district = base.district.replace(/(新区|自治县|街道|区|县|市|旗)$/u, "") || base.district;
  const metro = metroCity(base);
  return {
    streets: [`${core}步行街`, `${district}路`, "主街", "商场中岛"],
    malls: [base.circleType === "核心购物中心" ? base.name : `${district}综合体`],
    offices: base.circleType === "写字楼商圈" ? [`${core}甲级写字楼`, `${core}普通写字楼`] : [`${district}商务楼`],
    homes: [`${district}花园`, `${district}府`, `${core}小区`],
    schools: base.circleType === "大学城" ? [base.name] : [`${district}中学`],
    stops: metro
      ? [
          { name: `${core}站 A 口`, kind: "地铁站出入口" },
          { name: `${district}路站`, kind: "地铁站出入口" },
        ]
      : [
          { name: `${core}公交枢纽`, kind: "公交枢纽" },
          { name: `${district}客运站`, kind: "公交枢纽" },
        ],
    cafes: [`${core}咖啡`, `${district}茶饮`],
    clothes: [`${core}女装`, `${district}服饰`],
  };
}

function useFlavor(base: Baseline): Flavor {
  return FLAVOR[base.circleId ?? ""] ?? fallbackFlavor(base);
}

function bandAt(base: Baseline, index: number): PriceBandId {
  const sensitive = base.circleType === "大学城" || base.spending < 66;
  const luxury = base.spending >= 84 && !base.sinking;
  const pattern: PriceBandId[] = sensitive
    ? ["引流", "引流", "引流", "中端", "引流", "中端", "引流", "高端"]
    : luxury
      ? ["高端", "中端", "高端", "中端", "引流", "高端", "中端", "中端"]
      : ["中端", "引流", "中端", "高端", "引流", "中端", "中端", "引流"];
  return pattern[index % pattern.length];
}

function ticketFor(base: Baseline, band: PriceBandId, seed: string): number {
  const swing = hash(seed);
  const ratio = band === "引流" ? 0.38 + swing * 0.14 : band === "中端" ? 0.78 + swing * 0.16 : 1.2 + swing * 0.35;
  return Math.max(49, Math.min(699, Math.round(base.recommendedTicket * ratio)));
}

function dealFor(band: PriceBandId, distance: number, seed: string): DealHeat {
  if (band === "引流" && distance < 800) return "内卷";
  if (band === "引流") return "有活动";
  if (band === "中端" && hash(seed) > 0.55) return "有活动";
  return "平稳";
}

function competitorNote(band: PriceBandId): string {
  if (band === "引流") return "团购价压得低。先记最低价和在座人数，不要被门头装修带跑。";
  if (band === "高端") return "预约为主，团购少。若本店也想做这个带，先看它周末是否坐满。";
  return "做日常款和会员，客单和本商圈接近，是最直接的对手。";
}

const BEAUTY_NOTES: Record<string, string> = {
  美容: "女性会在这里停留。美甲可以接它的候客，先看周末是否排队。",
  美发: "到店频次高，适合互导。不要正门对正门硬抢同一拨人。",
  皮肤管理: "客单高、决策慢。旁边的美甲更适合做护理后的搭配款。",
  女装: "试衣前后是顺手单。看的是年轻款，不是只剩大妈装的档口。",
  咖啡茶饮: "茶饮能把人留在街上。铺位最好在它去商场的必经一侧。",
};

const ANCHOR_NOTES: Record<string, string> = {
  购物中心: "客流基本盘。先问这一层的年轻女性比例，超市层不要算进美甲客。",
  甲级写字楼: "午休和晚七点才有人下来。没有女性配套的大堂，不要当自然客。",
  普通写字楼: "办公客要靠预约。先看食堂和出入口，不要开进园区深处。",
  住宅小区: "复购从出入口来，不是从围墙外的车流来。先看晚间回家的人。",
  高校: "学期中有客，寒暑假会淡。价格带要诚实，不要套商场客单。",
  中学: "放学时段有年轻客，但不是美甲的基本盘。不要为了学校单独选址。",
  地铁站出入口: "出入口大约 200 米内才接得到人。从闸机走到铺位要自己走一遍。",
  公交枢纽: "主街和县城的基本盘。看下车方向，不要只看站牌上的线路数。",
  停车场: "有车客会在意。商场店问清停车券，街铺看门口能不能短停。",
};

function push(list: SurroundPoi[], poi: Omit<SurroundPoi, "layer" | "minutes" | "origin"> & { origin?: "sample" | "amap" }) {
  list.push({
    ...poi,
    layer: layerOf(poi.group),
    minutes: walkMinutes(poi.distance),
    origin: poi.origin ?? "sample",
  });
}

function ringDistance(seed: string, index: number, total: number, edge: "near" | "mid" | "far"): number {
  const swing = hash(`${seed}|d|${index}|${total}`);
  if (edge === "near") return Math.round(80 + swing * 390);
  if (edge === "mid") return Math.round(520 + swing * 450);
  return Math.round(1100 + swing * 1650);
}

function spread(index: number, total: number): "near" | "mid" | "far" {
  const slot = total <= 1 ? 0 : index / total;
  if (slot < 0.45) return "near";
  if (slot < 0.78) return "mid";
  return "far";
}

export function buildSample(base: Baseline): SurroundReport {
  const taste = useFlavor(base);
  const seed = `${base.circleId ?? base.id}|${base.district}|${base.name}`;
  const used = new Set<string>();
  const pois: SurroundPoi[] = [];
  const unique = (name: string) => {
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
    let index = 2;
    while (used.has(`${name}${index}`)) index += 1;
    const next = `${name}${index}`;
    used.add(next);
    return next;
  };
  const angle = (key: string) => Math.round((hash(`${seed}|a|${key}`) * 360) % 360);
  const count = Math.max(2, Math.min(12, base.competitors));
  const brands: Record<PriceBandId, string[]> = {
    引流: ["快甲社", "甲上特惠", "穿戴甲社", "学生美甲", "指尖快闪"],
    中端: ["本甲", "日式美甲", "指间", "甲艺社", "美甲美睫"],
    高端: ["私甲", "甲邸", "定制甲室", "沙龙美甲", "预约甲室"],
  };
  for (let index = 0; index < count; index += 1) {
    const band = bandAt(base, index);
    const street = taste.streets[index % taste.streets.length];
    const brand = brands[band][Math.floor(hash(`${seed}|b|${index}`) * brands[band].length)];
    const subtype = band === "引流" && index % 3 === 2 ? "穿戴甲" : index % 4 === 1 ? "美甲美睫" : "美甲";
    const distance = ringDistance(seed, index, count, spread(index, count));
    const name = unique(`${street} · ${brand}`);
    push(pois, {
      id: `sample-nail-${index}`,
      name,
      group: "competitor",
      subtype,
      distance,
      angle: angle(`nail-${index}`),
      ticket: ticketFor(base, band, `${seed}|t|${index}`),
      band,
      deal: dealFor(band, distance, `${seed}|deal|${index}`),
      note: competitorNote(band),
    });
  }

  const beautyPlan = [
    ["美容", taste.streets[0]],
    ["美发", taste.streets[1] ?? taste.streets[0]],
    ["皮肤管理", taste.malls[0]],
    ["女装", taste.clothes[0]],
    ["咖啡茶饮", taste.cafes[0]],
    ["美发", taste.streets[2] ?? taste.streets[0]],
    ["咖啡茶饮", taste.cafes[1] ?? taste.cafes[0]],
  ].slice(0, base.beauty >= 80 ? 7 : 5);
  beautyPlan.forEach(([subtype, place], index) => {
    const distance = ringDistance(`${seed}|beauty`, index, beautyPlan.length, spread(index, beautyPlan.length));
    push(pois, {
      id: `sample-beauty-${index}`,
      name: unique(subtype === "女装" || subtype === "咖啡茶饮" ? place : `${place} · ${subtype}`),
      group: "beauty",
      subtype,
      distance,
      angle: angle(`beauty-${index}`),
      note: BEAUTY_NOTES[subtype] ?? "女性消费点，先看它能不能把目标客留在这一侧。",
    });
  });

  taste.malls.slice(0, 2).forEach((name, index) => {
    push(pois, {
      id: `sample-mall-${index}`,
      name: unique(name),
      group: "mall",
      subtype: "购物中心",
      distance: index === 0 && base.circleType === "核心购物中心" ? 90 + Math.round(hash(`${seed}|mall`) * 80) : 400 + index * 380,
      angle: angle(`mall-${index}`),
      note: ANCHOR_NOTES["购物中心"],
    });
  });
  taste.offices.slice(0, base.circleType === "写字楼商圈" ? 2 : 1).forEach((name, index) => {
    const subtype = base.spending >= 85 && base.tier <= 2 && index === 0 ? "甲级写字楼" : "普通写字楼";
    push(pois, {
      id: `sample-office-${index}`,
      name: unique(name),
      group: "mall",
      subtype,
      distance: 220 + Math.round(hash(`${seed}|office|${index}`) * 900),
      angle: angle(`office-${index}`),
      note: ANCHOR_NOTES[subtype],
    });
  });
  taste.homes.slice(0, 2).forEach((name, index) => {
    push(pois, {
      id: `sample-home-${index}`,
      name: unique(name),
      group: "community",
      subtype: "住宅小区",
      distance: 280 + Math.round(hash(`${seed}|home|${index}`) * (base.circleType === "社区商业" ? 500 : 1400)),
      angle: angle(`home-${index}`),
      note: ANCHOR_NOTES["住宅小区"],
    });
  });
  const schools = base.circleType === "大学城" ? taste.schools.slice(0, 2) : taste.schools.slice(0, base.tier <= 3 ? 1 : 0);
  schools.forEach((name, index) => {
    if (!name) return;
    push(pois, {
      id: `sample-school-${index}`,
      name: unique(name),
      group: "community",
      subtype: /大学|学院/.test(name) ? "高校" : "中学",
      distance: base.circleType === "大学城" ? 160 + index * 220 : 1600 + Math.round(hash(`${seed}|school`) * 900),
      angle: angle(`school-${index}`),
      note: ANCHOR_NOTES[/大学|学院/.test(name) ? "高校" : "中学"],
    });
  });
  taste.stops.slice(0, 3).forEach((stop, index) => {
    push(pois, {
      id: `sample-stop-${index}`,
      name: unique(stop.name),
      group: "transit",
      subtype: stop.kind,
      distance: base.carrier >= 85 ? 80 + index * 140 : 220 + index * 260,
      angle: angle(`stop-${index}`),
      note: ANCHOR_NOTES[stop.kind],
    });
  });
  push(pois, {
    id: "sample-parking",
    name: unique(`${coreName(base.name)}停车场`),
    group: "transit",
    subtype: "停车场",
    distance: 160 + Math.round(hash(`${seed}|park`) * 420),
    angle: angle("parking"),
    note: ANCHOR_NOTES["停车场"],
  });

  const kept = pois.filter((item) => item.distance <= 3000);
  return {
    source: "sample",
    center: base.name,
    note: "这一圈是示例分布，店名按这个商圈的街道和业态结构生成，不是实地普查。距离是直线，按 83 米/分钟折成步行时间，路网绕行会更久。客单价和团购内卷度是模型标签，签约前用美团核对。",
    pois: kept,
    heat: siteHeat(base),
    context: { spending: base.spending, sinking: base.sinking, circleType: base.circleType, female: base.female },
  };
}
