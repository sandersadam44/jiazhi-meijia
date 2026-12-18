import { ScoreBars, ScoreRing } from "./charts";
import { SurroundBoard } from "./surround-board";
import { gradeClass, paybackLabel, qualityLabel, signedWan, wanYuan } from "../lib/format";
import { CIRCLE_TYPES, type CircleCard, type CircleListPayload, type CircleType } from "../lib/types";

export function CirclePanel({
  list,
  shown,
  sort,
  type,
  expandedId,
  comparedIds,
  onSort,
  onType,
  onToggle,
  onCompare,
  onEvaluate,
}: {
  list: CircleListPayload;
  shown: CircleCard[];
  sort: string;
  type: string;
  expandedId?: string;
  comparedIds: string[];
  onSort: (sort: string) => void;
  onType: (type: string) => void;
  onToggle: (id: string) => void;
  onCompare: (card: CircleCard) => void;
  onEvaluate: (card: CircleCard) => void;
}) {
  return (
    <section aria-label="找热门商圈">
      <div className="section-head">
        <div>
          <h1>找热门商圈</h1>
          <p>{list.note}</p>
        </div>
        <span className="quiet">{shown.length} 个</span>
      </div>
      {list.hint ? (
        <aside className="banner">
          <strong>{list.hint.title}</strong>
          <p>{list.hint.body}</p>
        </aside>
      ) : null}
      {list.fallback ? <p className="quiet">高德这次没有返回可用结果，已自动使用示例数据。</p> : null}
      <div className="tools">
        <div className="seg" role="group" aria-label="排序">
          {[
            ["score", "综合分"],
            ["competitors", "竞品更少"],
            ["rent", "租金更低"],
          ].map(([id, label]) => (
            <button key={id} className={sort === id ? "active" : ""} onClick={() => onSort(id)} type="button">
              {label}
            </button>
          ))}
        </div>
        <div className="types" role="group" aria-label="商圈类型">
          <button className={type === "全部" ? "type-chip active" : "type-chip"} onClick={() => onType("全部")} type="button">
            全部
          </button>
          {CIRCLE_TYPES.map((item) => (
            <button key={item} className={type === item ? "type-chip active" : "type-chip"} onClick={() => onType(item)} type="button">
              {item}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="card empty">这个类型下没有商圈。换一个类型，或者直接搜索地址去做测算。</div>
      ) : (
        <div className="stack">
          {shown.map((card) => {
            const open = expandedId === card.id;
            const dealBad = card.profit <= 0 || card.tight;
            return (
              <article className={open ? "card circle-card open" : "card circle-card"} id={`circle-${card.id}`} key={card.id}>
                <button className="circle-main" type="button" onClick={() => onToggle(card.id)} aria-expanded={open}>
                  <ScoreRing score={card.score} grade={card.grade} />
                  <div>
                    <div className="kicker">
                      {qualityLabel(card.quality)} · {card.energy}
                    </div>
                    <h3>{card.name}</h3>
                    <div className="pills">
                      <span className={gradeClass(card.grade)}>{card.grade}</span>
                      <span className="pill">{card.type}</span>
                      <span className="pill">{card.shopType}</span>
                    </div>
                  </div>
                </button>
                <dl className="metrics">
                  <div>
                    <dt>女性客群</dt>
                    <dd className="num">{card.female}</dd>
                  </div>
                  <div>
                    <dt>美业聚集</dt>
                    <dd className="num">{card.beauty}</dd>
                  </div>
                  <div>
                    <dt>美甲竞品</dt>
                    <dd className="num">{card.competitors} 家</dd>
                  </div>
                  <div>
                    <dt>参考月租</dt>
                    <dd className="num">{wanYuan(card.rentMin).replace(" 万", "")}–{wanYuan(card.rentMax)}</dd>
                  </div>
                </dl>
                <p className="estimate">评分、竞品数、租金均为估算，不是实测。</p>
                <p className="advice">{card.advice}</p>
                <p className={dealBad ? "deal bad" : "deal ok"}>
                  {card.profit <= 200 || card.paybackMonths === null
                    ? "按参考月租，模型不回本"
                    : `参考月净利 ${signedWan(card.profit)} · 回本 ${paybackLabel(card.paybackMonths)}`}
                  {card.profit > 200 && card.paybackMonths !== null && card.tight ? " · 回本偏长" : ""}
                </p>
                <div className="actions">
                  <button className="ghost" type="button" onClick={() => onToggle(card.id)}>
                    {open ? "收起" : "详情"}
                  </button>
                  <button className="ghost" type="button" onClick={() => onCompare(card)}>
                    {comparedIds.includes(card.id) ? "已在对比" : "加入对比"}
                  </button>
                  <button className="primary" type="button" onClick={() => onEvaluate(card)}>
                    用该商圈测算
                  </button>
                </div>
                {open ? (
                  <div className="detail">
                    <div className="tags">
                      {card.highlights.map((item) => (
                        <span className="tag" key={item}>
                          {item}
                        </span>
                      ))}
                    </div>
                    <ScoreBars dimensions={card.dimensions} />
                    <p className="quiet" style={{ marginTop: 8 }}>
                      {card.addressHint}。推荐客单约 {card.ticket} 元，建议 {card.techs} 位技师、{card.area}㎡。客单、竞品和租金都是估算，签约前以实报价为准。
                    </p>
                    {card.baseline.note ? <p className="quiet">{card.baseline.note}</p> : null}
                    <SurroundBoard
                      query={{
                        province: card.province,
                        city: card.city,
                        district: card.district,
                        circleId: card.id,
                        address: card.name,
                      }}
                    />
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export type { CircleType };
