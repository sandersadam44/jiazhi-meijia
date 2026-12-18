import { CHECKS } from "./checklist";
import { paybackLabel, percent, wanYuan, yuan } from "./format";
import type { CircleListPayload, MetaPayload, PersistedState, SavedSpot } from "./types";

function placeLine(province: string, city: string, district: string): string {
  const cityName = city === "市辖区" ? "" : city;
  return [province, cityName, district].filter(Boolean).join(" ");
}

export function buildReport(input: {
  meta: MetaPayload;
  list: CircleListPayload;
  spots: SavedSpot[];
  checks: PersistedState["checks"];
  notes: PersistedState["notes"];
  activeId?: string;
}): string {
  const now = new Date();
  const stamp = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, "0")}-${`${now.getDate()}`.padStart(2, "0")} ${`${now.getHours()}`.padStart(2, "0")}:${`${now.getMinutes()}`.padStart(2, "0")}`;
  const place = placeLine(input.list.place.province, input.list.place.city, input.list.place.district);
  const lines: string[] = [
    `# PandaJOJO热门商圈选址 · ${place}`,
    "",
    `- 生成时间：${stamp}`,
    `- 数据口径：${input.meta.amapConfigured ? "已配置高德，周边点只展示高德返回的名称和直线距离" : "未接通高德实测，只列公开商圈名录，不编造门店和画像"}。名录来自 Luoyun / 46319943/BusinessDistrict（Apache-2.0）。经营账来自填写的租金、客单和工位假设。`,
    `- 城市能级：${input.list.place.tierLabel}`,
    "",
  ];
  if (input.list.hint) {
    lines.push(`> ${input.list.hint.title}`, `> ${input.list.hint.body}`, "");
  }
  lines.push("## 热门商圈", "");
  lines.push("| 商圈 | 来源 | 片区 | 锚点 |");
  lines.push("| --- | --- | --- | --- |");
  for (const circle of input.list.circles) {
    lines.push(`| ${circle.name} | ${circle.provenance} | ${circle.grain} | ${circle.anchor ?? "无"} |`);
  }
  lines.push("", "## 候选点位对比", "");
  if (input.spots.length === 0) {
    lines.push("还没有保存对比点位。", "");
  } else {
    lines.push("| 点位 | 月租 | 客单 | 日保本（含水电） | 扣水电后净利 | 淡季净利 | 回本 |");
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: | --- |");
    for (const spot of input.spots) {
      const eco = spot.result.economics;
      lines.push(
        `| ${spot.label} | ${yuan(spot.inputs.rent)} | ${yuan(spot.inputs.ticket)} | ${eco.dailyBreakEven} 单 | ${wanYuan(eco.expectedProfit)} | ${wanYuan(eco.slowProfit)} | ${paybackLabel(eco.paybackMonths)} |`,
      );
    }
    lines.push("");
    for (const spot of input.spots) {
      const eco = spot.result.economics;
      lines.push(`### ${spot.label}`, "");
      lines.push(`- 位置：${placeLine(spot.place.province, spot.place.city, spot.place.district)}`);
      lines.push(`- 铺位：${spot.inputs.shopType}，${spot.inputs.area}㎡，${spot.inputs.techs} 位技师，客单 ${spot.inputs.ticket} 元`);
      lines.push(`- 初始投入：${spot.inputs.investment} 万元`);
      lines.push(`- 成本比例：提成 ${percent(eco.commissionRate)}，平台 ${percent(eco.platformRate)}，品牌 ${percent(eco.brandRate)}，耗材 ${percent(eco.materialRate)}，店长及杂项 ${percent(eco.managerRate)}`);
      lines.push(`- 变动成本率 ${percent(eco.variableRate)}，贡献率 ${percent(eco.contributionRate)}。最保守基准是变动 75%、贡献 25%、房租占 10% 时不含水电毛利率 15%。`);
      lines.push(`- 预估月营收 ${yuan(eco.expectedRevenue)} 元。不含水电保本营业额 ${yuan(eco.breakEvenRevenueExUtility)} 元；含预估水电 ${yuan(eco.breakEvenRevenue)} 元。`);
      lines.push(`- 建议极限月租（营收的 10%）：${yuan(eco.suggestedMaxRent)} 元。当前房租占比 ${percent(eco.rentRatio)}。`);
      lines.push(`- 营业额拆解：`);
      for (const line of eco.lines) {
        lines.push(`  - ${line.label}：${percent(line.rate)}，${yuan(line.amount)} 元`);
      }
      lines.push(`- 经营建议：${spot.result.advice}`);
      if (spot.result.warnings.length > 0) {
        lines.push(`- 预警：${spot.result.warnings.map((item) => `${item.level === "red" ? "红线" : "关注"}·${item.title}`).join("；")}`);
      }
      const done = CHECKS.filter((item) => input.checks[spot.id]?.[item.id]).length;
      lines.push(`- 踩点进度：${done}/${CHECKS.length}`);
      const note = input.notes[spot.id]?._general?.trim();
      if (note) lines.push(`- 备注：${note}`);
      lines.push("");
    }
  }
  const focus = input.spots.find((spot) => spot.id === input.activeId) ?? input.spots[0];
  if (focus) {
    lines.push("## 踩点清单", "", `当前点位：${focus.label}`, "");
    for (const item of CHECKS) {
      const checked = input.checks[focus.id]?.[item.id] ? "x" : " ";
      const note = input.notes[focus.id]?.[item.id]?.trim();
      lines.push(`- [${checked}] ${item.period} · ${item.title}${note ? `（${note}）` : ""}`);
    }
    lines.push("");
  }
  lines.push("## 口径", "");
  lines.push("保本按营业额扣点：美甲师提成 50%，平台综合抽点 7%，品牌方抽点默认 10%（5%–10%），耗材默认 3%（2.5%–3%），店长分润及杂项默认 5%。最保守变动成本 75%，贡献率 25%。房租占营收 10% 时，不含水电毛利率 15%。水电物业另计。日保本 =（月租 + 月水电）÷ 贡献率 ÷ 30 ÷ 客单价。月营收 = 人数 × 每人每天单量 × 26 个营业日 × 客单，这是工位假设。淡季按单量下降 30% 再算一遍净利润。");
  lines.push("没有女性客群指数、客流热力或预估竞品客单。美团/抖音数字只来自报告里另行录入的实况；未录入则不下竞品结论。");
  lines.push("");
  return lines.join("\n");
}
