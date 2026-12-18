"use client";

import { useEffect, useMemo, useState } from "react";
import { CirclePanel } from "./circle-panel";
import { ComparePanel } from "./compare-panel";
import { EvaluatePanel } from "./evaluate-panel";
import type { Period } from "../lib/checklist";
import { orderCircles } from "../lib/order";
import { evaluate, parseEvalInput } from "../lib/model";
import { buildReport } from "../lib/report";
import { loadState, saveState } from "../lib/storage";
import type {
  Baseline,
  BootPayload,
  CircleCard,
  CircleListPayload,
  EvalInput,
  EvalResult,
  PlaceRef,
  Province,
  SavedSpot,
  SearchHit,
} from "../lib/types";
import { offlineEngine } from "../lib/offline-bridge";
import type { SurroundReport } from "../lib/surround-view";

type Tab = "circles" | "evaluate" | "compare";

function samePlace(a: PlaceRef, b: PlaceRef): boolean {
  return a.province === b.province && a.city === b.city && a.district === b.district;
}

function placeTitle(place: PlaceRef): string {
  const city = place.city === "市辖区" ? "" : place.city;
  return [place.province, city, place.district].filter(Boolean).join(" · ");
}

export function AppShell({ boot }: { boot: BootPayload }) {
  const initialCard = boot.list.circles[0];
  const [geo, setGeo] = useState<Province[]>(boot.geo);
  const [place, setPlace] = useState<PlaceRef>({
    province: boot.list.place.province,
    city: boot.list.place.city,
    district: boot.list.place.district,
  });
  const [list, setList] = useState<CircleListPayload>(boot.list);
  const [tab, setTab] = useState<Tab>("circles");
  const [sort, setSort] = useState("grain");
  const [type, setType] = useState("全部");
  const [grain, setGrain] = useState("全部");
  const [expandedId, setExpandedId] = useState<string | undefined>(initialCard?.id);
  const [circleId, setCircleId] = useState<string | undefined>(initialCard?.id);
  const [baseline, setBaseline] = useState<Baseline>(initialCard.baseline);
  const [inputs, setInputs] = useState<EvalInput>(initialCard.prefill);
  const [spots, setSpots] = useState<SavedSpot[]>([]);
  const [checks, setChecks] = useState<Record<string, Record<string, boolean>>>({});
  const [notes, setNotes] = useState<Record<string, Record<string, string>>>({});
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [hitIndex, setHitIndex] = useState(0);
  const [modeOpen, setModeOpen] = useState(false);
  const [reportText, setReportText] = useState<string | null>(null);
  const [checkSpotId, setCheckSpotId] = useState<string | undefined>();
  const [period, setPeriod] = useState<Period | "全部">("全部");
  const [liveSource, setLiveSource] = useState(boot.list.source);
  const [surround, setSurround] = useState<SurroundReport | null>(null);
  const [surroundLoading, setSurroundLoading] = useState(true);

  const province = geo.find((item) => item.name === place.province) ?? geo[0];
  const city = province.cities.find((item) => item.name === place.city) ?? province.cities[0];
  const shown = useMemo(() => orderCircles(list.circles, sort, type, grain), [list.circles, sort, type, grain]);
  const parsed = parseEvalInput(inputs);
  const result = parsed.ok ? evaluate(baseline, parsed.value) : null;

  useEffect(() => {
    const saved = loadState();
    setSpots(saved.spots);
    setChecks(saved.checks);
    setNotes(saved.notes);
    setCheckSpotId(saved.activeId && saved.spots.some((spot) => spot.id === saved.activeId) ? saved.activeId : saved.spots[0]?.id);
    setHydrated(true);
    if (saved.place && !samePlace(saved.place, { province: boot.list.place.province, city: boot.list.place.city, district: boot.list.place.district })) {
      void loadCircles(saved.place);
    }
    // 只在进入页面时恢复本机记录。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveState({ spots, checks, notes, place, activeId: checkSpotId });
  }, [hydrated, spots, checks, notes, place, checkSpotId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!hydrated) return;
    const engine = offlineEngine();
    if (engine) {
      const data = engine.evaluate({
        province: place.province,
        city: place.city,
        district: place.district,
        circleId,
        address: inputs.address,
      });
      setBaseline(data.baseline);
      setLiveSource("sample");
      setSurround(data.surround);
      setSurroundLoading(false);
      return;
    }
    const controller = new AbortController();
    setSurroundLoading(true);
    const timer = window.setTimeout(() => {
      void fetch("/api/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          province: place.province,
          city: place.city,
          district: place.district,
          circleId,
          address: inputs.address,
          shopType: inputs.shopType,
          area: Number.isFinite(inputs.area) ? inputs.area : 28,
          rent: Number.isFinite(inputs.rent) ? inputs.rent : 2200,
          ticket: Number.isFinite(inputs.ticket) ? inputs.ticket : 98,
          techs: Number.isInteger(inputs.techs) ? inputs.techs : 2,
          investment: Number.isFinite(inputs.investment) ? inputs.investment : 4,
          ordersPerTech: inputs.ordersPerTech ?? 5,
          commissionRate: inputs.commissionRate,
          platformRate: inputs.platformRate,
          brandRate: inputs.brandRate,
          materialRate: inputs.materialRate,
          managerRate: inputs.managerRate,
          utilities: inputs.utilities,
        }),
      })
        .then(async (response) => {
          if (controller.signal.aborted) return;
          if (!response.ok) {
            setSurroundLoading(false);
            return;
          }
          const data = (await response.json()) as { baseline: Baseline; source: "sample" | "amap"; surround?: SurroundReport };
          setBaseline(data.baseline);
          setLiveSource(data.source);
          setSurround(data.surround ?? null);
          setSurroundLoading(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setSurroundLoading(false);
        });
    }, 320);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [hydrated, place.province, place.city, place.district, circleId, inputs.address]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 1) {
      setHits([]);
      return;
    }
    const engine = offlineEngine();
    if (engine) {
      const timer = window.setTimeout(() => {
        setHits(engine.search(text, place));
        setHitIndex(0);
      }, 80);
      return () => window.clearTimeout(timer);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ q: text, province: place.province, city: place.city, district: place.district });
      void fetch(`/api/districts?${params}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { hits?: SearchHit[] };
          setHits(data.hits ?? []);
          setHitIndex(0);
        })
        .catch(() => undefined);
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, place.province, place.city, place.district]);

  useEffect(() => {
    if (offlineEngine()) return;
    if (city.districts.length !== 1 || city.districts[0]?.name !== "中心城区") return;
    const controller = new AbortController();
    const params = new URLSearchParams({ province: province.name, city: city.name });
    void fetch(`/api/districts?${params}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { source?: string; districts?: Province["cities"][number]["districts"] };
        if (data.source !== "amap" || !data.districts || data.districts.length < 2) return;
        const districts = data.districts;
        setGeo((current) =>
          current.map((item) =>
            item.name !== province.name
              ? item
              : {
                  ...item,
                  cities: item.cities.map((entry) => (entry.name === city.name ? { ...entry, districts } : entry)),
                },
          ),
        );
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [province.name, city.name, city.districts]);

  async function loadCircles(next: PlaceRef, focusId?: string) {
    setLoading(true);
    setPlace(next);
    try {
      const engine = offlineEngine();
      let data: CircleListPayload;
      if (engine) {
        data = engine.circles(next);
      } else {
        const params = new URLSearchParams({ province: next.province, city: next.city, district: next.district });
        const response = await fetch(`/api/circles?${params}`);
        if (!response.ok) throw new Error("load");
        data = (await response.json()) as CircleListPayload;
      }
      setList(data);
      setLiveSource(data.source);
      const focus = data.circles.find((item) => item.id === focusId) ?? data.circles[0];
      if (focus) applyCard(focus, false);
      if (focusId) {
        setExpandedId(focusId);
        window.setTimeout(() => {
          document.getElementById(`circle-${focusId}`)?.scrollIntoView({ block: "center" });
        }, 60);
      }
    } catch {
      setToast("商圈没有加载出来，请再试一次");
    } finally {
      setLoading(false);
    }
  }

  function applyCard(card: CircleCard, openEvaluate: boolean) {
    setCircleId(card.id);
    setBaseline(card.baseline);
    setInputs(card.prefill);
    setExpandedId(card.id);
    if (openEvaluate) openTab("evaluate");
  }

  function openTab(next: Tab) {
    setTab(next);
    window.scrollTo(0, 0);
  }

  function choosePlace(next: PlaceRef) {
    void loadCircles(next);
    setQuery("");
    setHits([]);
  }

  function onProvince(name: string) {
    const nextProvince = geo.find((item) => item.name === name) ?? geo[0];
    const nextCity = nextProvince.cities[0];
    const nextDistrict = nextCity.districts[0];
    choosePlace({ province: nextProvince.name, city: nextCity.name, district: nextDistrict.name });
  }

  function onCity(name: string) {
    const nextCity = province.cities.find((item) => item.name === name) ?? province.cities[0];
    choosePlace({ province: province.name, city: nextCity.name, district: nextCity.districts[0].name });
  }

  function onDistrict(name: string) {
    choosePlace({ province: province.name, city: city.name, district: name });
  }

  function useHit(hit: SearchHit) {
    const raw = query.trim();
    setQuery("");
    setHits([]);
    if (hit.kind === "custom") {
      void loadCircles({ province: hit.province, city: hit.city, district: hit.district }).then(() => {
        setInputs((current) => ({ ...current, address: raw }));
        setCircleId(undefined);
        openTab("evaluate");
      });
      return;
    }
    void loadCircles(
      { province: hit.province, city: hit.city, district: hit.district },
      hit.circleId,
    ).then(() => {
      if (hit.kind === "circle") openTab("circles");
    });
  }

  function addSpot(label: string, spotBaseline: Baseline, spotInputs: EvalInput, spotResult: EvalResult) {
    const id = spotBaseline.circleId && spotInputs.address === spotBaseline.name ? spotBaseline.circleId : `${spotBaseline.district}-${label}`;
    const exists = spots.some((spot) => spot.id === id);
    if (!exists && spots.length >= 4) {
      setToast("最多对比 4 个点位，请先移除一个");
      return;
    }
    const spot: SavedSpot = {
      id,
      savedAt: Date.now(),
      label,
      place,
      sinking: spotBaseline.sinking,
      inputs: spotInputs,
      baseline: spotBaseline,
      result: spotResult,
    };
    setSpots((current) => {
      const index = current.findIndex((item) => item.id === id);
      if (index >= 0) {
        const copy = [...current];
        copy[index] = spot;
        return copy;
      }
      return [...current, spot];
    });
    setCheckSpotId(id);
    setToast(exists ? "已更新这个对比点位" : "已加入对比");
  }

  async function copyReport() {
    const text = buildReport({
      meta: boot.meta,
      list,
      spots,
      checks,
      notes,
      activeId: checkSpotId,
    });
    try {
      await navigator.clipboard.writeText(text);
      setToast("已复制，可粘贴到微信或飞书");
    } catch {
      setReportText(text);
    }
  }

  const packaged = offlineEngine() !== null;
  const modeLabel = boot.meta.amapConfigured ? (liveSource === "amap" ? "高德校正" : "高德优先") : "示例数据";

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-head">
          <div className="brand">
            <span className="seal">甲</span>
            <div>
              <strong>甲址</strong>
              <em>美甲店商圈选址</em>
            </div>
          </div>
        </div>
        <nav className="side-nav" aria-label="功能">
          <TabButton id="circles" tab={tab} label="找商圈" onClick={openTab} />
          <TabButton id="evaluate" tab={tab} label="测点位" onClick={openTab} />
          <TabButton id="compare" tab={tab} label="对比踩点" count={spots.length} onClick={openTab} />
        </nav>
        <button className="mode-btn" type="button" onClick={() => setModeOpen(true)}>
          <span className={boot.meta.amapConfigured ? "mode-dot live" : "mode-dot"} />
          {modeLabel}
        </button>
        <p className="quiet">中低端美甲默认写字楼或公寓工作室，月租多在 1000–3000。先看片区，再按营业额扣点算保本。</p>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="brand">
            <span className="seal">甲</span>
            <div>
              <strong>甲址</strong>
              <em>美甲店商圈选址</em>
            </div>
          </div>
          <button className="mode-btn" type="button" onClick={() => setModeOpen(true)}>
            <span className={boot.meta.amapConfigured ? "mode-dot live" : "mode-dot"} />
            {modeLabel}
          </button>
        </header>
        {packaged ? <p className="banner">当前是示例数据。这个页面可以下载后用浏览器离线打开，文件里没有地图密钥。</p> : null}
        <div className="location">
          <div className="loc-grid">
            <label className="field">
              省 / 直辖市
              <select value={province.name} onChange={(event) => onProvince(event.target.value)} aria-label="选择省">
                {geo.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              市
              <select value={city.name} onChange={(event) => onCity(event.target.value)} aria-label="选择市">
                {province.cities.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              区 / 县
              <select value={place.district} onChange={(event) => onDistrict(event.target.value)} aria-label="选择区县">
                {city.districts.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                    {item.sinking ? " · 县" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              商圈
              <select
                value={circleId ?? ""}
                onChange={(event) => {
                  const card = list.circles.find((item) => item.id === event.target.value);
                  if (card) applyCard(card, false);
                  else setCircleId(undefined);
                }}
                aria-label="选择商圈"
              >
                <option value="">全部商圈</option>
                {list.circles.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="search-wrap">
            <label className="field">
              搜索区县、商圈或地址
              <input
                value={query}
                placeholder="试试临海、春熙路、大理古城，或直接写地址"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setHitIndex((index) => Math.min(hits.length - 1, index + 1));
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setHitIndex((index) => Math.max(0, index - 1));
                  } else if (event.key === "Enter" && hits[hitIndex]) {
                    event.preventDefault();
                    useHit(hits[hitIndex]);
                  } else if (event.key === "Escape") setHits([]);
                }}
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls="search-hits"
              />
            </label>
            {hits.length > 0 ? (
              <div className="hits" id="search-hits" role="listbox">
                {hits.map((hit, index) => (
                  <button
                    key={`${hit.kind}-${hit.label}-${hit.district}-${index}`}
                    className={index === hitIndex ? "hit active" : "hit"}
                    type="button"
                    onClick={() => useHit(hit)}
                    role="option"
                    aria-selected={index === hitIndex}
                  >
                    <span>{hit.label}</span>
                    <small>{hit.detail}</small>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="quick">
            {boot.quick.map((item) => (
              <button
                key={item.label}
                className={samePlace(place, item) && item.circleId === circleId ? "chip active" : "chip"}
                type="button"
                onClick={() => void loadCircles(item, item.circleId)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {loading ? <div className="loading" /> : null}
          <p className="quiet" style={{ marginTop: 8 }}>
            {placeTitle(place)} · {list.place.tierLabel}
            {city.districts.length === 1 && city.districts[0]?.name === "中心城区"
              ? " · 这个市还没细分到区县，可以直接搜索县名或具体地址"
              : ""}
          </p>
        </div>

        <div style={{ marginTop: 14 }}>
          {tab === "circles" ? (
            <CirclePanel
              list={list}
              shown={shown}
              sort={sort}
              type={type}
              grain={grain}
              expandedId={expandedId}
              comparedIds={spots.map((spot) => spot.id)}
              onSort={setSort}
              onType={setType}
              onGrain={setGrain}
              onToggle={(id) => setExpandedId((current) => (current === id ? undefined : id))}
              onCompare={(card) => {
                const scored = evaluate(card.baseline, card.prefill);
                addSpot(card.name, card.baseline, card.prefill, scored);
              }}
              onEvaluate={(card) => applyCard(card, true)}
            />
          ) : null}
          {tab === "evaluate" ? (
            <EvaluatePanel
              baseline={baseline}
              inputs={inputs}
              result={result}
              error={parsed.ok ? null : parsed.error}
              hint={baseline.sinking ? "县和县级市优先看核心片区外溢的公寓或写字楼，月租按 1000–3000 问，并用踩点清单核对上楼、办照、水电和团购价。" : null}
              surround={surround}
              surroundLoading={surroundLoading}
              onChange={(next) => {
                const card = list.circles.find((item) => item.id === circleId);
                if (card && next.address !== card.name) setCircleId(undefined);
                setInputs(next);
              }}
              onSave={() => {
                if (!parsed.ok || !result) return;
                addSpot(inputs.address?.trim() || baseline.name, baseline, parsed.value, result);
              }}
              onReset={() => {
                const card = list.circles.find((item) => item.id === circleId) ?? list.circles[0];
                if (card) applyCard(card, false);
              }}
            />
          ) : null}
          {tab === "compare" ? (
            <ComparePanel
              spots={spots}
              checks={checks}
              notes={notes}
              activeId={checkSpotId}
              period={period}
              sinking={Boolean(list.hint) || spots.some((spot) => spot.sinking)}
              onActive={setCheckSpotId}
              onPeriod={setPeriod}
              onCheck={(id, checked) => {
                if (!checkSpotId && !spots[0]) return;
                const spotId = checkSpotId ?? spots[0].id;
                setChecks((current) => ({ ...current, [spotId]: { ...current[spotId], [id]: checked } }));
              }}
              onNote={(id, note) => {
                const spotId = checkSpotId ?? spots[0]?.id;
                if (!spotId) return;
                setNotes((current) => ({ ...current, [spotId]: { ...current[spotId], [id]: note } }));
              }}
              onGeneral={(note) => {
                const spotId = checkSpotId ?? spots[0]?.id;
                if (!spotId) return;
                setNotes((current) => ({ ...current, [spotId]: { ...current[spotId], _general: note } }));
              }}
              onRemove={(id) => {
                setSpots((current) => current.filter((spot) => spot.id !== id));
                if (checkSpotId === id) setCheckSpotId(undefined);
              }}
              onCopy={() => void copyReport()}
              onBrowse={() => openTab("circles")}
            />
          ) : null}
        </div>
      </div>
      <nav className="tabbar" aria-label="功能">
        <TabButton id="circles" tab={tab} label="找商圈" onClick={openTab} />
        <TabButton id="evaluate" tab={tab} label="测点位" onClick={openTab} />
        <TabButton id="compare" tab={tab} label="对比" count={spots.length} onClick={openTab} />
      </nav>
      {toast ? <div className="toast">{toast}</div> : null}
      {modeOpen ? (
        <div className="sheet-back" onClick={() => setModeOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="mode-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="mode-title">{boot.meta.amapConfigured ? "已配置高德，只展示返回的点" : "当前未接通高德实测"}</h2>
            <p>
              没有高德 Key 时，只展示公开商圈名录（46319943/BusinessDistrict），不编造周边门店数和画像。经营账用你填的租金、客单和工位假设。美团/抖音的团购价和销量要你自己录入，不填就不下竞品结论。
            </p>
            <p>公开商圈名来自 Luoyun 的 BusinessDistrict（46319943/BusinessDistrict，Apache-2.0）。</p>
            {process.env.JIAZHI_OFFLINE === "1" ? (
              <p>这一份是离线页面，没有高德实测。可以做经营算账和落地核验，不会生成虚构门店。</p>
            ) : (
              <>
                <p>
                  配置环境变量 AMAP_WEB_KEY 后，500 米、1 公里、3 公里内只列出高德返回的写字楼、公寓、商场、高校、交通和美甲美睫店，以及直线距离。高德没返回时留空，不用示例店补上。
                </p>
                <p>Key 只留在服务端，不会发到浏览器。检索词是你选的区县和地址。</p>
              </>
            )}
            <button className="primary" type="button" onClick={() => setModeOpen(false)}>
              知道了
            </button>
          </div>
        </div>
      ) : null}
      {reportText ? (
        <div className="sheet-back" onClick={() => setReportText(null)}>
          <div className="report-box" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <h2>复制选址报告</h2>
            <p className="quiet">浏览器没有开放剪贴板，下面的文字已经选好，长按或 Ctrl+C 即可。</p>
            <textarea readOnly value={reportText} onFocus={(event) => event.currentTarget.select()} />
            <button className="primary" type="button" onClick={() => setReportText(null)}>
              关闭
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TabButton({
  id,
  tab,
  label,
  count,
  onClick,
}: {
  id: Tab;
  tab: Tab;
  label: string;
  count?: number;
  onClick: (tab: Tab) => void;
}) {
  return (
    <button type="button" aria-current={tab === id ? "page" : undefined} onClick={() => onClick(id)}>
      {label}
      {count ? <span className="badge">{count}</span> : null}
    </button>
  );
}
