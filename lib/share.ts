import { CHECKS } from "./checklist";
import { diagnose } from "./diagnosis";
import { judgeField } from "./field";
import { paybackLabel, percent, yuan } from "./format";
import type { DealDraft, Quote } from "./quote";
import type { SurroundReport } from "./surround-view";
import type { EvalInput } from "./types";

function stamp(): string {
  const now = new Date();
  const pad = (value: number) => `${value}`.padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function facts(draft: DealDraft): EvalInput {
  const price = (raw: string) => {
    const value = Number(raw);
    return raw.trim() && Number.isFinite(value) ? value : undefined;
  };
  return {
    shopType: "写字楼工作室",
    area: 28,
    rent: Number(draft.rent) || 0,
    ticket: Number(draft.ticket) || 0,
    techs: 1,
    investment: 1,
    price1: price(draft.price1),
    price2: price(draft.price2),
    price3: price(draft.price3),
    volumeBand: draft.volumeBand,
    nearbyStudios: draft.nearby.trim() ? Number(draft.nearby) : undefined,
  };
}

export function customerMarkdown(input: {
  place: string;
  circle: string;
  address: string;
  floor: string;
  draft: DealDraft;
  quote: Quote;
  surround: SurroundReport | null;
  checks: Record<string, boolean>;
}): string {
  const diagnosis = diagnose(input.surround);
  const field = judgeField(facts(input.draft));
  const quote = input.quote;
  const lines = [
    `# PandaJOJO热门商圈选址 · ${input.place}`,
    "",
    `- 生成日期：${stamp()}`,
    `- 点位：${[input.circle, input.address, input.floor].filter(Boolean).join(" · ") || "未填写楼宇"}`,
    "- 本页只展示已获取的数据和财务公式，不承诺回本，也不写未核实的门店总数。",
    "",
    "## 结论",
    "",
    `- 状态：${quote.verdict}`,
    `- ${quote.verdictNote}`,
    `- 保本月营收（月租 ÷ 贡献率，最保守按 25%）：${quote.breakEvenRevenue === null ? "待填月租" : `${yuan(quote.breakEvenRevenue)} 元`} · 来源：财务公式`,
    `- 房租占已填营收：${quote.rentRatio === null ? "待补客单价、人数、单量和营业天数" : percent(quote.rentRatio)} · 健康线 10% · 来源：财务公式`,
    `- 淡季 −30% 后扣水电净利润：${quote.slowProfit === null ? "待补营收条件" : `${yuan(quote.slowProfit)} 元`} · 来源：财务公式`,
    "",
    "## 楼宇生态与可达性",
    "",
    diagnosis.measured
      ? `- ${diagnosis.headline} · 来源：高德实测`
      : "- 未获取高德实测数据。不展示周边门店，也不估算数量。",
    "",
    "## 同行盘口",
    "",
    ...field.lines.map((line) => `- ${line} · 来源：顾问实录`),
    "",
    "## 客户关心的账",
    "",
    `- 经营成本率：${percent(quote.variableRate)} · 扣点后留存（未扣房租、水电）：${percent(quote.contributionRate)} · 来源：财务公式`,
    `- 日保本单量：${quote.dailyBreakEven === null ? "待填客单价" : `${quote.dailyBreakEven} 单`} · 来源：财务公式`,
    `- 静态回本：${quote.paybackMonths === null ? "未填初始投入或还不能计算利润，不承诺回本" : paybackLabel(quote.paybackMonths)} · 来源：财务公式`,
  ];
  if (quote.streetRent !== null && quote.rent !== null) {
    lines.push(
      `- 楼上月租 ${yuan(quote.rent)} 元，街边底商报价 ${yuan(quote.streetRent)} 元。街边数字来自顾问实录，不是估算。`,
    );
  }
  lines.push("", "## Panda JOJO 楼上店落地过关", "");
  for (const item of CHECKS) {
    lines.push(`- [${input.checks[item.id] ? "x" : " "}] ${item.title}`);
  }
  lines.push("");
  return lines.join("\n");
}
