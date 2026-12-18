"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { CHECKS } from "../lib/checklist";
import { diagnose } from "../lib/diagnosis";
import { judgeField, VOLUME_BANDS } from "../lib/field";
import { paybackLabel, percent, yuan } from "../lib/format";
import { assumptionLines, marginalDailyOrders, quoteDraft, uncalculated, type Audience, type DealDraft, type Quote } from "../lib/quote";
import { nationNodes, poiKind, type SandKind, type SandNode } from "../lib/sand-nodes";
import type { SurroundReport } from "../lib/surround-view";
import { RADII, radiusLabel, within, type Radius } from "../lib/surround-view";
import type { CircleCard, EvalInput, PlaceRef, Province, SavedSpot } from "../lib/types";

const SandTable = dynamic(() => import("./sand-table").then((mod) => mod.SandTable), {
  ssr: false,
  loading: () => <p className="quiet">正在准备沙盘。</p>,
});

const POI_FILTERS: { kind: SandKind; label: string }[] = [
  { kind: "office", label: "写字楼" },
  { kind: "home", label: "公寓住宅" },
  { kind: "mall", label: "商场" },
  { kind: "campus", label: "高校" },
  { kind: "metro", label: "地铁" },
  { kind: "competitor", label: "美甲美睫" },
  { kind: "transit", label: "其他交通" },
];

