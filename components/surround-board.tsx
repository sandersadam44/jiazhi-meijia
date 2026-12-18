"use client";

import { useEffect, useMemo, useState } from "react";
import {
  GROUP_TABS,
  LAYER_META,
  RADII,
  layerColor,
  opportunity,
  priceBands,
  radiusLabel,
  within,
  type Radius,
  type SurroundGroup,
  type SurroundLayer,
  type SurroundPoi,
  type SurroundReport,
} from "../lib/surround-view";
import { offlineEngine } from "../lib/offline-bridge";

export function SurroundBoard({
  report,
  loading = false,
  query,
}: {
  report?: SurroundReport | null;
  loading?: boolean;
  query?: { province: string; city: string; district: string; circleId?: string; address: string };
}) {
  const [fetched, setFetched] = useState<SurroundReport | null>(null);
  const [busy, setBusy] = useState(Boolean(query));
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [radius, setRadius] = useState<Radius>(1000);
  const [layers, setLayers] = useState<Record<SurroundLayer, boolean>>({
    competitor: true,
    beauty: true,
    anchor: true,
    transit: true,
  });
  const [group, setGroup] = useState<SurroundGroup>("competitor");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const province = query?.province ?? "";
  const city = query?.city ?? "";
  const district = query?.district ?? "";
  const circleId = query?.circleId ?? "";
  const address = query?.address ?? "";
  const remote = Boolean(query);

  useEffect(() => {
    if (!remote) return;
    const engine = offlineEngine();
    if (engine) {
      setBusy(true);
      setFailed(false);
      const timer = window.setTimeout(() => {
        try {
          setFetched(engine.surround({ province, city, district, circleId, address }));
          setFailed(false);
        } catch {
          setFailed(true);
        } finally {
          setBusy(false);
        }
      }, 30);
      return () => window.clearTimeout(timer);
    }
    const controller = new AbortController();
    setBusy(true);
    setFailed(false);
    const timer = window.setTimeout(() => {
      void fetch("/api/surround", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ province, city, district, circleId, address }),
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("load");
          const data = (await response.json()) as SurroundReport;
          if (!controller.signal.aborted) setFetched(data);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          if (!controller.signal.aborted) setFailed(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setBusy(false);
        });
    }, 60);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [remote, province, city, district, circleId, address, retry]);

  const data = query ? fetched : (report ?? null);
  const waiting = query ? busy : loading;
  const visible = useMemo(() => (data ? within(data.pois, radius).filter((item) => layers[item.layer]) : []), [data, radius, layers]);
  const listed = useMemo(() => (data ? within(data.pois, radius).filter((item) => item.group === group) : []), [data, radius, group]);
  const bands = useMemo(() => (data ? priceBands(data.pois, radius, data.context) : []), [data, radius]);
  const competitors = useMemo(() => (data ? within(data.pois, radius).filter((item) => item.group === "competitor") : []), [data, radius]);
  const dots = useMemo(() => placeDots(visible, radius), [visible, radius]);
  const selected = data?.pois.find((item) => item.id === selectedId && item.distance <= radius) ?? visible[0] ?? null;

  useEffect(() => {
    if (!selected && visible[0]) setSelectedId(visible[0].id);
  }, [selected, visible]);

  if (waiting && !data) {
    return (
      <section className="panel surround" aria-label="周边商业生态">
        <h2>周边商业生态</h2>
        <div className="eco-skeleton" />
        <p className="quiet">正在把这一圈的竞品、美业和交通铺开。</p>
      </section>
    );
  }
  if (!data) {
    return (
      <section className="panel surround" aria-label="周边商业生态">
        <h2>周边商业生态</h2>
        <p className="quiet">{failed ? "周边图没有加载出来。" : "这个点位还没有周边分布。"}</p>
        {query ? (
          <button className="ghost" type="button" onClick={() => setRetry((value) => value + 1)}>
            再试一次
          </button>
        ) : null}
      </section>
    );
  }

  const nearest = competitors[0];
  const sourceLabel = data.source === "amap" ? "高德周边" : data.source === "mixed" ? "高德 + 示例" : "示例分布";

  return (
    <section className="panel surround" aria-label="周边商业生态">
      <div className="section-head">
        <div>
          <h2>周边商业生态</h2>
          <p>
            {data.center} · {sourceLabel}
            {waiting ? " · 更新中" : ""}
          </p>
        </div>
      </div>
      <div className="seg" role="group" aria-label="周边半径">
        {RADII.map((item) => (
          <button key={item} type="button" className={radius === item ? "active" : ""} onClick={() => setRadius(item)}>
            <b>{item === 500 ? "500m" : item === 1000 ? "1km" : "3km"}</b>
            <small>{item === 500 ? "步行 6 分钟" : item === 1000 ? "步行 12 分钟" : "辐射圈"}</small>
          </button>
        ))}
      </div>
      <p className="quiet eco-summary">
        {radiusLabel(radius)}内美甲竞品 {competitors.length} 家
        {nearest ? `，最近 ${nearest.distance} 米、步行约 ${nearest.minutes} 分钟` : ""}。
      </p>
      <div className="eco-top">
          <div className="eco-map" role="group" aria-label="周边点位分布">
            <svg className="eco-rings" viewBox="0 0 100 100" aria-hidden="true">
              <circle className="eco-field" cx="50" cy="50" r="46" />
              {ringMarks(radius).map((ring) => (
                <g key={ring.label}>
                  <circle className="eco-ring" cx="50" cy="50" r={ring.r} />
                  <text className="eco-ring-label" x={50 + ring.r * 0.64} y={50 - ring.r * 0.7}>
                    {ring.label}
                  </text>
                </g>
              ))}
              <text className="eco-north" x="50" y="8" textAnchor="middle">
                北
              </text>
            </svg>
            <span className="eco-center">本点</span>
            {dots.map((dot) => (
              <button
                key={dot.poi.id}
                type="button"
                className={selected?.id === dot.poi.id ? "eco-dot on" : "eco-dot"}
                style={{ left: `${dot.x}%`, top: `${dot.y}%`, background: layerColor(dot.poi.layer) }}
                aria-pressed={selected?.id === dot.poi.id}
                aria-label={`${dot.poi.name}，${dot.poi.subtype}，${dot.poi.distance}米`}
                onClick={() => {
                  setSelectedId(dot.poi.id);
                  setGroup(dot.poi.group);
                }}
              />
            ))}
            {dots.length === 0 ? <p className="eco-empty">这一圈没有打开的点</p> : null}
          </div>
        <PoiCard poi={selected} />
        <div className="eco-legend">
          {LAYER_META.map((item) => {
            const count = within(data.pois, radius).filter((poi) => poi.layer === item.id).length;
            return (
              <button
                key={item.id}
                type="button"
                className={layers[item.id] ? "legend on" : "legend"}
                aria-pressed={layers[item.id]}
                onClick={() => setLayers((current) => ({ ...current, [item.id]: !current[item.id] }))}
              >
                <i style={{ background: item.color }} />
                {item.label}
                <b>{count}</b>
              </button>
            );
          })}
        </div>
      </div>
      <h3>竞品价格带</h3>
      <p className="deal">{opportunity(bands, competitors.length)}</p>
      <div className="band-stack" aria-hidden="true">
        {bands.map((item) => (
          <span key={item.band} style={{ width: `${Math.max(item.share * 100, item.count > 0 ? 4 : 0)}%`, background: bandColor(item.band) }} />
        ))}
      </div>
      <div className="band-list">
        {bands.map((item) => (
          <div key={item.band}>
            <span>
              <i style={{ background: bandColor(item.band) }} />
              {item.label}
            </span>
            <b>
              {item.count} 家 · {Math.round(item.share * 100)}%
            </b>
            <em className={item.gap ? "gap" : item.crowded ? "crowded" : item.count === 0 ? "none" : ""}>
              {item.gap ? "空位" : item.crowded ? "偏挤" : item.count === 0 ? "没有" : "有店"}
            </em>
          </div>
        ))}
      </div>
      <h3>客流时段</h3>
      <p className="quiet">年轻女性活跃度按商圈类型估算，不是闸机客流。三个时段都要去踩。</p>
      <div className="heat-list">
        {data.heat.map((item) => (
          <div key={item.period}>
            <span>{item.period}</span>
            <div className="track" aria-hidden="true">
              <div className={item.score >= 75 ? "fill" : item.score >= 55 ? "fill mid" : "fill low"} style={{ width: `${item.score}%` }} />
            </div>
            <b>{item.level}</b>
            <p>{item.note}</p>
          </div>
        ))}
      </div>
      <h3>周边明细</h3>
      <div className="types" role="tablist" aria-label="周边分类">
        {GROUP_TABS.map((item) => {
          const count = within(data.pois, radius).filter((poi) => poi.group === item.id).length;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={group === item.id}
              className={group === item.id ? "type-chip active" : "type-chip"}
              onClick={() => setGroup(item.id)}
            >
              {item.label} {count}
            </button>
          );
        })}
      </div>
      <div className="poi-list" role="tabpanel">
        {listed.length === 0 ? <p className="quiet">这个半径里没有这类点。</p> : null}
        {listed.map((item) => (
          <button
            key={item.id}
            type="button"
            className={selected?.id === item.id ? "poi-row on" : "poi-row"}
            onClick={() => {
              setSelectedId(item.id);
              setLayers((current) => ({ ...current, [item.layer]: true }));
            }}
          >
            <span className="poi-dot" style={{ background: layerColor(item.layer) }} />
            <span>
              <strong>{item.name}</strong>
              <small>
                {item.subtype} · {item.distance} 米 · 步行约 {item.minutes} 分钟
                {item.origin === "sample" && data.source !== "sample" ? " · 示例" : ""}
                {item.band ? ` · ${item.band}` : ""}
                {item.deal ? ` · 团购${item.deal}` : ""}
                {item.ticket ? ` · 预估客单 ${item.ticket} 元` : ""}
              </small>
            </span>
          </button>
        ))}
      </div>
      <p className="quiet eco-note">{data.note}</p>
      {data.fallback ? <p className="quiet">高德这次没有返回可用周边，已改用示例分布。</p> : null}
    </section>
  );
}

