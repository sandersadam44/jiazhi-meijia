import { CHECKS, PERIODS, type Period } from "../lib/checklist";
import { paybackLabel, percent, wanYuan, yuan } from "../lib/format";
import type { SavedSpot } from "../lib/types";

export function ComparePanel({
  spots,
  checks,
  notes,
  activeId,
  period,
  sinking,
  onActive,
  onPeriod,
  onCheck,
  onNote,
  onGeneral,
  onRemove,
  onCopy,
  onBrowse,
}: {
  spots: SavedSpot[];
  checks: Record<string, Record<string, boolean>>;
  notes: Record<string, Record<string, string>>;
  activeId?: string;
  period: Period | "全部";
  sinking: boolean;
  onActive: (id: string) => void;
  onPeriod: (period: Period | "全部") => void;
  onCheck: (id: string, checked: boolean) => void;
  onNote: (id: string, note: string) => void;
  onGeneral: (note: string) => void;
  onRemove: (id: string) => void;
  onCopy: () => void;
  onBrowse: () => void;
}) {
  const active = spots.find((spot) => spot.id === activeId) ?? spots[0];
  const visible = CHECKS.filter((item) => period === "全部" || item.period === period);
  const done = active ? CHECKS.filter((item) => checks[active.id]?.[item.id]).length : 0;
  return (
    <section aria-label="对比与踩点">
      <div className="section-head">
        <div>
          <h1>对比与踩点</h1>
          <p>2–4 个点位并排看。勾选和备注保存在这台设备上。</p>
        </div>
        <button className="primary" type="button" onClick={onCopy} disabled={spots.length === 0}>
          复制 Markdown
        </button>
      </div>
      {spots.length === 0 ? (
        <div className="card empty">
          <p>还没有候选点位。</p>
          <button className="primary" type="button" onClick={onBrowse} style={{ marginTop: 12 }}>
            去找商圈
          </button>
        </div>
      ) : (
        <div className="card" style={{ padding: 12 }}>
          {spots.length < 2 ? <p className="quiet">再加一个点位，就能并排看经营账。数字来自你填的租金、客单和工位假设。</p> : <p className="quiet">高亮表示该项更优：净利取高，租金、保本和回本取低。</p>}
          <div className="compare-wrap">
            <table>
              <thead>
                <tr>
                  <th>指标</th>
                  {spots.map((spot) => (
                    <th key={spot.id}>
                      <div className="spot-head">
                        <span>{spot.label}</span>
                        <button className="texty" type="button" onClick={() => onRemove(spot.id)}>
                          移除
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <Metric label="月租" spots={spots} pick={(spot) => spot.inputs.rent} mode="min" text={(spot) => `${yuan(spot.inputs.rent)} 元`} />
                <Metric label="日保本（含水电）" spots={spots} pick={(spot) => spot.result.economics.dailyBreakEven} mode="min" text={(spot) => `${spot.result.economics.dailyBreakEven} 单`} />
                <Metric label="不含水电毛利" spots={spots} pick={(spot) => spot.result.economics.grossProfitExUtility} mode="max" text={(spot) => wanYuan(spot.result.economics.grossProfitExUtility)} />
                <Metric label="扣水电后净利" spots={spots} pick={(spot) => spot.result.economics.expectedProfit} mode="max" text={(spot) => wanYuan(spot.result.economics.expectedProfit)} />
                <Metric label="房租占营收" spots={spots} pick={(spot) => spot.result.economics.rentRatio} mode="min" text={(spot) => percent(spot.result.economics.rentRatio)} />
                <Metric label="淡季净利" spots={spots} pick={(spot) => spot.result.economics.slowProfit} mode="max" text={(spot) => wanYuan(spot.result.economics.slowProfit)} />
                <Metric
                  label="回本"
                  spots={spots}
                  pick={(spot) => spot.result.economics.paybackMonths}
                  mode="min"
                  text={(spot) => paybackLabel(spot.result.economics.paybackMonths)}
                />
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="panel" style={{ marginTop: 12 }}>
        <h2>实地踩点核验</h2>
        {sinking ? <p className="quiet">下沉市场请把工作日午、工作日晚、周末下午都看完，不要只看周末综合体。</p> : null}
        {active ? (
          <>
            <div className="types" style={{ marginTop: 8 }}>
              {spots.map((spot) => (
                <button key={spot.id} className={spot.id === active.id ? "type-chip active" : "type-chip"} type="button" onClick={() => onActive(spot.id)}>
                  {spot.label}
                </button>
              ))}
            </div>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${(done / CHECKS.length) * 100}%` }} />
            </div>
            <p className="quiet">已核验 {done}/{CHECKS.length}</p>
            <div className="types">
              <button className={period === "全部" ? "type-chip active" : "type-chip"} type="button" onClick={() => onPeriod("全部")}>
                全部时段
              </button>
              {PERIODS.map((item) => (
                <button key={item} className={period === item ? "type-chip active" : "type-chip"} type="button" onClick={() => onPeriod(item)}>
                  {item}
                </button>
              ))}
            </div>
            <div className="check-list">
              {visible.map((item) => (
                <div key={item.id}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(checks[active.id]?.[item.id])}
                      onChange={(event) => onCheck(item.id, event.target.checked)}
                    />
                    <span>
                      <strong>{item.period} · {item.title}</strong>
                      <span className="quiet" style={{ display: "block" }}>{item.detail}</span>
                    </span>
                  </label>
                  <label className="field">
                    备注
                    <input
                      value={notes[active.id]?.[item.id] ?? ""}
                      placeholder="记价格、在座人数或房东原话"
                      onChange={(event) => onNote(item.id, event.target.value.slice(0, 120))}
                    />
                  </label>
                </div>
              ))}
            </div>
            <label className="field" style={{ marginTop: 12 }}>
              这个点位的总备注
              <textarea
                value={notes[active.id]?._general ?? ""}
                onChange={(event) => onGeneral(event.target.value.slice(0, 400))}
                placeholder="例如：周末年轻女性够，但一楼空铺多，房东只给 15 天免租。"
              />
            </label>
          </>
        ) : (
          <p className="quiet">先保存一个测算点位，清单会按点位分开记。</p>
        )}
      </div>
    </section>
  );
}

function Metric({
  label,
  spots,
  pick,
  mode,
  text,
}: {
  label: string;
  spots: SavedSpot[];
  pick: (spot: SavedSpot) => number | null;
  mode: "max" | "min";
  text: (spot: SavedSpot) => string;
}) {
  const values = spots
    .map((spot) => ({ id: spot.id, value: pick(spot) }))
    .filter((item): item is { id: string; value: number } => item.value !== null && Number.isFinite(item.value));
  const target = values.length >= 2 ? (mode === "max" ? Math.max(...values.map((item) => item.value)) : Math.min(...values.map((item) => item.value))) : null;
  const best = new Set(values.filter((item) => item.value === target).map((item) => item.id));
  return (
    <tr>
      <th>{label}</th>
      {spots.map((spot) => (
        <td key={spot.id} className={best.has(spot.id) ? "best" : ""}>
          {text(spot)}
        </td>
      ))}
    </tr>
  );
}
