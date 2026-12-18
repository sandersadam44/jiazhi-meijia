import { useState } from "react";
import { Radar, ScoreBars } from "./charts";
import { SurroundBoard } from "./surround-board";
import type { SurroundReport } from "../lib/surround-view";
import { gradeClass, paybackLabel, percent, wanYuan, yuan } from "../lib/format";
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
          <NumberField label="月租金（元）" value={inputs.rent} onChange={(rent) => patch({ rent })} />
          <NumberField label="目标客单价（元）" value={inputs.ticket} onChange={(ticket) => patch({ ticket })} />
          <Stepper label="美甲师人数" value={inputs.techs} min={1} max={20} step={1} onChange={(techs) => patch({ techs })} />
          <NumberField label="初始总投入（万元）" value={inputs.investment} onChange={(investment) => patch({ investment })} />
        </div>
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
                <h2 className="num">
                  选址 {result.score} 分 · <span className={gradeClass(result.grade)}>{result.grade}</span>
                </h2>
                <p>{result.advice}</p>
                <p className="quiet">六维分、竞品和租金口径是估算，不是实测。</p>
                {result.warnings.some((item) => item.level === "red") ? (
                  <p className="quiet">选址分看客群和位置。红线单独判断这笔租金和人手能不能做。</p>
                ) : null}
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
            <h3 style={{ margin: "8px 0" }}>美甲店六维</h3>
            <Radar dimensions={result.dimensions} />
            <ScoreBars dimensions={result.dimensions} />
            <h3 style={{ margin: "14px 0 8px" }}>保本与回本</h3>
            <div className="stat-grid">
              <Stat label="月固定成本" value={`${yuan(result.economics.fixed)} 元`} />
              <Stat label="日保本单数" value={`${result.economics.dailyBreakEven} 单`} bad={result.economics.capacityLoad > 0.7} />
              <Stat label="占工位产能" value={percent(result.economics.capacityLoad)} bad={result.economics.capacityLoad > 0.7} />
              <Stat label="建议极限月租" value={`${yuan(result.economics.suggestedMaxRent)} 元`} />
              <Stat
                label="预估月净利润"
                value={wanYuan(result.economics.expectedProfit)}
                bad={result.economics.expectedProfit <= 0}
                good={result.economics.expectedProfit > 0}
              />
              <Stat label="静态回本" value={paybackLabel(result.economics.paybackMonths)} bad={result.economics.paybackMonths === null || result.economics.paybackMonths > 18} />
            </div>
            <p className="split">
              固定成本拆开：租金 {yuan(result.economics.fixedBreakdown.rent)}，底薪 {yuan(result.economics.fixedBreakdown.labor)}，物业能耗{" "}
              {yuan(result.economics.fixedBreakdown.property)}，其他 {yuan(result.economics.fixedBreakdown.other)}。单均贡献{" "}
              {yuan(result.economics.contributionPerOrder)} 元，日产能 {result.economics.dailyCapacity} 单，稳态上座{" "}
              {percent(result.economics.utilization)}。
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
          <div className="empty">把面积、租金、客单价、人数和投入填成有效数字后，这里会即时算出六维和保本。</div>
        )}
      </div>
      <div className="surround-span">
        <SurroundBoard report={surround} loading={surroundLoading} />
      </div>
    </section>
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
