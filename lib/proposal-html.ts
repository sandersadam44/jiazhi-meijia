import { CHECKS } from "./checklist";
import { diagnose } from "./diagnosis";
import { assumptionLines, quoteDraft, uncalculated, type DealDraft } from "./quote";
import type { SurroundReport } from "./surround-view";

function esc(value: string): string {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char);
}

function money(value: number | null, missing: string): string {
  return value === null ? uncalculated(missing) : `${value.toLocaleString("zh-CN")} 元`;
}

export function customerProposalHtml(input: {
  place: string;
  circle: string;
  address: string;
  floor: string;
  draft: DealDraft;
  surround: SurroundReport | null;
  checks: Record<string, boolean>;
}): string {
  const quote = quoteDraft(input.draft);
  const diagnosis = diagnose(input.surround);
  const today = new Date();
  const stamp = `${today.getFullYear()}-${`${today.getMonth() + 1}`.padStart(2, "0")}-${`${today.getDate()}`.padStart(2, "0")}`;
  const checked = CHECKS.map(
    (item) => `<li>${input.checks[item.id] ? "已核" : "未核"} · ${esc(item.title)}</li>`,
  ).join("");
  const slow = quote.slowProfit === null ? uncalculated("参考月营收") : `${quote.slowProfit.toLocaleString("zh-CN")} 元`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PandaJOJO热门商圈选址 · 客户提案</title>
<style>
  body { margin: 0; background: #f6f1ea; color: #1c1714; font-family: "PingFang SC", "Noto Sans SC", sans-serif; }
  main { width: min(720px, calc(100% - 32px)); margin: 0 auto; padding: 48px 0 72px; }
  h1 { font-weight: 500; letter-spacing: 0.14em; font-size: 28px; margin: 0 0 8px; }
  p { line-height: 1.6; }
  .mark { font-size: 11px; letter-spacing: 0.04em; color: #8d6840; margin-left: 4px; }
  .hero { font-size: 42px; margin: 18px 0 6px; letter-spacing: 0.08em; }
  section { margin-top: 28px; }
  li { margin: 6px 0; }
</style>
</head>
<body>
<main>
  <p>Panda JOJO</p>
  <h1>热门商圈选址提案</h1>
  <p>${esc(input.place)} · ${esc([input.circle, input.address, input.floor].filter(Boolean).join(" "))}</p>
  <p>生成日期 ${stamp}。只收录当次已核实的数字，不写未核实的门店总数，也不承诺回本。</p>
  <p class="hero">${esc(quote.verdict)}</p>
  <p>${esc(quote.verdictNote)}</p>
  <section>
    <h2>三件事</h2>
    <p>保本月营收 ${money(quote.breakEvenRevenue, "月租")}<span class="mark">【估】模型公式</span></p>
    <p>房租占比 ${quote.rentRatio === null ? uncalculated("参考月营收") : `${Math.round(quote.rentRatio * 1000) / 10}%`}<span class="mark">【估】模型公式</span>，健康线 10%。</p>
    <p>淡季营收 −30% 后的扣水电净利润 ${slow}<span class="mark">【估】模型公式</span></p>
  </section>
  <section>
    <h2>楼宇底盘</h2>
    <p>${esc(diagnosis.measured ? diagnosis.headline : "未获取高德实测数据")}<span class="mark">${diagnosis.measured ? "【机】高德实测" : ""}</span></p>
  </section>
  <section>
    <h2>经营留存</h2>
    <p>经营成本率 ${Math.round(quote.variableRate * 1000) / 10}%，扣点后留存 ${Math.round(quote.contributionRate * 1000) / 10}%。<span class="mark">【估】模型公式</span></p>
    <p>日保本单量 ${quote.dailyBreakEven === null ? uncalculated("客单价") : `${quote.dailyBreakEven} 单`}<span class="mark">【估】模型公式</span></p>
    <p>品牌抽点与店长分润不在这份客户提案里拆开。</p>
  </section>
  <section>
    <h2>楼上店过关清单</h2>
    <ul>${checked}</ul>
  </section>
</main>
</body>
</html>`;
}

export function downloadProposal(filename: string, html: string): void {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
