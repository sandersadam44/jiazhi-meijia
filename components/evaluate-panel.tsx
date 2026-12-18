import { useState } from "react";
import { SurroundBoard } from "./surround-board";
import { judgeField, VOLUME_BANDS } from "../lib/field";
import type { SurroundReport } from "../lib/surround-view";
import { paybackLabel, percent, wanYuan, yuan } from "../lib/format";
import { COST_DEFAULTS } from "../lib/model";
import { SHOP_TYPES, type Baseline, type EvalInput, type EvalResult, type ShopType } from "../lib/types";

export function EvaluatePanel({
  baseline,
  inputs,
  result,
  error,
  hint,
  surround,
  surroundLoading,
  onChange,
  onSave,
  onReset,
}: {
  baseline: Baseline;
  inputs: EvalInput;
  result: EvalResult | null;
  error: string | null;
  hint: string | null;
  surround?: SurroundReport | null;
  surroundLoading?: boolean;
  onChange: (next: EvalInput) => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const patch = (partial: Partial<EvalInput>) => onChange({ ...inputs, ...partial });
  return (
    <section className="eval-layout" aria-label="测点位">
      <form
        className="panel"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <h2>测这个铺</h2>
        <p className="quiet">
          当前样本：{baseline.name} · {baseline.circleType}
          {baseline.note ? `。${baseline.note}` : ""}
        </p>
        {hint ? (
          <aside className="banner" style={{ marginTop: 10 }}>
            <strong>县城测算提醒</strong>
            <p>{hint}</p>
          </aside>
        ) : null}
        <div className="field-grid" style={{ marginTop: 12 }}>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            具体地址 / 商场
            <input
              value={inputs.address ?? ""}
              onChange={(event) => patch({ address: event.target.value.slice(0, 80) })}
              placeholder="例如湖滨银泰 1 楼边厅"
            />
          </label>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            铺位类型
            <div className="seg">
              {SHOP_TYPES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={inputs.shopType === item ? "active" : ""}
                  onClick={() => patch({ shopType: item as ShopType })}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <Stepper label="面积（㎡）" value={inputs.area} min={8} max={200} step={1} onChange={(area) => patch({ area })} />
          <NumberField label="月租金（元，800–5000）" value={inputs.rent} onChange={(rent) => patch({ rent })} />
          <NumberField label="目标客单价（元）" value={inputs.ticket} onChange={(ticket) => patch({ ticket })} />
          <Stepper label="美甲师人数" value={inputs.techs} min={1} max={20} step={1} onChange={(techs) => patch({ techs })} />
          <Stepper
            label="每人每天单量（4–6）"
            value={inputs.ordersPerTech ?? 5}
            min={4}
            max={6}
            step={1}
            onChange={(ordersPerTech) => patch({ ordersPerTech })}
          />
          <NumberField label="初始总投入（万元）" value={inputs.investment} onChange={(investment) => patch({ investment })} />
        </div>
        <CostRates inputs={inputs} onChange={patch} />
        <FieldEntry inputs={inputs} onChange={patch} />
        {error ? <p className="deal bad">{error}</p> : null}
        <div className="actions">
          <button className="ghost" type="button" onClick={onReset}>
            按商圈参考重填
          </button>
          <button className="primary" type="submit" disabled={!result}>
            保存至对比
          </button>
        </div>
      </form>
      <div className="panel">
        {result ? (
          <>
            <div className="section-head">
              <div>
                <h2>单店经营账</h2>
                <p>{result.advice}</p>
              </div>
            </div>
            {result.warnings.length > 0 ? (
              <ul className="alerts">
                {result.warnings.map((item) => (
                  <li key={item.title} className={item.level}>
                    <strong>{item.level === "red" ? "红线 · " : "关注 · "}{item.title}</strong>
                    {item.detail}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="ok-line">当前条件没有触发红线。还是建议把踩点清单做完再交定金。</div>
            )}
            <FieldReadout inputs={inputs} />
            <h3 style={{ margin: "14px 0 8px" }}>保本、利润与淡季</h3>
            <p className="quiet">
              最保守口径：变动扣点 {percent(result.economics.variableRate)}，贡献率 {percent(result.economics.contributionRate)}。房租占营收 10% 时，不含水电毛利率基准是 {percent(result.economics.benchmarkMarginExUtility)}。当前不含水电毛利率 {percent(result.economics.grossMarginExUtility)}。
            </p>
            <div className="stat-grid">
              <Stat label="含预估水电保本营业额" value={`${yuan(result.economics.breakEvenRevenue)} 元`} />
              <Stat label="不含水电保本营业额" value={`${yuan(result.economics.breakEvenRevenueExUtility)} 元`} />
              <Stat label="日保本（含水电，÷30）" value={`${result.economics.dailyBreakEven} 单`} bad={result.economics.capacityLoad > 0.7} />
              <Stat label="日保本（不含水电）" value={`${result.economics.dailyBreakEvenExUtility} 单`} />
              <Stat label="建议极限月租" value={`${yuan(result.economics.suggestedMaxRent)} 元`} />
              <Stat label="房租占营收" value={percent(result.economics.rentRatio)} bad={result.economics.rentRatio > 0.1} />
              <Stat
                label="不含水电毛利"
                value={wanYuan(result.economics.grossProfitExUtility)}
                bad={result.economics.grossProfitExUtility <= 0}
                good={result.economics.grossProfitExUtility > 0}
              />
              <Stat
                label="扣水电后月净利"
                value={wanYuan(result.economics.expectedProfit)}
                bad={result.economics.expectedProfit <= 0}
                good={result.economics.expectedProfit > 0}
              />
              <Stat label="回本（不含水电）" value={paybackLabel(result.economics.paybackMonthsExUtility)} />
              <Stat label="回本（扣水电后）" value={paybackLabel(result.economics.paybackMonths)} bad={result.economics.paybackMonths === null || result.economics.paybackMonths > 18} />
              <Stat label="占工位产能" value={percent(result.economics.capacityLoad)} bad={result.economics.capacityLoad > 0.7} />
              <Stat
                label="淡季降 30% 后净利"
                value={wanYuan(result.economics.slowProfit)}
                bad={result.economics.slowLoss}
                good={!result.economics.slowLoss}
              />
            </div>
            <table className="cost-table">
              <tbody>
                {result.economics.lines.map((line) => (
                  <tr key={line.key}>
                    <td>{line.label}</td>
                    <td className="num">{percent(line.rate)}</td>
                    <td className="num">{yuan(line.amount)} 元</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="split">
              月营收 {yuan(result.economics.expectedRevenue)} 元 = {inputs.techs} 人 × 每天 {result.economics.ordersPerTech} 单 × {result.economics.openDays} 个营业日 × 客单。这是工位假设，不是客流。日保本按 {result.economics.calendarDays} 天摊。水电 {yuan(result.economics.utilities)} 元另计。淡季按单量打七折，月营收变成 {yuan(result.economics.slowRevenue)} 元。
            </p>
            <details>
              <summary>计算口径</summary>
              <ul>
                {result.assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
          </>
        ) : (
          <div className="empty">把面积、租金、客单价、人数和投入填成有效数字后，这里会算出经营账。</div>
        )}
      </div>
      <div className="surround-span">
        <SurroundBoard report={surround} loading={surroundLoading} />
      </div>
    </section>
  );
}

function FieldEntry({ inputs, onChange }: { inputs: EvalInput; onChange: (partial: Partial<EvalInput>) => void }) {
  return (
    <details className="cost-box">
      <summary>美团/抖音实况（约 30 秒，不填就不下竞品结论）</summary>
      <p className="quiet">只填你刚在 App 里看到的数字。空着就保持「待录入」。</p>
      <div className="field-grid">
        <NumberField label="头部店 1 主推价" value={inputs.price1 ?? Number.NaN} onChange={(price1) => onChange({ price1 })} />
        <NumberField label="头部店 2 主推价" value={inputs.price2 ?? Number.NaN} onChange={(price2) => onChange({ price2 })} />
        <NumberField label="头部店 3 主推价" value={inputs.price3 ?? Number.NaN} onChange={(price3) => onChange({ price3 })} />
        <Stepper
          label="同楼或 500 米内工作室数"
          value={inputs.nearbyStudios ?? 0}
          min={0}
          max={30}
          step={1}
          onChange={(nearbyStudios) => onChange({ nearbyStudios })}
        />
      </div>
      <div className="types" role="group" aria-label="头部店销量区间">
        <button type="button" className={!inputs.volumeBand ? "type-chip active" : "type-chip"} onClick={() => onChange({ volumeBand: "" })}>
          未看销量
        </button>
        {VOLUME_BANDS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={inputs.volumeBand === item.id ? "type-chip active" : "type-chip"}
            onClick={() => onChange({ volumeBand: item.id })}
          >
            {item.label}
          </button>
        ))}
      </div>
    </details>
  );
}

function FieldReadout({ inputs }: { inputs: EvalInput }) {
  const judgement = judgeField(inputs);
  return (
    <div className={judgement.ready ? "ok-line" : "banner"}>
      <strong>{judgement.ready ? "按你录入的实况" : "线上实况"}</strong>
      {judgement.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function CostRates({ inputs, onChange }: { inputs: EvalInput; onChange: (partial: Partial<EvalInput>) => void }) {
  const costs = {
    commissionRate: inputs.commissionRate ?? COST_DEFAULTS.commissionRate,
    platformRate: inputs.platformRate ?? COST_DEFAULTS.platformRate,
    brandRate: inputs.brandRate ?? COST_DEFAULTS.brandRate,
    materialRate: inputs.materialRate ?? COST_DEFAULTS.materialRate,
    managerRate: inputs.managerRate ?? COST_DEFAULTS.managerRate,
    utilities: inputs.utilities ?? COST_DEFAULTS.utilities,
  };
  return (
    <details className="cost-box">
      <summary>成本比例参数（按营业额%，默认最保守 50 / 7 / 10 / 3 / 5）</summary>
      <p className="quiet">品牌方抽点可在 5%–10%，耗材可在 2.5%–3%，店长及杂项可在 0%–10%。水电物业是每月固定金额。</p>
      <div className="field-grid">
        <RateField label="美甲师提成 %" value={costs.commissionRate} min={40} max={60} step={1} onChange={(commissionRate) => onChange({ commissionRate })} />
        <RateField label="平台综合抽点 %" value={costs.platformRate} min={5} max={12} step={1} onChange={(platformRate) => onChange({ platformRate })} />
        <RateField label="品牌方抽点 %" value={costs.brandRate} min={5} max={10} step={1} onChange={(brandRate) => onChange({ brandRate })} />
        <RateField label="耗材损耗 %" value={costs.materialRate} min={2.5} max={3} step={0.1} onChange={(materialRate) => onChange({ materialRate })} />
        <RateField label="店长分润及杂项 %" value={costs.managerRate} min={0} max={10} step={1} onChange={(managerRate) => onChange({ managerRate })} />
        <NumberField label="月水电物业（元）" value={costs.utilities} onChange={(utilities) => onChange({ utilities })} />
      </div>
    </details>
  );
}

function RateField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (rate: number) => void;
}) {
  const shown = Math.round(value * 1000) / 10;
  return (
    <label className="field">
      {label}
      <input
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        type="number"
        value={Number.isFinite(shown) ? String(shown) : ""}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (!Number.isFinite(next)) return;
          onChange(Math.min(max, Math.max(min, next)) / 100);
        }}
      />
    </label>
  );
}

function Stat({ label, value, bad, good }: { label: string; value: string; bad?: boolean; good?: boolean }) {
  return (
    <div className={`stat ${bad ? "bad" : ""} ${good ? "ok" : ""}`}>
      <span>{label}</span>
      <b className="num">{value}</b>
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (Number.isFinite(value) ? String(value) : "");
  return (
    <label className="field">
      {label}
      <input
        inputMode="decimal"
        value={shown}
        onBlur={() => setDraft(null)}
        onChange={(event) => {
          const raw = event.target.value.replace(/[^\d.]/g, "");
          const [whole, ...rest] = raw.split(".");
          const text = rest.length === 0 ? whole : `${whole}.${rest.join("").slice(0, 2)}`;
          setDraft(text);
          if (text === "" || text === ".") onChange(Number.NaN);
          else onChange(Number(text));
        }}
      />
    </label>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field">
      {label}
      <span className="stepper">
        <button type="button" aria-label={`减少${label}`} onClick={() => onChange(Math.max(min, Math.round((value - step) * 10) / 10))}>
          −
        </button>
        <input
          inputMode="decimal"
          value={Number.isFinite(value) ? String(value) : ""}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) onChange(next);
          }}
        />
        <button type="button" aria-label={`增加${label}`} onClick={() => onChange(Math.min(max, Math.round((value + step) * 10) / 10))}>
          +
        </button>
      </span>
    </label>
  );
}
