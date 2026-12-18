"use client";

import { useEffect, useMemo, useState } from "react";
import { PandaPage } from "./panda-page";
import { evaluate } from "../lib/model";
import { customerMarkdown } from "../lib/share";
import { emptyDraft, quoteDraft, type DealDraft } from "../lib/quote";
import { customerProposalHtml, downloadProposal } from "../lib/proposal-html";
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
  const [expandedId, setExpandedId] = useState<string | undefined>(initialCard?.id);
  const [circleId, setCircleId] = useState<string | undefined>(initialCard?.id);
  const [baseline, setBaseline] = useState<Baseline | undefined>(initialCard?.baseline);
  const [address, setAddress] = useState(initialCard?.name ?? "");
  const [draft, setDraft] = useState<DealDraft>(emptyDraft);
  const [view, setView] = useState<"internal" | "customer">("internal");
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
  const [liveSource, setLiveSource] = useState(boot.list.source);
  const [surround, setSurround] = useState<SurroundReport | null>(null);
  const [surroundLoading, setSurroundLoading] = useState(true);

  const province = geo.find((item) => item.name === place.province) ?? geo[0];
  const city = province.cities.find((item) => item.name === place.city) ?? province.cities[0];
  const quote = useMemo(() => quoteDraft(draft), [draft]);
  const checkKey = circleId || address || "current";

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
      const data = engine.surround({
        province: place.province,
        city: place.city,
        district: place.district,
        circleId,
        address,
      });
      setSurround(data);
      setSurroundLoading(false);
      return;
    }
    const controller = new AbortController();
    setSurroundLoading(true);
    const timer = window.setTimeout(() => {
      void fetch("/api/surround", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          province: place.province,
          city: place.city,
          district: place.district,
          circleId,
          address,
        }),
      })
        .then(async (response) => {
          if (controller.signal.aborted) return;
          if (!response.ok) {
            setSurroundLoading(false);
            return;
          }
          const data = (await response.json()) as SurroundReport;
          setSurround(data);
          setLiveSource(data.source === "amap" ? "amap" : "sample");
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
  }, [hydrated, place.province, place.city, place.district, circleId, address]);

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
      if (focus) applyCard(focus);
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

  function applyCard(card: CircleCard) {
    setCircleId(card.id);
    setBaseline(card.baseline);
    setAddress(card.name);
    setExpandedId(card.id);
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
        setAddress(raw);
        setCircleId(undefined);
      });
      return;
    }
    void loadCircles(
      { province: hit.province, city: hit.city, district: hit.district },
      hit.circleId,
    );
  }

  function addSpot(label: string, spotBaseline: Baseline, spotInputs: EvalInput, spotResult: EvalResult, deal?: DealDraft) {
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
      deal,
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

  function currentInput(): EvalInput {
    const rent = Number(draft.rent);
    return {
      shopType: "写字楼工作室",
      area: Number(draft.area) || 28,
      rent: Number.isFinite(rent) && rent > 0 ? rent : 2200,
      ticket: Number(draft.ticket) || 88,
      techs: Math.max(1, Math.round(Number(draft.techs) || 2)),
      investment: Number(draft.investment) || 4,
      address,
      utilities: draft.utilities.trim() ? Number(draft.utilities) : undefined,
      ordersPerTech: draft.ordersPerTech.trim() ? Number(draft.ordersPerTech) : undefined,
      price1: draft.price1.trim() ? Number(draft.price1) : undefined,
      price2: draft.price2.trim() ? Number(draft.price2) : undefined,
      price3: draft.price3.trim() ? Number(draft.price3) : undefined,
      volumeBand: draft.volumeBand,
      nearbyStudios: draft.nearby.trim() ? Number(draft.nearby) : undefined,
      brandRate: draft.brandRate,
      materialRate: draft.materialRate,
      managerRate: draft.managerRate,
    };
  }

  function saveCurrent() {
    if (quote.rent === null || !baseline) {
      setToast("先填写 800–5000 元的月租，再放入对比");
      return;
    }
    const spotInputs = { ...currentInput(), rent: quote.rent };
    addSpot(address.trim() || baseline.name, baseline, spotInputs, evaluate(baseline, spotInputs), { ...draft });
  }

  function exportProposal() {
    downloadProposal(
      "PandaJOJO热门商圈选址-客户提案.html",
      customerProposalHtml({
        place: placeTitle(place),
        circle: list.circles.find((item) => item.id === circleId)?.name ?? "",
        address,
        floor: draft.floor,
        draft,
        surround,
        checks: checks[checkKey] ?? {},
      }),
    );
    setToast("已下载离线提案");
  }

  async function copyShare() {
    if (!baseline) return;
    const text = customerMarkdown({
      place: placeTitle(place),
      circle: list.circles.find((item) => item.id === circleId)?.name ?? "",
      address,
      floor: draft.floor,
      draft,
      quote,
      surround,
      checks: checks[checkKey] ?? {},
    });
    try {
      await navigator.clipboard.writeText(text);
      setToast("已复制，可粘贴到微信或飞书");
    } catch {
      setReportText(text);
    }
  }

  const modeLabel = boot.meta.amapConfigured ? (liveSource === "amap" ? "高德实测" : "高德未返回") : "未获取高德实测数据";

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="seal">PJ</span>
          <div>
            <strong>PandaJOJO热门商圈选址</strong>
            <em>招商谈判 · 可转发给加盟商</em>
          </div>
        </div>
        <button className="mode-btn" type="button" onClick={() => setModeOpen(true)}>
          <span className={liveSource === "amap" ? "mode-dot live" : "mode-dot"} />
          {modeLabel}
        </button>
      </header>
      <div className="location">
        <div className="loc-grid">
          <label className="field">
            省 / 直辖市
            <select value={province.name} onChange={(event) => onProvince(event.target.value)} aria-label="选择省">
              {geo.map((item) => (
                <option key={item.name} value={item.name}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            市
            <select value={city.name} onChange={(event) => onCity(event.target.value)} aria-label="选择市">
              {province.cities.map((item) => (
                <option key={item.name} value={item.name}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            区 / 县
            <select value={place.district} onChange={(event) => onDistrict(event.target.value)} aria-label="选择区县">
              {city.districts.map((item) => (
                <option key={item.name} value={item.name}>{item.name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="search-wrap">
          <label className="field">
            搜索商圈或楼宇
            <input
              value={query}
              placeholder="商圈名或地址"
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
        {loading ? <div className="loading" /> : null}
      </div>
      <PandaPage
        placeLabel={placeTitle(place)}
        geo={geo}
        place={place}
        onPlace={(next) => choosePlace(next)}
        circles={list.circles}
        circleId={circleId}
        address={address}
        onAddress={setAddress}
        onCircle={(id) => {
          const card = list.circles.find((item) => item.id === id);
          if (card) applyCard(card);
          else setCircleId(undefined);
        }}
        draft={draft}
        onDraft={setDraft}
        surround={surround}
        surroundLoading={surroundLoading}
        view={view}
        onView={setView}
        spots={spots}
        onSave={saveCurrent}
        onRemove={(id) => {
          setSpots((current) => current.filter((spot) => spot.id !== id));
          if (checkSpotId === id) setCheckSpotId(undefined);
        }}
        checks={checks[checkKey] ?? {}}
        onCheck={(id, checked) => setChecks((current) => ({ ...current, [checkKey]: { ...current[checkKey], [id]: checked } }))}
        onShare={() => void copyShare()}
        onExport={exportProposal}
      />
      {toast ? <div className="toast">{toast}</div> : null}
      {modeOpen ? (
        <div className="sheet-back" onClick={() => setModeOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="mode-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="mode-title">{modeLabel}</h2>
            <p>没有高德结果时，页面只写「未获取高德实测数据」，不编造门店。经营数字要么是你录入的，要么按财务公式计算。</p>
            <button className="primary" type="button" onClick={() => setModeOpen(false)}>知道了</button>
          </div>
        </div>
      ) : null}
      {reportText ? (
        <div className="sheet-back" onClick={() => setReportText(null)}>
          <div className="report-box" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <h2>客户提案</h2>
            <p className="quiet">剪贴板不可用。文字已选中，可直接复制转发。</p>
            <textarea readOnly value={reportText} onFocus={(event) => event.currentTarget.select()} />
            <button className="primary" type="button" onClick={() => setReportText(null)}>关闭</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
