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
    `# 甲址选址简报 · ${place}`,
    "",
    `- 生成时间：${stamp}`,
    `- 数据口径：${input.meta.amapConfigured ? "高德优先，失败回退示例数据" : "示例数据模式"}。公开商圈名来自 Luoyun / 46319943/BusinessDistrict（Apache-2.0）。评分、竞品和租金是估算，不是实测。`,
    `- 城市能级：${input.list.place.tierLabel}`,
    "",
  ];
  if (input.list.hint) {
    lines.push(`> ${input.list.hint.title}`, `> ${input.list.hint.body}`, "");
  }
  lines.push("## 热门商圈", "");
  lines.push("| 商圈 | 评分 | 评级 | 类型 | 竞品 | 参考月租 | 参考月净利 | 建议 |");
  lines.push("| --- | ---: | --- | --- | ---: | --- | ---: | --- |");
  for (const circle of input.list.circles) {
    lines.push(
      `| ${circle.name} | ${circle.score} | ${circle.grade} | ${circle.type} | ${circle.competitors} | ${yuan(circle.rentMin)}–${yuan(circle.rentMax)} | ${wanYuan(circle.profit)} | ${circle.advice} |`,
    );
  }
  lines.push("", "## 候选点位对比", "");
  if (input.spots.length === 0) {
    lines.push("还没有保存对比点位。", "");
  } else {
    lines.push("| 点位 | 总分 | 月租 | 日保本 | 占产能 | 月净利 | 回本 | 结论 |");
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |");
    for (const spot of input.spots) {
      const eco = spot.result.economics;
      lines.push(
        `| ${spot.label} | ${spot.result.score} | ${yuan(spot.inputs.rent)} | ${eco.dailyBreakEven} 单 | ${percent(eco.capacityLoad)} | ${wanYuan(eco.expectedProfit)} | ${paybackLabel(eco.paybackMonths)} | ${spot.result.grade} |`,
      );
    }
    lines.push("");
    for (const spot of input.spots) {
      lines.push(`### ${spot.label}`, "");
      lines.push(`- 位置：${placeLine(spot.place.province, spot.place.city, spot.place.district)}`);
      lines.push(`- 铺位：${spot.inputs.shopType}，${spot.inputs.area}㎡，${spot.inputs.techs} 位技师，客单 ${spot.inputs.ticket} 元`);
      lines.push(`- 初始投入：${spot.inputs.investment} 万元`);
      lines.push(`- 建议极限月租：${yuan(spot.result.economics.suggestedMaxRent)} 元`);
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
  lines.push("评分权重：女性目标客群密度 25%，美业与时尚聚集度 20%，美甲竞品格局 20%，商业载体与交通 15%，消费力匹配度 10%，租金性价比 10%。");
  lines.push("保本按 26 个营业日、耗材 10%、技师提成 30%、底薪 2500 元/人估算。租金和客流都是模型参考，签约前以实报价和实地踩点为准。");
  lines.push("");
  return lines.join("\n");
}