function PoiCard({ poi }: { poi: SurroundPoi | null }) {
  if (!poi) {
    return <article className="eco-card">打开一个图层，或换一个半径，就能看具体的店。</article>;
  }
  return (
    <article className="eco-card">
      <span className="pill" style={{ background: layerColor(poi.layer), color: "white" }}>
        {poi.subtype}
      </span>
      <h3>{poi.name}</h3>
      <p className="num">
        {poi.distance} 米 · 步行约 {poi.minutes} 分钟
      </p>
      {poi.ticket ? (
        <p>
          预估客单 {poi.ticket} 元 · {poi.band} · 团购{poi.deal}
        </p>
      ) : null}
      <p className="quiet">{poi.note}</p>
      {poi.origin === "sample" ? <p className="quiet">位置是示例排布。</p> : <p className="quiet">位置来自高德周边检索。</p>}
    </article>
  );
}

function visualReach(distance: number, radius: number): number {
  const ratio = Math.min(1, Math.max(0, distance / radius));
  return ratio ** 0.72 * 42;
}

function ringMarks(radius: Radius): { label: string; r: number }[] {
  return [500, 1000, 3000]
    .filter((item) => item <= radius)
    .map((item) => ({
      label: item === 500 ? "500m" : item === 1000 ? "1km" : "3km",
      r: visualReach(item, radius),
    }));
}

function placeDots(pois: SurroundPoi[], radius: number): { poi: SurroundPoi; x: number; y: number }[] {
  const placed: { poi: SurroundPoi; x: number; y: number }[] = [];
  for (const poi of pois) {
    let angle = poi.angle;
    let x = 50;
    let y = 50;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const reach = visualReach(poi.distance, radius);
      const rad = ((angle - 90) * Math.PI) / 180;
      x = 50 + reach * Math.cos(rad);
      y = 50 + reach * Math.sin(rad);
      const crowded = placed.some((dot) => Math.hypot(dot.x - x, dot.y - y) < 6.2);
      if (!crowded) break;
      angle = (angle + 18) % 360;
    }
    placed.push({ poi, x, y });
  }
  return placed;
}

function bandColor(band: SurroundPoi["band"]): string {
  if (band === "引流") return "#c48b84";
  if (band === "高端") return "#6e2436";
  return "#b4334e";
}
