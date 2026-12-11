import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Award, BarChart3, Bot, Calendar, Globe, Search, Swords, Trophy, Zap } from "lucide-react";
import PlayerModal from "./components/PlayerModal.jsx";
import H2HView from "./components/H2HView.jsx";
import TournamentsView from "./components/TournamentsView.jsx";
import InsightsView from "./components/InsightsView.jsx";
import AiAnalystView from "./components/AiAnalystView.jsx";
import StatusPill from "./components/StatusPill.jsx";
import StatusTimeline from "./components/StatusTimeline.jsx";
import { TRANSLATIONS, formatT } from "./i18n.js";

const isLocal =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

const NETLIFY_REFRESH_URL = "https://wst-snooker-analytics.netlify.app/api/refresh";

function getRefreshEndpoint() {
  if (typeof window === "undefined") return "/api/refresh";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith("netlify.app")) {
    return "/api/refresh";
  }
  return NETLIFY_REFRESH_URL;
}

export default function App() {
  const [data, setData] = useState(null);
  const [matches, setMatches] = useState([]);
  const [matchesLoaded, setMatchesLoaded] = useState(false);
  const matchesLoadingRef = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState("idle");
  const [syncUpdatedCount, setSyncUpdatedCount] = useState(null);
  const syncTimerRef = useRef(null);
  const [lang, setLang] = useState("zh");
  const [tab, setTab] = useState("rankings");
  const [filterMode, setFilterMode] = useState("all");
  const [rankMode, setRankMode] = useState("official");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("rank");
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [champMode, setChampMode] = useState("active");
  const [allTimeFilter, setAllTimeFilter] = useState("all");
  const [h2hA, setH2hA] = useState("Zhao Xintong");
  const [h2hB, setH2hB] = useState("Xiao Guodong");

  const t = TRANSLATIONS[lang];
  const pName = (p) => (lang === "zh" ? p?.nameZh || p?.name : p?.name) || "-";

  const loadMatches = useCallback(async (force = false) => {
    if ((matchesLoaded && !force) || matchesLoadingRef.current) return;
    matchesLoadingRef.current = true;
    try {
      const res = await fetch("./data/snooker_matches.json");
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) {
          setMatches(list);
          setMatchesLoaded(true);
        }
      }
    } catch {
      // Keep existing matches if offline
    } finally {
      matchesLoadingRef.current = false;
    }
  }, [matchesLoaded]);

  const tournamentsRef = useRef([]);
  useEffect(() => {
    tournamentsRef.current = data?.tournaments || [];
  }, [data?.tournaments]);

  const syncLive = useCallback(async () => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    setSyncing(true);
    setSyncStatus("syncing");
    setSyncUpdatedCount(null);
    try {
      let endpoint = getRefreshEndpoint();
      const tList = tournamentsRef.current;
      if (!isLocal && tList.length) {
        const now = Date.now();
        const startCut = new Date(now - 14 * 86400000).toISOString().slice(0, 10);
        const endCut = new Date(now + 7 * 86400000).toISOString().slice(0, 10);
        const activeTids = tList
          .filter((tr) => tr.status === "Live" || (tr.startDate && tr.startDate <= endCut && (tr.endDate || tr.startDate) >= startCut))
          .slice(0, 5)
          .map((tr) => tr.id);
        if (activeTids.length) {
          endpoint += `?tids=${encodeURIComponent(activeTids.join(","))}`;
        }
      }

      const res = await fetch(endpoint);
      if (res.ok) {
        const fresh = await res.json();
        if (fresh?.players) {
          setData(fresh);
          if (matchesLoaded) await loadMatches(true);
          setSyncStatus("success");
        } else if (fresh?.mode === "patch") {
          setData((prev) => {
            if (!prev) return prev;
            const wrMap = new Map((fresh.worldRankings || []).map((r) => [r.name, r]));
            const nextPlayers = (prev.players || [])
              .map((p) => {
                const wr = wrMap.get(p.name);
                return wr ? { ...p, rank: wr.pos ?? p.rank, prizeMoney: wr.prizeMoney ?? p.prizeMoney } : p;
              })
              .sort((a, b) => (a.rank || 999) - (b.rank || 999));

            const oyMap = new Map((fresh.oneYearList || []).map((r) => [r.name, r]));
            const nextOneYear = (prev.oneYearList || []).map((item) => {
              const oy = oyMap.get(item.name);
              return oy ? { ...item, pos: oy.pos ?? item.pos, prizeMoney: oy.prizeMoney ?? item.prizeMoney } : item;
            });

            return {
              ...prev,
              generatedAt: fresh.generatedAt || prev.generatedAt,
              players: nextPlayers,
              oneYearList: nextOneYear,
            };
          });

          if (fresh.matchUpdates?.length) {
            const patchMap = new Map(fresh.matchUpdates.map((u) => [u.id, u]));
            setMatches((prev) =>
              prev.map((m) => {
                const u = patchMap.get(m.id);
                if (!u) return m;
                const wZh = u.w ? (u.w === m.hp ? m.hpZh : u.w === m.ap ? m.apZh : m.wZh) : m.wZh;
                return {
                  ...m,
                  hs: u.hs ?? m.hs,
                  as: u.as ?? m.as,
                  status: u.status || m.status,
                  w: u.w ?? m.w,
                  wZh: wZh ?? m.wZh,
                };
              })
            );
          }
          setSyncUpdatedCount(fresh.matchUpdates?.length || 0);
          setSyncStatus("success");
        } else {
          setSyncStatus("idle");
        }
        syncTimerRef.current = setTimeout(() => {
          setSyncStatus("idle");
          setSyncUpdatedCount(null);
        }, 4000);
      } else {
        setSyncStatus("error");
      }
    } catch {
      // Keep existing loaded data if offline
      setSyncStatus("error");
    } finally {
      setSyncing(false);
    }
  }, [loadMatches, matchesLoaded]);

  const didInitRef = useRef(false);
  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      fetch("./data/snooker_core.json")
        .then((res) => res.json())
        .then((json) => {
          setData(json);
          if (isLocal) syncLive();
        });
    }
    if (!isLocal) return undefined;
    const timer = setInterval(syncLive, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [syncLive]);

  const players = data?.players || [];
  const tournaments = data?.tournaments || [];

  const ongoingTournament = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return tournaments.find((item) => {
      if ((item.liveCount || 0) > 0) return true;
      if (item.winner) return false;
      if (item.matchCount > 0 && item.completedCount >= item.matchCount) return false;
      return Boolean(item.startDate && item.endDate && todayStr >= item.startDate && todayStr <= item.endDate);
    });
  }, [tournaments]);

  useEffect(() => {
    if (data && (tab !== "rankings" || selectedPlayer || ongoingTournament)) {
      loadMatches();
    }
  }, [data, tab, selectedPlayer, ongoingTournament, loadMatches]);

  const filteredPlayers = useMemo(() => {
    let list = players.map((p) => ({
      ...p,
      titles: p.career?.rankingTitles ?? 0,
      displayRank: rankMode === "live" ? (p.liveRank ?? p.rank) : p.rank,
      displayPrize: rankMode === "live" ? (p.livePrizeMoney ?? p.prizeMoney) : p.prizeMoney,
    }));
    if (filterMode === "chn") {
      list = list.filter((p) => p.country === "CHN");
    } else if (filterMode === "top16") {
      list = list.filter((p) => p.displayRank && p.displayRank <= 16);
    } else if (filterMode === "qualified") {
      list = list.filter((p) => p.matches >= 15);
    } else if (filterMode === "champions") {
      list = list.filter((p) => p.titles > 0);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameZh && p.nameZh.toLowerCase().includes(q)) ||
          p.country.toLowerCase().includes(q) ||
          (p.countryZh && p.countryZh.toLowerCase().includes(q)) ||
          (p.nickname && p.nickname.toLowerCase().includes(q)) ||
          (p.nicknameZh && p.nicknameZh.toLowerCase().includes(q))
      );
    }
    const effectiveKey =
      sortKey === "rank" ? "displayRank" : sortKey === "prizeMoney" ? "displayPrize" : sortKey;
    return [...list].sort((a, b) => {
      const va = a[effectiveKey] ?? (sortAsc ? 999999 : -1);
      const vb = b[effectiveKey] ?? (sortAsc ? 999999 : -1);
      if (typeof va === "string" && typeof vb === "string") {
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortAsc ? va - vb : vb - va;
    });
  }, [players, filterMode, rankMode, search, sortKey, sortAsc]);

  const topChampions = useMemo(() => {
    return [...players]
      .filter((p) => (p.career?.rankingTitles ?? 0) > 0)
      .sort((a, b) => (b.career?.rankingTitles ?? 0) - (a.career?.rankingTitles ?? 0) || (b.career?.tripleCrownTitles ?? 0) - (a.career?.tripleCrownTitles ?? 0))
      .slice(0, 10);
  }, [players]);

  const allTimeChampions = data?.allTimeChampions || [];
  const filteredAllTime = useMemo(() => {
    if (allTimeFilter === "active") return allTimeChampions.filter((c) => c.active);
    if (allTimeFilter === "retired") return allTimeChampions.filter((c) => !c.active);
    return allTimeChampions;
  }, [allTimeChampions, allTimeFilter]);

  const allTimePrize = data?.allTimePrize || [];
  const filteredPrize = useMemo(() => {
    if (allTimeFilter === "active") return allTimePrize.filter((c) => c.active);
    if (allTimeFilter === "retired") return allTimePrize.filter((c) => !c.active);
    return allTimePrize;
  }, [allTimePrize, allTimeFilter]);

  const allTime147 = data?.allTime147 || [];
  const filtered147 = useMemo(() => {
    if (allTimeFilter === "active") return allTime147.filter((c) => c.active);
    if (allTimeFilter === "retired") return allTime147.filter((c) => !c.active);
    return allTime147;
  }, [allTime147, allTimeFilter]);

  const allTimeCent = data?.allTimeCenturies || [];
  const filteredCent = useMemo(() => {
    if (allTimeFilter === "active") return allTimeCent.filter((c) => c.active);
    if (allTimeFilter === "retired") return allTimeCent.filter((c) => !c.active);
    return allTimeCent;
  }, [allTimeCent, allTimeFilter]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === "rank" || key === "ast");
    }
  };

  const openPlayerByName = (name) => {
    const found = players.find((p) => p.name === name);
    if (found) setSelectedPlayer(found);
  };

  const startCompare = (name) => {
    setH2hA(name);
    if (h2hB === name) {
      setH2hB(players.find((p) => p.name !== name)?.name || "Mark Selby");
    }
    setTab("h2h");
  };

  const completedCount = useMemo(
    () => matches.filter((m) => m.status === "Completed").length,
    [matches]
  );

  const topRankedPlayer = useMemo(() => {
    if (!players.length) return null;
    if (rankMode === "live") {
      return [...players].sort((a, b) => (a.liveRank ?? 999) - (b.liveRank ?? 999))[0];
    }
    return players[0];
  }, [players, rankMode]);

  const topWinRatePlayer = useMemo(() => {
    return [...players]
      .filter((p) => p.matches >= 15)
      .sort((a, b) => b.winRate - a.winRate)[0];
  }, [players]);

  const topCenturyPlayer = useMemo(() => {
    return [...players].sort((a, b) => (b.centuries || 0) - (a.centuries || 0))[0];
  }, [players]);

  const ongoingLiveMatches = useMemo(() => {
    if (!ongoingTournament || !matches.length) return [];
    return matches
      .filter((m) => m.tid === ongoingTournament.id && m.status === "Live")
      .slice(0, 4);
  }, [ongoingTournament, matches]);

  const ongoingRoundTimeline = useMemo(() => {
    if (!ongoingTournament?.rounds?.length || !matches.length) return [];
    const tidMatches = matches.filter((m) => m.tid === ongoingTournament.id);
    return ongoingTournament.rounds.map((r) => {
      const rMatches = tidMatches.filter((m) => m.round === r);
      const completed = rMatches.filter((m) => m.status === "Completed").length;
      const live = rMatches.filter((m) => m.status === "Live").length;
      let status = "scheduled";
      if (live > 0 || (completed > 0 && completed < rMatches.length)) status = "live";
      else if (rMatches.length > 0 && completed === rMatches.length) status = "completed";
      const matchWithZh = rMatches.find((m) => m.roundZh);
      return {
        id: r,
        label: lang === "zh" && matchWithZh ? matchWithZh.roundZh : r,
        meta: rMatches.length > 0 ? `${completed}/${rMatches.length}` : undefined,
        status,
      };
    });
  }, [ongoingTournament, matches, lang]);

  if (!data) {
    return (
      <div className="app-shell" style={{ display: "grid", placeItems: "center", minHeight: "80vh" }}>
        <div style={{ color: "var(--gold)", fontFamily: "var(--font-display)", fontSize: 18 }}>
          {t.loading}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">147</div>
          <div>
            <h1>WST Snooker Analytics</h1>
            <p>
              {t.brandSub}
              {data.updatedAt ? ` · ${t.lastUpdated} ${data.updatedAt}` : ""}
            </p>
          </div>
        </div>

        <div className="controls-row">
          <nav className="nav-tabs">
            <button className={`nav-tab ${tab === "rankings" ? "active" : ""}`} onClick={() => setTab("rankings")}>
              <Trophy size={15} />
              {t.tabRankings}
            </button>
            <button className={`nav-tab ${tab === "h2h" ? "active" : ""}`} onClick={() => setTab("h2h")}>
              <Swords size={15} />
              {t.tabH2h}
            </button>
            <button className={`nav-tab ${tab === "tournaments" ? "active" : ""}`} onClick={() => setTab("tournaments")}>
              <Calendar size={15} />
              {t.tabTournaments}
            </button>
            <button className={`nav-tab ${tab === "insights" ? "active" : ""}`} onClick={() => setTab("insights")}>
              <BarChart3 size={15} />
              {t.tabInsights}
            </button>
            <button className={`nav-tab ${tab === "ai" ? "active" : ""}`} onClick={() => setTab("ai")}>
              <Bot size={15} />
              {t.tabAi}
            </button>
          </nav>

          <StatusPill
            state={syncing ? "syncing" : syncStatus}
            label={
              syncing
                ? t.syncingBtn
                : syncStatus === "success"
                  ? t.syncDone
                  : syncStatus === "error"
                    ? t.syncError
                    : t.syncBtn
            }
            meta={
              syncStatus === "success" && syncUpdatedCount !== null
                ? formatT(t.syncUpdatedMeta, { n: syncUpdatedCount })
                : data.updatedAt || undefined
            }
            onClick={syncLive}
            disabled={syncing}
          />

          <button
            className="pill-btn active"
            onClick={() => setLang(lang === "zh" ? "en" : "zh")}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}
            aria-label="Switch language"
          >
            <Globe size={14} />
            {lang === "zh" ? "EN / 中文" : "中文 / EN"}
          </button>
        </div>
      </header>

      <section className="kpi-grid">
        <div
          className={`kpi-card ${topRankedPlayer ? "kpi-card--interactive" : ""}`}
          onClick={() => topRankedPlayer && setSelectedPlayer(topRankedPlayer)}
        >
          <div className="kpi-label">
            <span>{rankMode === "live" ? t.kpiLiveWorldNo1 : t.kpiWorldNo1}</span>
            <span className="kpi-tag">{rankMode === "live" ? "LIVE" : "NO.1"}</span>
          </div>
          <div className="kpi-value">{pName(topRankedPlayer)}</div>
          <div className="kpi-sub mono">
            £{((rankMode === "live" ? topRankedPlayer?.livePrizeMoney : topRankedPlayer?.prizeMoney) || 0).toLocaleString()}
          </div>
        </div>

        <div
          className={`kpi-card ${topWinRatePlayer ? "kpi-card--interactive" : ""}`}
          onClick={() => topWinRatePlayer && setSelectedPlayer(topWinRatePlayer)}
        >
          <div className="kpi-label">
            <span>{t.kpiWinRateKing}</span>
            <span className="kpi-tag">WIN%</span>
          </div>
          <div className="kpi-value">{pName(topWinRatePlayer)}</div>
          <div className="kpi-sub mono">
            {topWinRatePlayer?.winRate}% ({topWinRatePlayer?.wins}{t.winsShort}{topWinRatePlayer?.losses}{t.lossesShort})
          </div>
        </div>

        <div
          className={`kpi-card ${topCenturyPlayer ? "kpi-card--interactive" : ""}`}
          onClick={() => topCenturyPlayer && setSelectedPlayer(topCenturyPlayer)}
        >
          <div className="kpi-label">
            <span>{t.kpiCenturyKing}</span>
            <span className="kpi-tag">100S</span>
          </div>
          <div className="kpi-value">{pName(topCenturyPlayer)}</div>
          <div className="kpi-sub mono">
            {topCenturyPlayer?.centuries || 0} {t.kpiCenturiesUnit}
          </div>
        </div>

        <div className="kpi-card kpi-card--interactive" onClick={() => setTab("tournaments")}>
          <div className="kpi-label">
            <span>{t.kpiCompletedMatches}</span>
            <span className="kpi-tag">WST</span>
          </div>
          <div className="kpi-value mono">{(data.completedMatchesCount ?? completedCount).toLocaleString()}</div>
          <div className="kpi-sub">{formatT(t.kpiTournamentsSub, { n: tournaments.length })}</div>
        </div>
      </section>

      {tab === "rankings" && (
        <>
          {ongoingTournament && (
            <section className="live-pulse-banner">
              <div className="live-pulse-top">
                <div className="live-pulse-title">
                  <StatusPill
                    state="live"
                    size="sm"
                    label={t.ongoingBadge}
                    meta={`${ongoingTournament.completedCount}/${ongoingTournament.matchCount}`}
                  />
                  <span>{lang === "zh" ? ongoingTournament.nameZh || ongoingTournament.name : ongoingTournament.name}</span>
                  {ongoingTournament.startDate && (
                    <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 400 }}>
                      {ongoingTournament.startDate}
                      {ongoingTournament.endDate && ongoingTournament.endDate !== ongoingTournament.startDate
                        ? ` ~ ${ongoingTournament.endDate}`
                        : ""}
                    </span>
                  )}
                </div>
                <button className="pill-btn active" onClick={() => setTab("tournaments")}>
                  {t.liveBannerAction} →
                </button>
              </div>

              {ongoingLiveMatches.length > 0 && (
                <div className="live-pulse-matches">
                  {ongoingLiveMatches.map((m) => (
                    <div key={m.id} className="live-match-chip">
                      <span>{lang === "zh" ? m.hpZh || m.hp : m.hp}</span>
                      <span className="live-match-score mono">
                        {m.hs ?? 0} - {m.as ?? 0}
                      </span>
                      <span>{lang === "zh" ? m.apZh || m.ap : m.ap}</span>
                    </div>
                  ))}
                </div>
              )}

              {ongoingRoundTimeline.length > 0 && (
                <StatusTimeline items={ongoingRoundTimeline} onSelectItem={() => setTab("tournaments")} />
              )}
            </section>
          )}
          <section className="panel">
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div>
                <div className="panel-title">
                  <Award size={18} color="var(--gold)" />
                  {champMode === "active"
                    ? t.championsBoardTitle
                    : champMode === "alltime"
                      ? formatT(t.championsBoardAllTimeTitle, { n: filteredAllTime.length })
                      : champMode === "prize"
                        ? formatT(t.prizeBoardAllTimeTitle, { n: filteredPrize.length })
                        : champMode === "147"
                          ? formatT(t.board147Title, { n: filtered147.length })
                          : t.boardCentTitle}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  {champMode === "prize"
                    ? t.prizeBoardSub
                    : champMode === "147"
                      ? t.board147Sub
                      : champMode === "cent"
                        ? t.boardCentSub
                        : t.championsBoardSub}
                </div>
              </div>
              <div className="controls-row">
                <button
                  className={`pill-btn ${champMode === "active" ? "active" : ""}`}
                  onClick={() => setChampMode("active")}
                >
                  {t.championsModeActive}
                </button>
                <button
                  className={`pill-btn ${champMode === "alltime" ? "active" : ""}`}
                  onClick={() => setChampMode("alltime")}
                >
                  {t.championsModeAllTime}
                </button>
                <button
                  className={`pill-btn ${champMode === "prize" ? "active" : ""}`}
                  onClick={() => setChampMode("prize")}
                >
                  {t.championsModePrize}
                </button>
                <button
                  className={`pill-btn ${champMode === "147" ? "active" : ""}`}
                  onClick={() => setChampMode("147")}
                >
                  {t.championsMode147}
                </button>
                <button
                  className={`pill-btn ${champMode === "cent" ? "active" : ""}`}
                  onClick={() => setChampMode("cent")}
                >
                  {t.championsModeCent}
                </button>
              </div>
            </div>

            {champMode !== "active" && (
              <div className="controls-row" style={{ marginBottom: 12 }}>
                <button className={`pill-btn ${allTimeFilter === "all" ? "active" : ""}`} onClick={() => setAllTimeFilter("all")}>
                  {formatT(t.championsFilterAll, {
                    n:
                      champMode === "prize"
                        ? allTimePrize.length
                        : champMode === "147"
                          ? allTime147.length
                          : champMode === "cent"
                            ? allTimeCent.length
                            : allTimeChampions.length,
                  })}
                </button>
                <button className={`pill-btn ${allTimeFilter === "active" ? "active" : ""}`} onClick={() => setAllTimeFilter("active")}>
                  {t.championsFilterActiveOnly}
                </button>
                <button className={`pill-btn ${allTimeFilter === "retired" ? "active" : ""}`} onClick={() => setAllTimeFilter("retired")}>
                  {t.championsFilterRetiredOnly}
                </button>
              </div>
            )}

            {champMode === "active" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                  gap: 10,
                }}
              >
                {topChampions.map((p, idx) => (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPlayer(p)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 12,
                      background: "var(--bg-elevated)",
                      border: `1px solid ${idx < 3 ? "var(--border-bright)" : "var(--border)"}`,
                      cursor: "pointer",
                    }}
                  >
                    <span className="mono" style={{ fontWeight: 700, fontSize: 13, color: idx < 3 ? "var(--gold)" : "var(--text-muted)", width: 22 }}>
                      #{idx + 1}
                    </span>
                    {p.avatar && <img src={p.avatar} alt={pName(p)} className="avatar" loading="lazy" />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {pName(p)}
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                        <span style={{ color: "var(--gold)", fontWeight: 700 }}>{p.career?.rankingTitles ?? 0}{t.colTitles}</span>
                        {" · "}
                        {p.career?.runnerUps ?? 0}{t.colRunnerUps}
                        {" · "}
                        <span style={{ whiteSpace: "nowrap" }}>{t.colTripleCrown} {p.career?.tripleCrownTitles ?? 0}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : champMode === "alltime" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                  gap: 10,
                  maxHeight: 420,
                  overflowY: "auto",
                }}
              >
                {filteredAllTime.map((c, idx) => {
                  const actPlayer = c.active ? players.find((p) => p.name === c.name) : null;
                  return (
                    <div
                      key={c.name}
                      onClick={() => actPlayer && setSelectedPlayer(actPlayer)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 12,
                        background: "var(--bg-elevated)",
                        border: `1px solid ${idx < 5 ? "var(--border-bright)" : "var(--border)"}`,
                        cursor: actPlayer ? "pointer" : "default",
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700, fontSize: 13, color: idx < 5 ? "var(--gold)" : "var(--text-muted)", width: 26 }}>
                        #{idx + 1}
                      </span>
                      {c.avatar ? (
                        <img src={c.avatar} alt={c.nameZh} className="avatar" loading="lazy" />
                      ) : (
                        <div className="avatar" style={{ display: "grid", placeItems: "center", fontSize: 11, color: "var(--text-muted)" }}>
                          {(c.nameZh || c.name).slice(0, 1)}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {lang === "zh" ? c.nameZh || c.name : c.name}
                          </span>
                          <span className={c.active ? "badge-win" : "country-tag"} style={{ fontSize: 10, padding: "1px 5px" }}>
                            {c.active ? t.statusActiveTag : t.statusRetiredTag}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                          <span style={{ color: "var(--gold)", fontWeight: 700 }}>{c.titles}{t.colTitles}</span>
                          {c.worldTitles > 0 ? ` · ${t.worldTitlesShort} ${c.worldTitles}` : ""}
                          {c.firstYear ? ` · ${c.firstYear}~${c.latestYear}` : ""}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : champMode === "prize" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                  gap: 10,
                  maxHeight: 420,
                  overflowY: "auto",
                }}
              >
                {filteredPrize.map((c, idx) => {
                  const actPlayer = c.active ? players.find((p) => p.name === c.name) : null;
                  return (
                    <div
                      key={c.name}
                      onClick={() => actPlayer && setSelectedPlayer(actPlayer)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 12,
                        background: "var(--bg-elevated)",
                        border: `1px solid ${idx < 5 ? "var(--border-bright)" : "var(--border)"}`,
                        cursor: actPlayer ? "pointer" : "default",
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700, fontSize: 13, color: idx < 5 ? "var(--gold)" : "var(--text-muted)", width: 26 }}>
                        #{idx + 1}
                      </span>
                      {actPlayer?.avatar ? (
                        <img src={actPlayer.avatar} alt={c.nameZh} className="avatar" loading="lazy" />
                      ) : (
                        <div className="avatar" style={{ display: "grid", placeItems: "center", fontSize: 11, color: "var(--text-muted)" }}>
                          {(c.nameZh || c.name).slice(0, 1)}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {lang === "zh" ? c.nameZh || c.name : c.name}
                          </span>
                          <span className={c.active ? "badge-win" : "country-tag"} style={{ fontSize: 10, padding: "1px 5px" }}>
                            {c.active ? t.statusActiveTag : t.statusRetiredTag}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--gold)", fontWeight: 700, marginTop: 2 }}>
                          £{c.prizeMillion.toFixed(2)} {t.millionUnit}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                  gap: 10,
                  maxHeight: 420,
                  overflowY: "auto",
                }}
              >
                {(champMode === "147" ? filtered147 : filteredCent).map((c, idx) => {
                  const actPlayer = c.active ? players.find((p) => p.name === c.name) : null;
                  return (
                    <div
                      key={c.name}
                      onClick={() => actPlayer && setSelectedPlayer(actPlayer)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 12,
                        background: "var(--bg-elevated)",
                        border: `1px solid ${idx < 5 ? "var(--border-bright)" : "var(--border)"}`,
                        cursor: actPlayer ? "pointer" : "default",
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700, fontSize: 13, color: idx < 5 ? "var(--gold)" : "var(--text-muted)", width: 26 }}>
                        #{idx + 1}
                      </span>
                      {c.avatar ? (
                        <img src={c.avatar} alt={c.nameZh} className="avatar" loading="lazy" />
                      ) : (
                        <div className="avatar" style={{ display: "grid", placeItems: "center", fontSize: 11, color: "var(--text-muted)" }}>
                          {(c.nameZh || c.name).slice(0, 1)}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {lang === "zh" ? c.nameZh || c.name : c.name}
                          </span>
                          <span className={c.active ? "badge-win" : "country-tag"} style={{ fontSize: 10, padding: "1px 5px" }}>
                            {c.active ? t.statusActiveTag : t.statusRetiredTag}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--gold)", fontWeight: 700, marginTop: 2 }}>
                          {champMode === "147" ? `${c.count} ${t.unit147}` : `${c.threshold}${t.unitCentPlus}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div className="panel-title">
                  <Trophy size={18} color="var(--gold)" />
                  {formatT(t.rankingsTitle, { n: filteredPlayers.length })}
                </div>
                <div className="dm-mode-picker" role="group" aria-label="Ranking mode">
                  <button
                    type="button"
                    className={`dm-mode-btn ${rankMode === "official" ? "active" : ""}`}
                    onClick={() => {
                      setRankMode("official");
                      setSortKey("rank");
                      setSortAsc(true);
                    }}
                  >
                    {t.rankModeOfficial}
                  </button>
                  <button
                    type="button"
                    className={`dm-mode-btn ${rankMode === "live" ? "active" : ""}`}
                    onClick={() => {
                      setRankMode("live");
                      setSortKey("rank");
                      setSortAsc(true);
                    }}
                  >
                    {t.rankModeLive}
                  </button>
                </div>
              </div>

              <div className="controls-row">
                <div style={{ position: "relative" }}>
                  <Search
                    size={14}
                    color="var(--text-muted)"
                    style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }}
                  />
                  <input
                    className="input"
                    placeholder={t.searchPlayers}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ paddingLeft: 30, width: 210 }}
                  />
                </div>

                <button className={`pill-btn ${filterMode === "all" ? "active" : ""}`} onClick={() => { setFilterMode("all"); setSortKey("rank"); setSortAsc(true); }}>
                  {t.filterAll}
                </button>
                <button className={`pill-btn ${filterMode === "top16" ? "active" : ""}`} onClick={() => setFilterMode("top16")}>
                  {t.filterTop16}
                </button>
                <button className={`pill-btn ${filterMode === "chn" ? "active" : ""}`} onClick={() => setFilterMode("chn")}>
                  {t.filterChn}
                </button>
                <button className={`pill-btn ${filterMode === "qualified" ? "active" : ""}`} onClick={() => setFilterMode("qualified")}>
                  {t.filterQualified}
                </button>
                <button className={`pill-btn ${filterMode === "champions" ? "active" : ""}`} onClick={() => { setFilterMode("champions"); setSortKey("titles"); setSortAsc(false); }}>
                  {t.filterChampions}
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th onClick={() => handleSort("rank")}>{t.colRank}</th>
                    <th onClick={() => handleSort("name")}>{t.colPlayer}</th>
                    <th className="hide-mobile" onClick={() => handleSort("country")}>{t.colAssoc}</th>
                    <th className="hide-mobile" onClick={() => handleSort("prizeMoney")}>{t.colPrize}</th>
                    <th onClick={() => handleSort("titles")}>{t.colTitles}</th>
                    <th className="hide-mobile" onClick={() => handleSort("winRate")}>{t.colWinRate}</th>
                    <th className="hide-mobile" onClick={() => handleSort("wins")}>{t.colRecord}</th>
                    <th className="hide-mobile" onClick={() => handleSort("frameWinRate")}>{t.colFrameRate}</th>
                    <th className="hide-mobile" onClick={() => handleSort("centuries")}>{t.colCenturies}</th>
                    <th className="hide-mobile" onClick={() => handleSort("ast")}>{t.colAst}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlayers.map((p) => {
                    const delta = rankMode === "live" && p.rank && p.liveRank ? p.rank - p.liveRank : 0;
                    return (
                    <tr key={p.id} className="clickable-row" onClick={() => setSelectedPlayer(p)}>
                      <td className="mono" style={{ color: p.displayRank <= 16 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>
                        #{p.displayRank}
                        {delta !== 0 && (
                          <span style={{ fontSize: 10, marginLeft: 5, color: delta > 0 ? "var(--emerald)" : "var(--rose)" }}>
                            {delta > 0 ? `↑${delta}` : `↓${Math.abs(delta)}`}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="player-cell">
                          {p.avatar && <img src={p.avatar} alt={pName(p)} className="avatar" loading="lazy" />}
                          <div>
                            <div style={{ fontWeight: 600 }}>{pName(p)}</div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                              {lang === "zh" ? p.name : p.nickname || ""}
                            </div>
                            <div className="mobile-player-stats mono">
                              {lang === "zh" ? p.countryZh || p.country : p.country} · £{(p.displayPrize || 0).toLocaleString()} · {p.winRate}% · {p.centuries ?? 0} {t.colCenturies}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="hide-mobile">
                        <span className={`country-tag ${p.country === "CHN" ? "chn" : ""}`}>{lang === "zh" ? p.countryZh || p.country : p.country}</span>
                      </td>
                      <td className="mono hide-mobile">£{(p.displayPrize || 0).toLocaleString()}</td>
                      <td className="mono" style={{ color: p.titles > 0 ? "var(--gold)" : "var(--text-muted)", fontWeight: p.titles > 0 ? 700 : 400 }}>
                        {p.titles}
                      </td>
                      <td className="hide-mobile">
                        <div className="bar-track">
                          <div className="bar-fill" style={{ width: `${Math.min(100, p.winRate)}%` }} />
                        </div>
                        <span className="mono">{p.winRate}%</span>
                      </td>
                      <td className="mono hide-mobile" style={{ color: "var(--text-muted)" }}>
                        {p.wins}{t.winsShort} {p.losses}{t.lossesShort}
                      </td>
                      <td className="mono hide-mobile">{p.frameWinRate}%</td>
                      <td className="mono hide-mobile" style={{ color: "var(--gold)" }}>{p.centuries ?? "-"}</td>
                      <td className="mono hide-mobile">{p.ast ? `${p.ast}s` : "-"}</td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "h2h" && (
        <H2HView
          players={players}
          matches={matches}
          playerAName={h2hA}
          playerBName={h2hB}
          setPlayerAName={setH2hA}
          setPlayerBName={setH2hB}
          lang={lang}
        />
      )}

      {tab === "tournaments" && (
        <TournamentsView
          tournaments={tournaments}
          matches={matches}
          onSelectPlayerName={openPlayerByName}
          lang={lang}
        />
      )}

      {tab === "insights" && (
        <InsightsView
          players={players}
          matches={matches}
          oneYearList={data?.oneYearList || []}
          endOfSeasonList={data?.endOfSeasonList || []}
          betVictorList={data?.betVictorList || []}
          stats147={data?.stats147 || {}}
          onSelectPlayer={setSelectedPlayer}
          lang={lang}
        />
      )}

      {tab === "ai" && (
        <AiAnalystView
          players={players}
          matches={matches}
          onSelectPlayerName={openPlayerByName}
          lang={lang}
        />
      )}

      <PlayerModal
        player={selectedPlayer}
        matches={matches}
        onClose={() => setSelectedPlayer(null)}
        onCompare={startCompare}
        lang={lang}
      />
    </div>
  );
}