function fieldInput(draft: DealDraft): EvalInput {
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

export function PandaPage({
  placeLabel,
  geo,
  place,
  onPlace,
  circles,
  circleId,
  address,
  onAddress,
  onCircle,
  draft,
  onDraft,
  surround,
  surroundLoading,
  view,
  onView,
  spots,
  onSave,
  onRemove,
  checks,
  onCheck,
  onShare,
  onExport,
}: {
  placeLabel: string;
  geo: Province[];
  place: PlaceRef;
  onPlace: (place: PlaceRef) => void;
  circles: CircleCard[];
  circleId?: string;
  address: string;
  onAddress: (value: string) => void;
  onCircle: (id: string) => void;
  draft: DealDraft;
  onDraft: (next: DealDraft) => void;
  surround: SurroundReport | null;
  surroundLoading: boolean;
  view: Audience;
  onView: (view: Audience) => void;
  spots: SavedSpot[];
  onSave: () => void;
  onRemove: (id: string) => void;
  checks: Record<string, boolean>;
  onCheck: (id: string, checked: boolean) => void;
  onShare: () => void;
  onExport: () => void;
}) {
  const quote = useMemo(() => quoteDraft(draft), [draft]);
  const diagnosis = useMemo(() => diagnose(surround), [surround]);
  const field = useMemo(() => judgeField(fieldInput(draft)), [draft]);
  const customer = view === "customer";
  const patch = (partial: Partial<DealDraft>) => onDraft({ ...draft, ...partial });
  const [radius, setRadius] = useState<Radius>(1000);
  const [visual, setVisual] = useState<"sand" | "list">("sand");
  const [hidden, setHidden] = useState<SandKind[]>([]);
  const listed = diagnosis.measured ? within(diagnosis.pois, radius) : [];
  const country = useMemo(() => nationNodes(geo, place), [geo, place]);
  const localNodes = useMemo(() => {
    const origin = surround?.centerPoint;
    if (!origin) return [];
    return diagnosis.pois.flatMap((poi) => {
      if (poi.lng === undefined || poi.lat === undefined) return [];
      const kind = poiKind(poi.subtype, poi.group);
      if (hidden.includes(kind)) return [];
      const node: SandNode = {
        id: poi.id,
        kind,
        label: poi.name,
        detail: `${poi.subtype} · 直线 ${poi.distance} 米 · 高德实测`,
        lng: poi.lng,
        lat: poi.lat,
      };
      return [node];
    });
  }, [diagnosis.pois, hidden, surround?.centerPoint]);

  return (
    <div className={customer ? "flow customer" : "flow"}>
      <div className="switch" role="group" aria-label="呈现方式">
        <button type="button" className={visual === "sand" ? "active" : ""} onClick={() => setVisual("sand")}>
          3D 可视化
        </button>
        <button type="button" className={visual === "list" ? "active" : ""} onClick={() => setVisual("list")}>
          极简列表
        </button>
      </div>
      <div className="switch" role="group" aria-label="视图">
        <button type="button" className={!customer ? "active" : ""} onClick={() => onView("internal")}>
          内部招商决策
        </button>
        <button type="button" className={customer ? "active" : ""} onClick={() => onView("customer")}>
          客户展示
        </button>
      </div>

      <section className={`verdict ${quote.verdict === "可推进" ? "good" : quote.verdict === "风险偏高" ? "bad" : "wait"}`} aria-label="结论">
        <div>
          <b>{quote.verdict}</b>
          <p>{quote.verdictNote}</p>
        </div>
        <dl>
          <div>
            <dt>保本月营收</dt>
            <dd>{quote.breakEvenRevenue === null ? uncalculated("月租") : `${yuan(quote.breakEvenRevenue)} 元`}</dd>
            <small><Mark kind="估" />月租 ÷ {percent(quote.contributionRate)}</small>
          </div>
          <div>
            <dt>房租占比</dt>
            <dd>{quote.rentRatio === null ? uncalculated("参考月营收") : percent(quote.rentRatio)}</dd>
            <small><Mark kind="估" />健康线 10%</small>
          </div>
          <div>
            <dt>淡季 −30%</dt>
            <dd>{quote.slowLoss === null ? uncalculated("参考月营收") : quote.slowLoss ? "不盈利" : "仍盈利"}</dd>
            <small><Mark kind="估" />{quote.slowProfit === null ? "" : `${yuan(quote.slowProfit)} 元`}</small>
          </div>
        </dl>
      </section>

      <section className="step" id="step-1">
        <header>
          <span>1</span>
          <div>
            <h2>选点定位</h2>
            <p>{placeLabel}</p>
          </div>
        </header>
        <label className="field">
          热门商圈
          <select value={circleId ?? ""} onChange={(event) => onCircle(event.target.value)} aria-label="选择商圈">
            <option value="">先选商圈，或只填楼宇地址</option>
            {circles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.grain} · {item.provenance}
              </option>
            ))}
          </select>
        </label>
        {circles.length === 0 ? <p className="quiet">这个区县的公开名录里没有商圈名。不编造商圈，可以直接写楼宇地址。</p> : null}
        {visual === "sand" ? (
          <>
            <SandTable
              mode="nation"
              nodes={country}
              focusId={`district:${place.district}`}
              measured
              onPick={(node) => {
                if (node.place) onPlace(node.place);
              }}
            />
            <p className="quiet">光柱位置是行政区中心，不是客流热力，也不是商场坐标。商圈名录没有单独经纬度，请在上面的列表里点名称。</p>
          </>
        ) : null}
        <div className="field-grid">
          <label className="field">
            楼宇 / 地址
            <input value={address} placeholder="例如湖滨银泰 B 座" onChange={(event) => onAddress(event.target.value.slice(0, 80))} />
          </label>
          <label className="field">
            意向楼层
            <input value={draft.floor} placeholder="例如 12 层" onChange={(event) => patch({ floor: event.target.value.slice(0, 20) })} />
          </label>
          <label className="field">
            面积（㎡）
            <input inputMode="decimal" value={draft.area} placeholder="选填" onChange={(event) => patch({ area: event.target.value.replace(/[^\d.]/g, "") })} />
          </label>
          <label className="field">
            租金数字 <Mark kind="问" />
            <input inputMode="decimal" value={draft.rent} placeholder={draft.rentUnit === "sqm-day" ? "元/㎡/天" : "参考 1000–3000 元/月"} onChange={(event) => patch({ rent: event.target.value.replace(/[^\d.]/g, "") })} />
          </label>
          <label className="field">
            租金单位
            <select value={draft.rentUnit} onChange={(event) => patch({ rentUnit: event.target.value === "sqm-day" ? "sqm-day" : "month" })}>
              <option value="month">元/月</option>
              <option value="sqm-day">元/㎡/天</option>
            </select>
          </label>
        </div>
        <p className="quiet">{quote.rentBasis} <Mark kind="问" /></p>
      </section>

      <section className="step" id="step-2">
        <header>
          <span>2</span>
          <div>
            <h2>楼宇生态与可达性</h2>
            <p>只使用高德返回的点。</p>
          </div>
        </header>
        {surroundLoading ? <p className="quiet">正在向高德查询这个点。</p> : null}
        {!surroundLoading && !diagnosis.measured ? (
          <div className="banner">
            <strong>未获取高德实测数据</strong>
            <p>这里不回退到示例门店，也不估算写字楼、公寓、地铁或美甲店数量。公开商圈名录只在上面的选点里，来源是 46319943/BusinessDistrict。</p>
          </div>
        ) : null}
        {visual === "sand" ? (
          <>
            <SandTable mode="local" nodes={localNodes} center={surround?.centerPoint ?? null} measured={diagnosis.measured} />
            {diagnosis.measured ? (
              <div className="types" role="group" aria-label="沙盘图层">
                {POI_FILTERS.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    className={hidden.includes(item.kind) ? "type-chip" : "type-chip active"}
                    onClick={() =>
                      setHidden((current) => (current.includes(item.kind) ? current.filter((kind) => kind !== item.kind) : [...current, item.kind]))
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
        {diagnosis.measured ? (
          <>
            <p className="fact">{diagnosis.headline}</p>
            <p className="quiet">来源标签：高德实测。1km 内商场 {diagnosis.malls1000} 处，3km 内高校 {diagnosis.campuses3000} 处。</p>
            <div className="seg" role="group" aria-label="半径">
              {RADII.map((item) => (
                <button key={item} type="button" className={radius === item ? "active" : ""} onClick={() => setRadius(item)}>
                  {radiusLabel(item)}
                </button>
              ))}
            </div>
            <ul className="poi-list">
              {listed.map((poi) => (
                <li key={poi.id}>
                  <strong>{poi.name}</strong>
                  <small>
                    {poi.subtype} · {poi.distance} 米 · 高德实测
                  </small>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <section className="step" id="step-3">
        <header>
          <span>3</span>
          <div>
            <h2>30 秒录入真实盘口</h2>
            <p>没填的格子保持空白，不代填。</p>
          </div>
        </header>
        <div className={field.ready ? "ok-line" : "banner"}>
          <strong>{field.ready ? "顾问实录" : "待录入实况，暂不输出竞品结论"}</strong>
          {field.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <div className="field-grid">
          <Text label="同行 1 主推价" value={draft.price1} onChange={(price1) => patch({ price1 })} />
          <Text label="同行 2 主推价" value={draft.price2} onChange={(price2) => patch({ price2 })} />
          <Text label="同行 3 主推价" value={draft.price3} onChange={(price3) => patch({ price3 })} />
          <Text label="评分 1" value={draft.rating1} onChange={(rating1) => patch({ rating1 })} />
          <Text label="评分 2" value={draft.rating2} onChange={(rating2) => patch({ rating2 })} />
          <Text label="评分 3" value={draft.rating3} onChange={(rating3) => patch({ rating3 })} />
          <Text label="同楼工作室数" value={draft.nearby} onChange={(nearby) => patch({ nearby })} />
        </div>
        <div className="types" role="group" aria-label="销量区间">
          <button type="button" className={!draft.volumeBand ? "type-chip active" : "type-chip"} onClick={() => patch({ volumeBand: "" })}>
            未看销量
          </button>
          {VOLUME_BANDS.map((item) => (
            <button key={item.id} type="button" className={draft.volumeBand === item.id ? "type-chip active" : "type-chip"} onClick={() => patch({ volumeBand: item.id })}>
              {item.label}
            </button>
          ))}
        </div>
        {(draft.rating1 || draft.rating2 || draft.rating3) && (
          <p className="quiet">评分来源：顾问实录。只展示你填的数字，不合成综合分。</p>
        )}

        <div className="field-grid">
          <Text label="水电物业（元/月）" value={draft.utilities} onChange={(utilities) => patch({ utilities })} />
          <Text label="街边底商月租（选填）" value={draft.streetRent} onChange={(streetRent) => patch({ streetRent })} />
          <Text label="客单价（选填）" value={draft.ticket} onChange={(ticket) => patch({ ticket })} />
          <Text label="初始投入（万元，选填）" value={draft.investment} onChange={(investment) => patch({ investment })} />
          <Text label="营业天数（选填）" value={draft.openDays} onChange={(openDays) => patch({ openDays })} />
          <Text label="美甲师人数（选填）" value={draft.techs} onChange={(techs) => patch({ techs })} />
          <Text label="每人每天单量（选填）" value={draft.ordersPerTech} onChange={(ordersPerTech) => patch({ ordersPerTech })} />
        </div>

        {!customer ? (
          <details className="cost-box">
            <summary>内部扣点（默认最保守，可改）</summary>
            <div className="field-grid">
              <Rate label="品牌方抽点 %" value={draft.brandRate} min={5} max={10} step={1} onChange={(brandRate) => patch({ brandRate })} />
              <Rate label="耗材 %" value={draft.materialRate} min={2.5} max={3} step={0.1} onChange={(materialRate) => patch({ materialRate })} />
              <Rate label="店长分润及其他 %" value={draft.managerRate} min={0} max={10} step={1} onChange={(managerRate) => patch({ managerRate })} />
            </div>
            <p className="quiet">美甲师提成 50%、平台综合抽点 7% 按经营口径固定。来源：财务公式。</p>
          </details>
        ) : (
          <p className="quiet">客户展示不拆品牌方抽点和店长分润，只看合计经营成本率 {percent(quote.variableRate)} 和扣点后留存 {percent(quote.contributionRate)}。</p>
        )}

        <Ledger quote={quote} customer={customer} />

        {customer ? (
          <div className="concerns">
            <h3>加盟商通常会问的四件事</h3>
            <p>楼上有没有人：看高德返回的写字楼、公寓和地铁距离。没有高德数据就直说没有，不用故事补。</p>
            <p>会不会盲目内卷：只引用上面录入的美团/抖音主推价和销量。没录入就不下结论。</p>
            <p>小店扛不扛得住：保本月营收按月租 ÷ 贡献率，淡季按营收 −30% 重算。水电单独列，不塞进 15%。</p>
            <p>能不能落地：用下面的 Panda JOJO 楼上店过关清单，逐项勾选。</p>
          </div>
        ) : null}

        <h3>Panda JOJO 楼上店落地过关</h3>
        <div className="check-list">
          {CHECKS.map((item) => (
            <label key={item.id} className="check">
              <input type="checkbox" checked={Boolean(checks[item.id])} onChange={(event) => onCheck(item.id, event.target.checked)} />
              <span>
                <strong>{item.title}</strong>
                <span className="quiet">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="actions">
          <button className="primary" type="button" onClick={onSave}>
            放入对比
          </button>
          <button className="ghost" type="button" onClick={onShare}>
            复制客户提案
          </button>
          {customer ? (
            <button className="ghost" type="button" onClick={onExport}>
              导出离线提案（HTML）
            </button>
          ) : null}
        </div>
        {!customer ? <Ceiling quote={quote} draft={draft} onTarget={(paybackTarget) => patch({ paybackTarget })} /> : null}
        {!customer ? (
          <section className="ledger">
            <h3>本案关键点 + 假设台账</h3>
            {assumptionLines(draft, quote).map((line) => (
              <p key={line} className="quiet">{line} <Mark kind="估" /></p>
            ))}
          </section>
        ) : null}
      </section>

      <details className="step compare-drawer">
        <summary>对比栏 · {spots.length}/4</summary>
        {spots.length === 0 ? <p className="quiet">还没有点位。当前这一页算完后可以放进来，最多 4 个。</p> : null}
        {spots.map((spot, index) => {
          const current = spot.deal ? quoteDraft(spot.deal) : null;
          const previous = index > 0 && spots[index - 1]?.deal ? quoteDraft(spots[index - 1].deal!) : null;
          return (
            <div key={spot.id} className="spot-row">
              <div>
                <strong>{spot.label}</strong>
                <p className="quiet">
                  月租 {current?.rent === null || !current ? uncalculated("月租") : `${yuan(current.rent)} 元`}
                  {" · "}
                  保本 {current?.breakEvenRevenue === null || !current ? uncalculated("月租") : `${yuan(current.breakEvenRevenue)} 元`}
                  <Mark kind="估" />
                </p>
                {current && previous ? <p className="quiet">{marginalDailyOrders(previous, current)} <Mark kind="估" /></p> : null}
              </div>
              <button className="texty" type="button" onClick={() => onRemove(spot.id)}>
                移除
              </button>
            </div>
          );
        })}
      </details>
    </div>
  );
}

function Ledger({ quote, customer }: { quote: Quote; customer: boolean }) {
  const lines = quote.lines.filter((line) => (customer ? !line.internalOnly : true));
  return (
    <div className="ledger">
      <h3>{customer ? "客户能看的账" : "内部经营账"}</h3>
      <table className="cost-table">
        <tbody>
          {lines.map((line) => (
            <tr key={line.key}>
              <td>{line.label}</td>
              <td className="num">{percent(line.rate)}</td>
              <td className="num">{line.amount === null ? uncalculated("参考月营收") : `${yuan(line.amount)} 元`}</td>
              <td><Mark kind="估" /></td>
            </tr>
          ))}
          <tr>
            <td>保本月营收（含水电前按月租）</td>
            <td />
            <td className="num">{quote.breakEvenRevenue === null ? uncalculated("月租") : `${yuan(quote.breakEvenRevenue)} 元`}</td>
            <td><Mark kind="估" /></td>
          </tr>
          <tr>
            <td>含水电保本月营收</td>
            <td />
            <td className="num">{quote.breakEvenWithUtilities === null ? "—" : `${yuan(quote.breakEvenWithUtilities)} 元`}</td>
            <td>财务公式</td>
          </tr>
          <tr>
            <td>日保本单量</td>
            <td />
            <td className="num">{quote.dailyBreakEven === null ? uncalculated("客单价") : `${quote.dailyBreakEven} 单`}</td>
            <td><Mark kind="估" /></td>
          </tr>
          <tr>
            <td>不含水电毛利</td>
            <td className="num">{quote.grossMarginExUtility === null ? "—" : percent(quote.grossMarginExUtility)}</td>
            <td className="num">{quote.grossExUtility === null ? "待补营收" : `${yuan(quote.grossExUtility)} 元`}</td>
            <td>财务公式</td>
          </tr>
          <tr>
            <td>扣水电后月净利润</td>
            <td />
            <td className="num">{quote.profit === null ? "待补营收" : `${yuan(quote.profit)} 元`}</td>
            <td>财务公式</td>
          </tr>
          <tr>
            <td>建议极限月租（营收 × 10%）</td>
            <td />
            <td className="num">{quote.healthyRent === null ? "待补营收" : `${yuan(quote.healthyRent)} 元`}</td>
            <td>财务公式</td>
          </tr>
          <tr>
            <td>静态回本</td>
            <td />
            <td className="num">{quote.paybackMonths === null ? "未填投入或不承诺" : paybackLabel(quote.paybackMonths)}</td>
            <td>财务公式</td>
          </tr>
          {quote.streetRent !== null ? (
            <tr>
              <td>街边底商保本月营收</td>
              <td />
              <td className="num">{quote.streetBreakEven === null ? uncalculated("街边月租") : `${yuan(quote.streetBreakEven)} 元`}</td>
              <td><Mark kind="问" /></td>
            </tr>
          ) : null}
        </tbody>
      </table>
      {quote.streetRent === null ? <p className="quiet">街边底商租金没填，不展示楼上和街边的对比。</p> : null}
      {quote.grossMarginExUtility !== null ? (
        <p className="quiet">房租占营收 10% 且贡献率 25% 时，不含水电毛利率是 15%。当前不含水电毛利率 {percent(quote.grossMarginExUtility)}。</p>
      ) : null}
    </div>
  );
}

function Mark({ kind }: { kind: "机" | "问" | "估" }) {
  const label = kind === "机" ? "高德实测" : kind === "问" ? "顾问实录" : "模型公式";
  return <sup className={`mark mark-${kind}`} title={label}>【{kind}】{label}</sup>;
}

function Ceiling({ quote, draft, onTarget }: { quote: Quote; draft: DealDraft; onTarget: (value: DealDraft["paybackTarget"]) => void }) {
  return (
    <section className="ledger">
      <h3>极限月租 <Mark kind="估" /></h3>
      <p>盈亏平衡极限月租 {quote.ceilingRent === null ? uncalculated("参考月营收或月水电物业") : `${yuan(quote.ceilingRent)} 元`}</p>
      <label className="field">
        目标回本月数
        <select value={draft.paybackTarget} onChange={(event) => onTarget(event.target.value as DealDraft["paybackTarget"])}>
          <option value="">不计算</option>
          <option value="12">12 个月</option>
          <option value="18">18 个月</option>
          <option value="24">24 个月</option>
        </select>
      </label>
      <p className={quote.paybackCeiling !== null && quote.paybackCeiling < 0 ? "negative" : ""}>
        目标回本极限月租 {quote.paybackCeiling === null ? uncalculated("初始投入或目标回本月数") : `${yuan(quote.paybackCeiling)} 元`}
      </p>
      {quote.ceilingNegative ? <p className="negative">问题在营收预期或初始投入过高，而非租金本身。</p> : null}
    </section>
  );
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      {label}
      <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value.replace(/[^\d.]/g, "").slice(0, 8))} />
    </label>
  );
}

function Rate({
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
        type="number"
        min={min}
        max={max}
        step={step}
        value={String(shown)}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (!Number.isFinite(next)) return;
          onChange(Math.min(max, Math.max(min, next)) / 100);
        }}
      />
    </label>
  );
}
