import { SurroundBoard } from "./surround-board";
import { CIRCLE_TYPES, GRAINS, type CircleCard, type CircleListPayload, type CircleType } from "../lib/types";

export function CirclePanel({
  list,
  shown,
  sort,
  type,
  grain,
  expandedId,
  comparedIds,
  onSort,
  onType,
  onGrain,
  onToggle,
  onCompare,
  onEvaluate,
}: {
  list: CircleListPayload;
  shown: CircleCard[];
  sort: string;
  type: string;
  grain: string;
  expandedId?: string;
  comparedIds: string[];
  onSort: (sort: string) => void;
  onType: (type: string) => void;
  onGrain: (grain: string) => void;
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
            ["grain", "按片区"],
            ["name", "按名称"],
          ].map(([id, label]) => (
            <button key={id} className={sort === id ? "active" : ""} onClick={() => onSort(id)} type="button">
              {label}
            </button>
          ))}
        </div>
        <div className="types" role="group" aria-label="商圈类型">
          <button className={type === "全部" ? "type-chip active" : "type-chip"} onClick={() => onType("全部")} type="button">
            全部类型
          </button>
          {CIRCLE_TYPES.map((item) => (
            <button key={item} className={type === item ? "type-chip active" : "type-chip"} onClick={() => onType(item)} type="button">
              {item}
            </button>
          ))}
        </div>
        <div className="types" role="group" aria-label="片区层级">
          <button className={grain === "全部" ? "type-chip active" : "type-chip"} onClick={() => onGrain("全部")} type="button">
            全部片区
          </button>
          {GRAINS.map((item) => (
            <button key={item} className={grain === item ? "type-chip active" : "type-chip"} onClick={() => onGrain(item)} type="button">
              {item}
            </button>
          ))}
        </div>
      </div>
      <p className="quiet">美团核验只看两件事：团购核销热度，以及低价引流套餐占比。这里没有实时销量。参考月租是外溢写字楼/公寓，常见 1000–3000 元。</p>
      {shown.length === 0 ? (
        <div className="card empty">这个筛选下没有公开名录或高德点名。可以直接去测点位，用地址做经营算账。这里不编造商圈。</div>
      ) : (
        <div className="stack">
          {shown.map((card) => {
            const open = expandedId === card.id;
            return (
              <article className={open ? "card circle-card open" : "card circle-card"} id={`circle-${card.id}`} key={card.id}>
                <button className="circle-main" type="button" onClick={() => onToggle(card.id)} aria-expanded={open}>
                  <div>
                    <div className="kicker">
                      {card.provenance} · {card.grain}
                    </div>
                    <h3>{card.name}</h3>
                    <div className="pills">
                      <span className="pill">{card.anchor ? `锚点 ${card.anchor}` : "无单独商场锚点"}</span>
                      <span className="pill">写字楼/公寓</span>
                    </div>
                  </div>
                </button>
                <p className="advice">{card.advice}</p>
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
                    <p className="quiet" style={{ marginTop: 8 }}>
                      {card.addressHint}。算账时默认客单 {card.ticket} 元、{card.techs} 位技师，月租用 1000–3000 元这一档，你可以改。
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
