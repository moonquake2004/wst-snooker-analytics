import React, { useMemo, useState } from "react";
import { Award, Flame, Gauge, ShieldAlert, Target, TrendingUp, Users, Zap } from "lucide-react";
import { TRANSLATIONS, formatT } from "../i18n.js";

export default function InsightsView({
  players,
  matches,
  oneYearList = [],
  endOfSeasonList = [],
  betVictorList = [],
  stats147 = {},
  onSelectPlayer,
  lang = "zh",
}) {
  const t = TRANSLATIONS[lang];
  const [hoveredDot, setHoveredDot] = useState(null);

  const pName = (p) => (lang === "zh" ? p?.nameZh || p?.name : p?.name) || "-";

  const playerMap = useMemo(() => {
    const m = {};
    players.forEach((p) => {
      m[p.name] = p;
    });
    return m;
  }, [players]);

  // 1. Style Quadrant (AST vs Win Rate for players with >= 10 matches and AST)
  const scatterPlayers = useMemo(
    () => players.filter((p) => p.ast && p.matches >= 10),
    [players]
  );

  const fastestTop5 = useMemo(
    () => [...players].filter((p) => p.ast && p.matches >= 10).sort((a, b) => a.ast - b.ast).slice(0, 5),
    [players]
  );

  const slowestTop5 = useMemo(
    () => [...players].filter((p) => p.ast && p.rank <= 32).sort((a, b) => b.ast - a.ast).slice(0, 5),
    [players]
  );

  // 2A. Decider Kings (full distance matches: hs + as === bo)
  const deciderKings = useMemo(() => {
    const rec = {};
    matches.forEach((m) => {
      if (m.status !== "Completed" || !m.bo || m.hs === null || m.as === null) return;
      if (m.hs + m.as !== m.bo || !m.w) return;
      [m.hp, m.ap].forEach((name) => {
        if (!rec[name]) rec[name] = { name, wins: 0, losses: 0 };
        if (m.w === name) rec[name].wins += 1;
        else rec[name].losses += 1;
      });
    });
    return Object.values(rec)
      .filter((r) => r.wins + r.losses >= 4)
      .map((r) => ({
        ...r,
        total: r.wins + r.losses,
        rate: Math.round((r.wins / (r.wins + r.losses)) * 1000) / 10,
        player: playerMap[r.name],
      }))
      .sort((a, b) => b.rate - a.rate || b.wins - a.wins)
      .slice(0, 10);
  }, [matches, playerMap]);

  // 2B. Biggest Upsets (rank gap >= 20)
  const biggestUpsets = useMemo(() => {
    const list = [];
    matches.forEach((m) => {
      if (m.status !== "Completed" || !m.w) return;
      const loserName = m.w === m.hp ? m.ap : m.hp;
      const wp = playerMap[m.w];
      const lp = playerMap[loserName];
      if (!wp?.rank || !lp?.rank) return;
      const gap = wp.rank - lp.rank;
      if (gap >= 20) {
        const wScore = m.w === m.hp ? m.hs : m.as;
        const lScore = m.w === m.hp ? m.as : m.hs;
        list.push({
          ...m,
          gap,
          winnerPlayer: wp,
          loserPlayer: lp,
          scoreStr: `${wScore} - ${lScore}`,
        });
      }
    });
    return list.sort((a, b) => b.gap - a.gap).slice(0, 10);
  }, [matches, playerMap]);

  // 3. China Legion Hub
  const chnStats = useMemo(() => {
    const chn = players.filter((p) => p.country === "CHN");
    const top16 = chn.filter((p) => p.rank <= 16).length;
    const totalCenturies = chn.reduce((acc, p) => acc + (p.centuries || 0), 0);
    const active = chn.filter((p) => p.matches > 0);
    const avgWr = active.length
      ? (active.reduce((acc, p) => acc + p.winRate, 0) / active.length).toFixed(1)
      : "0.0";
    const movers = [...chn]
      .filter((p) => p.liveRank && p.rank && p.liveRank !== p.rank)
      .map((p) => ({ ...p, diff: p.rank - p.liveRank }))
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, 8);
    const derbies = matches
      .filter(
        (m) =>
          m.status === "Completed" &&
          playerMap[m.hp]?.country === "CHN" &&
          playerMap[m.ap]?.country === "CHN"
      )
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 8);
    return { count: chn.length, top16, totalCenturies, avgWr, movers, derbies };
  }, [players, matches, playerMap]);

  // 4. Century Efficiency
  const centuryLeaders = useMemo(() => {
    return players
      .filter((p) => (p.centuries || 0) >= 5 && p.framesWon + p.framesLost > 0)
      .map((p) => {
        const totalFrames = p.framesWon + p.framesLost;
        const fpc = Math.round((totalFrames / p.centuries) * 10) / 10;
        return { ...p, totalFrames, fpc };
      })
      .sort((a, b) => a.fpc - b.fpc)
      .slice(0, 12);
  }, [players]);

  // 5. Generational Breakdown
  const generations = useMemo(() => {
    const buckets = [
      { key: "70s", label: t.gen70s, min: 1970, max: 1979, items: [] },
      { key: "80s", label: t.gen80s, min: 1980, max: 1989, items: [] },
      { key: "90s", label: t.gen90s, min: 1990, max: 1999, items: [] },
      { key: "00s", label: t.gen00s, min: 2000, max: 2015, items: [] },
    ];
    players.forEach((p) => {
      const y = p.dob ? parseInt(p.dob.slice(0, 4), 10) : null;
      if (!y) return;
      const b = buckets.find((bk) => y >= bk.min && y <= bk.max);
      if (b) b.items.push(p);
    });
    return buckets.map((b) => {
      const count = b.items.length;
      const top32 = b.items.filter((p) => p.rank <= 32).length;
      const titles = b.items.reduce((acc, p) => acc + (p.career?.rankingTitles || 0), 0);
      const active = b.items.filter((p) => p.matches >= 5);
      const avgWr = active.length
        ? (active.reduce((acc, p) => acc + p.winRate, 0) / active.length).toFixed(1)
        : "-";
      const withAst = b.items.filter((p) => p.ast);
      const avgAst = withAst.length
        ? (withAst.reduce((acc, p) => acc + p.ast, 0) / withAst.length).toFixed(1)
        : "-";
      return { ...b, count, top32, titles, avgWr, avgAst };
    });
  }, [players, t]);

  // 6. Long-Format vs Short-Format Kings
  const { longKings, shortKings, whitewashLeaders } = useMemo(() => {
    const longRec = {};
    const shortRec = {};
    const shutouts = {};

    matches.forEach((m) => {
      if (m.status !== "Completed" || !m.w || m.hs === null || m.as === null) return;
      const bo = m.bo || 0;
      if (bo >= 11) {
        [m.hp, m.ap].forEach((name) => {
          if (!longRec[name]) longRec[name] = { name, wins: 0, losses: 0 };
          if (m.w === name) longRec[name].wins += 1;
          else longRec[name].losses += 1;
        });
      } else if (bo > 0 && bo <= 7) {
        [m.hp, m.ap].forEach((name) => {
          if (!shortRec[name]) shortRec[name] = { name, wins: 0, losses: 0 };
          if (m.w === name) shortRec[name].wins += 1;
          else shortRec[name].losses += 1;
        });
      }
      const wScore = m.w === m.hp ? m.hs : m.as;
      const lScore = m.w === m.hp ? m.as : m.hs;
      if (lScore === 0 && wScore >= 4) {
        shutouts[m.w] = (shutouts[m.w] || 0) + 1;
      }
    });

    const toSorted = (rec, minM) =>
      Object.values(rec)
        .filter((r) => r.wins + r.losses >= minM)
        .map((r) => ({
          ...r,
          rate: Math.round((r.wins / (r.wins + r.losses)) * 1000) / 10,
          player: playerMap[r.name],
        }))
        .sort((a, b) => b.rate - a.rate || b.wins - a.wins)
        .slice(0, 10);

    const ww = Object.entries(shutouts)
      .map(([name, count]) => ({ name, count, player: playerMap[name] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      longKings: toSorted(longRec, 5),
      shortKings: toSorted(shortRec, 8),
      whitewashLeaders: ww,
    };
  }, [matches, playerMap]);

  const { vsFastTop, vsSlowTop } = useMemo(() => {
    const fast = [...players]
      .filter((p) => (p.styleMatchup?.fastW || 0) + (p.styleMatchup?.fastL || 0) >= 8)
      .sort((a, b) => (b.styleMatchup?.fastRate || 0) - (a.styleMatchup?.fastRate || 0))
      .slice(0, 8);
    const slow = [...players]
      .filter((p) => (p.styleMatchup?.slowW || 0) + (p.styleMatchup?.slowL || 0) >= 8)
      .sort((a, b) => (b.styleMatchup?.slowRate || 0) - (a.styleMatchup?.slowRate || 0))
      .slice(0, 8);
    return { vsFastTop: fast, vsSlowTop: slow };
  }, [players]);

  // 11. Hot Form & Active Win Streaks + 12. Yearly Dominance (2023-2026)
  const { hotFormTop, yearlyDom } = useMemo(() => {
    const byPlayer = {};
    const byYear = { 2023: {}, 2024: {}, 2025: {}, 2026: {} };
    const chronological = matches
      .filter((m) => m.status === "Completed" && m.w && m.date)
      .sort((a, b) => a.date.localeCompare(b.date));

    chronological.forEach((m) => {
      const yr = parseInt(m.date.slice(0, 4), 10);
      [m.hp, m.ap].forEach((name) => {
        if (!byPlayer[name]) byPlayer[name] = [];
        byPlayer[name].push(m.w === name ? 1 : 0);
      });
      if (byYear[yr]) {
        byYear[yr][m.w] = (byYear[yr][m.w] || 0) + 1;
      }
    });

    const formList = [];
    Object.entries(byPlayer).forEach(([name, results]) => {
      const pObj = playerMap[name];
      if (!pObj || results.length < 10) return;
      let streak = 0;
      for (let i = results.length - 1; i >= 0; i--) {
        if (results[i] === 1) streak += 1;
        else break;
      }
      const last10 = results.slice(-10);
      const l10Wins = last10.reduce((a, b) => a + b, 0);
      formList.push({
        player: pObj,
        streak,
        l10Wins,
        l10Rate: l10Wins * 10,
      });
    });

    const hot = formList
      .sort((a, b) => b.streak - a.streak || b.l10Wins - a.l10Wins || (a.player.rank || 999) - (b.player.rank || 999))
      .slice(0, 10);

    const yearly = [2026, 2025, 2024, 2023].map((yr) => {
      const top3 = Object.entries(byYear[yr] || {})
        .map(([name, wins]) => ({ name, wins, player: playerMap[name] }))
        .sort((a, b) => b.wins - a.wins)
        .slice(0, 3);
      return { year: yr, top3 };
    });

    return { hotFormTop: hot, yearlyDom: yearly };
  }, [matches, playerMap]);

  const crucibleBubble = useMemo(
    () => endOfSeasonList.filter((r) => r.pos >= 12 && r.pos <= 20),
    [endOfSeasonList]
  );

  const tourSurvivalBubble = useMemo(
    () => endOfSeasonList.filter((r) => r.pos >= 58 && r.pos <= 70),
    [endOfSeasonList]
  );

  // SVG Scatter Dimensions
  const W = 680;
  const H = 320;
  const PAD = { l: 46, r: 24, t: 24, b: 36 };
  const minAst = 16;
  const maxAst = 31;
  const minWr = 20;
  const maxWr = 80;
  const xPos = (ast) => PAD.l + ((Math.min(maxAst, Math.max(minAst, ast)) - minAst) / (maxAst - minAst)) * (W - PAD.l - PAD.r);
  const yPos = (wr) => H - PAD.b - ((Math.min(maxWr, Math.max(minWr, wr)) - minWr) / (maxWr - minWr)) * (H - PAD.t - PAD.b);
  const midX = xPos(23.5);
  const midY = yPos(55);

  return (
    <div>
      {/* 1. Playstyle Quadrant */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">
              <Gauge size={18} color="var(--gold)" />
              {t.insightsQuadTitle}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.insightsQuadSub}</div>
          </div>
          {hoveredDot && (
            <div className="pill-btn active mono" style={{ fontSize: 12 }}>
              {pName(hoveredDot)} · AST {hoveredDot.ast}s · {hoveredDot.winRate}%
            </div>
          )}
        </div>

        <div className="quadrant-layout">
          <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 12, border: "1px solid var(--border)" }}>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
              {/* Quadrant crosshair */}
              <line x1={midX} y1={PAD.t} x2={midX} y2={H - PAD.b} stroke="rgba(212,175,55,0.3)" strokeDasharray="4 4" />
              <line x1={PAD.l} y1={midY} x2={W - PAD.r} y2={midY} stroke="rgba(212,175,55,0.3)" strokeDasharray="4 4" />

              {/* Axes */}
              <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} stroke="var(--border-bright)" />
              <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H - PAD.b} stroke="var(--border-bright)" />

              {[18, 20, 22, 24, 26, 28, 30].map((v) => (
                <text key={v} x={xPos(v)} y={H - 12} textAnchor="middle" fill="#9ab2a6" fontSize="10">
                  {v}s
                </text>
              ))}
              {[30, 45, 55, 70].map((v) => (
                <text key={v} x={PAD.l - 8} y={yPos(v) + 3} textAnchor="end" fill="#9ab2a6" fontSize="10">
                  {v}%
                </text>
              ))}

              {/* Quadrant labels */}
              <text x={PAD.l + 10} y={PAD.t + 16} fill="#10b981" fontSize="11" fontWeight="700">{t.quadFastWin}</text>
              <text x={W - PAD.r - 10} y={PAD.t + 16} textAnchor="end" fill="#d4af37" fontSize="11" fontWeight="700">{t.quadSlowWin}</text>
              <text x={PAD.l + 10} y={H - PAD.b - 10} fill="#9ab2a6" fontSize="10">{t.quadFastVol}</text>
              <text x={W - PAD.r - 10} y={H - PAD.b - 10} textAnchor="end" fill="#9ab2a6" fontSize="10">{t.quadSlowAdj}</text>

              {scatterPlayers.map((p) => {
                const cx = xPos(p.ast);
                const cy = yPos(p.winRate);
                const isTop16 = p.rank <= 16;
                const isChn = p.country === "CHN";
                const fill = isChn ? "#f43f5e" : isTop16 ? "#d4af37" : "#10b981";
                return (
                  <g
                    key={p.id}
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHoveredDot(p)}
                    onMouseLeave={() => setHoveredDot(null)}
                    onClick={() => onSelectPlayer(p)}
                  >
                    <circle cx={cx} cy={cy} r={isTop16 ? 5.5 : 3.8} fill={fill} fillOpacity={0.85} stroke="#07130e" strokeWidth="1" />
                    {isTop16 && (
                      <text x={cx + 7} y={cy + 3} fill="#f3efe6" fontSize="9.5" opacity={0.9}>
                        {pName(p).split("·").pop().split(" ").pop()}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--emerald)", marginBottom: 8 }}>{t.fastestTop5}</div>
              {fastestTop5.map((p) => (
                <div key={p.id} onClick={() => onSelectPlayer(p)} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", cursor: "pointer", fontSize: 12, borderBottom: "1px solid rgba(30,63,49,0.4)" }}>
                  <span>#{p.rank} {pName(p)}</span>
                  <span className="mono" style={{ color: "var(--emerald)", fontWeight: 700 }}>{p.ast}s · {p.winRate}%</span>
                </div>
              ))}
            </div>
            <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--gold)", marginBottom: 8 }}>{t.slowestTop5}</div>
              {slowestTop5.map((p) => (
                <div key={p.id} onClick={() => onSelectPlayer(p)} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", cursor: "pointer", fontSize: 12, borderBottom: "1px solid rgba(30,63,49,0.4)" }}>
                  <span>#{p.rank} {pName(p)}</span>
                  <span className="mono" style={{ color: "var(--gold)", fontWeight: 700 }}>{p.ast}s · {p.winRate}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Decider Kings & Biggest Upsets */}
      <div className="two-col" style={{ marginBottom: 20 }}>
        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Flame size={18} color="var(--gold)" />
                {t.deciderTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.deciderSub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {deciderKings.map((item, idx) => (
              <div key={item.name} className="match-item" style={{ cursor: item.player ? "pointer" : "default" }} onClick={() => item.player && onSelectPlayer(item.player)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{item.player ? pName(item.player) : item.name}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  <span className="badge-win">{item.rate}%</span>
                  <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{item.wins}{t.winsShort} {item.losses}{t.lossesShort}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <ShieldAlert size={18} color="var(--rose)" />
                {t.upsetsTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.upsetsSub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 430, overflowY: "auto" }}>
            {biggestUpsets.map((u) => (
              <div key={u.id} className="match-item">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    <span style={{ color: "var(--emerald)", cursor: "pointer" }} onClick={() => onSelectPlayer(u.winnerPlayer)}>
                      #{u.winnerPlayer.rank} {pName(u.winnerPlayer)}
                    </span>
                    <span className="mono" style={{ color: "var(--gold)", margin: "0 6px" }}>{u.scoreStr}</span>
                    <span style={{ color: "var(--text-muted)", cursor: "pointer" }} onClick={() => onSelectPlayer(u.loserPlayer)}>
                      #{u.loserPlayer.rank} {pName(u.loserPlayer)}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                    {(lang === "zh" ? u.tnameZh || u.tname : u.tname)} · {(lang === "zh" ? u.roundZh || u.round : u.round)}
                  </div>
                </div>
                <span className="badge-live mono">{formatT(t.rankGapLabel, { n: u.gap })}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 3. China Legion Hub */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <TrendingUp size={18} color="var(--rose)" />
            {formatT(t.chnTitle, { n: chnStats.count })}
          </div>
          <div className="controls-row mono" style={{ fontSize: 12 }}>
            <span className="pill-btn active">{t.chnTop16}: {chnStats.top16}</span>
            <span className="pill-btn active">{t.chnTotalCenturies}: {chnStats.totalCenturies}</span>
            <span className="pill-btn active">{t.chnAvgWinRate}: {chnStats.avgWr}%</span>
          </div>
        </div>

        <div className="two-col">
          <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>{t.chnLiveMovers}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {chnStats.movers.map((p) => (
                <div key={p.id} onClick={() => onSelectPlayer(p)} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 0", cursor: "pointer", borderBottom: "1px solid rgba(30,63,49,0.4)" }}>
                  <span>{pName(p)}</span>
                  <span className="mono">
                    #{p.rank} → #{p.liveRank}{" "}
                    <span className={p.diff > 0 ? "badge-win" : "badge-live"} style={{ marginLeft: 4 }}>
                      {p.diff > 0 ? `↑${p.diff}` : `↓${Math.abs(p.diff)}`}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>{t.chnDerbies}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {chnStats.derbies.map((m) => (
                <div key={m.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 0", borderBottom: "1px solid rgba(30,63,49,0.4)" }}>
                  <span>
                    {lang === "zh" ? m.hpZh || m.hp : m.hp}{" "}
                    <strong className="mono" style={{ color: "var(--gold)" }}>{m.hs}-{m.as}</strong>{" "}
                    {lang === "zh" ? m.apZh || m.ap : m.ap}
                  </span>
                  <span style={{ color: "var(--text-muted)", fontSize: 11 }}>{lang === "zh" ? m.tnameZh || m.tname : m.tname}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Century Efficiency & 5. Generational Breakdown */}
      <div className="two-col">
        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Zap size={18} color="var(--gold)" />
                {t.efficiencyTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.efficiencySub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {centuryLeaders.map((p, idx) => (
              <div key={p.id} className="match-item" style={{ cursor: "pointer" }} onClick={() => onSelectPlayer(p)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{pName(p)}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  <span style={{ color: "var(--gold)", fontWeight: 700 }}>{p.fpc} {t.framesPerCentury}</span>
                  <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>({p.centuries})</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Users size={18} color="var(--sky)" />
                {t.genTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.genSub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {generations.map((g) => (
              <div key={g.key} style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: "12px 14px", border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 14, color: "var(--gold)" }}>{g.label}</span>
                  <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.genPlayers}: {g.count}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, fontSize: 12 }}>
                  <div>
                    <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{t.genTop32}</div>
                    <div className="mono" style={{ fontWeight: 700 }}>{g.top32}</div>
                  </div>
                  <div>
                    <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{t.genTitles}</div>
                    <div className="mono" style={{ fontWeight: 700, color: "var(--emerald)" }}>{g.titles}</div>
                  </div>
                  <div>
                    <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{t.genAvgWr}</div>
                    <div className="mono" style={{ fontWeight: 700 }}>{g.avgWr}%</div>
                  </div>
                  <div>
                    <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{t.genAvgAst}</div>
                    <div className="mono" style={{ fontWeight: 700 }}>{g.avgAst}s</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 6. 1-Year List & Players Series Cutoffs */}
      {oneYearList.length > 0 && (
        <section className="panel" style={{ marginTop: 20 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Target size={18} color="var(--gold)" />
                {t.oneYearTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.oneYearSub}</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8, maxHeight: 360, overflowY: "auto" }}>
            {oneYearList.slice(0, 36).map((r) => {
              const tierLabel =
                r.pos <= 12
                  ? t.cutoffTour12
                  : r.pos <= 16
                    ? t.cutoffPlayers16
                    : r.pos <= 32
                      ? t.cutoffGrandPrix32
                      : t.cutoffBubble;
              const tierCls = r.pos <= 12 ? "badge-win" : r.pos <= 32 ? "pill-btn active" : "country-tag";
              const pObj = playerMap[r.name];
              return (
                <div
                  key={r.id}
                  className="match-item"
                  style={{ cursor: pObj ? "pointer" : "default" }}
                  onClick={() => pObj && onSelectPlayer(pObj)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      <span className="mono" style={{ color: "var(--gold)", marginRight: 6 }}>#{r.pos}</span>
                      {lang === "zh" ? r.nameZh || r.name : r.name}
                    </div>
                    <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                      £{r.prize.toLocaleString()}
                    </div>
                  </div>
                  <span className={tierCls} style={{ fontSize: 10, flexShrink: 0 }}>{tierLabel}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. Race to the Crucible & Tour Survival */}
      {endOfSeasonList.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <ShieldAlert size={18} color="var(--gold)" />
                {t.survivalTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.survivalSub}</div>
            </div>
          </div>

          <div className="two-col">
            <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--gold)", marginBottom: 10 }}>{t.crucibleBubbleTitle}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {crucibleBubble.map((r) => {
                  const pObj = playerMap[r.name];
                  const inTop16 = r.pos <= 16;
                  return (
                    <div
                      key={r.id}
                      onClick={() => pObj && onSelectPlayer(pObj)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: 12,
                        padding: "6px 8px",
                        borderRadius: 8,
                        cursor: pObj ? "pointer" : "default",
                        borderBottom: r.pos === 16 ? "2px dashed var(--rose)" : "1px solid rgba(30,63,49,0.4)",
                      }}
                    >
                      <span>
                        <span className="mono" style={{ color: inTop16 ? "var(--emerald)" : "var(--text-muted)", fontWeight: 700, marginRight: 6 }}>
                          #{r.pos}
                        </span>
                        {lang === "zh" ? r.nameZh || r.name : r.name}
                      </span>
                      <span className="mono" style={{ color: inTop16 ? "var(--emerald)" : "var(--rose)" }}>
                        £{r.prize.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--rose)", marginBottom: 10 }}>{t.tourSurvivalTitle}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {tourSurvivalBubble.map((r) => {
                  const pObj = playerMap[r.name];
                  const isSafe = r.safe || r.top64 || r.pos <= 64;
                  return (
                    <div
                      key={r.id}
                      onClick={() => pObj && onSelectPlayer(pObj)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: 12,
                        padding: "6px 8px",
                        borderRadius: 8,
                        cursor: pObj ? "pointer" : "default",
                        borderBottom: r.pos === 64 ? "2px dashed var(--rose)" : "1px solid rgba(30,63,49,0.4)",
                      }}
                    >
                      <span>
                        <span className="mono" style={{ color: isSafe ? "var(--emerald)" : "var(--rose)", fontWeight: 700, marginRight: 6 }}>
                          #{r.pos}
                        </span>
                        {lang === "zh" ? r.nameZh || r.name : r.name}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="mono" style={{ color: "var(--text-muted)" }}>£{r.prize.toLocaleString()}</span>
                        <span className={isSafe ? "badge-win" : "badge-live"}>{isSafe ? t.badgeSafe : t.badgeDanger}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 8. Long-Format vs Short-Format Kings */}
      <div className="two-col" style={{ marginBottom: 20 }}>
        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Award size={18} color="var(--emerald)" />
              {t.longFormatTitle}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {longKings.map((item, idx) => (
              <div key={item.name} className="match-item" style={{ cursor: item.player ? "pointer" : "default" }} onClick={() => item.player && onSelectPlayer(item.player)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{item.player ? pName(item.player) : item.name}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  <span className="badge-win">{item.rate}%</span>
                  <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{item.wins}{t.winsShort} {item.losses}{t.lossesShort}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Zap size={18} color="var(--gold)" />
              {t.shortFormatTitle}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {shortKings.map((item, idx) => (
              <div key={item.name} className="match-item" style={{ cursor: item.player ? "pointer" : "default" }} onClick={() => item.player && onSelectPlayer(item.player)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{item.player ? pName(item.player) : item.name}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  <span className="badge-win">{item.rate}%</span>
                  <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{item.wins}{t.winsShort} {item.losses}{t.lossesShort}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 9. BetVictor £150k Bonus & Whitewash Leaders */}
      <div className="two-col">
        {betVictorList.length > 0 && (
          <section className="panel" style={{ marginBottom: 0 }}>
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  <Award size={18} color="var(--gold)" />
                  {t.betVictorTitle}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.betVictorSub}</div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {betVictorList.slice(0, 10).map((r) => {
                const pObj = playerMap[r.name];
                return (
                  <div key={r.id} className="match-item" style={{ cursor: pObj ? "pointer" : "default" }} onClick={() => pObj && onSelectPlayer(pObj)}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span className="mono" style={{ color: r.pos <= 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{r.pos}</span>
                      <span style={{ fontWeight: 600 }}>{lang === "zh" ? r.nameZh || r.name : r.name}</span>
                    </div>
                    <span className="mono" style={{ color: "var(--gold)", fontWeight: 700 }}>£{r.prize.toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Flame size={18} color="var(--emerald)" />
                {t.whitewashTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.whitewashSub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {whitewashLeaders.map((w, idx) => (
              <div key={w.name} className="match-item" style={{ cursor: w.player ? "pointer" : "default" }} onClick={() => w.player && onSelectPlayer(w.player)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{w.player ? pName(w.player) : w.name}</span>
                </div>
                <span className="badge-win mono">{w.count} {t.whitewashUnit}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 10. Style Matchup Matrix (2023-2027) */}
      <div className="two-col" style={{ marginTop: 20 }}>
        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Gauge size={18} color="var(--emerald)" />
              {t.styleVsFastTitle}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {vsFastTop.map((p, idx) => (
              <div key={p.id} className="match-item" style={{ cursor: "pointer" }} onClick={() => onSelectPlayer(p)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{pName(p)}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  <span className="badge-win">{p.styleMatchup.fastRate}%</span>
                  <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{p.styleMatchup.fastW}{t.winsShort} {p.styleMatchup.fastL}{t.lossesShort}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Target size={18} color="var(--gold)" />
              {t.styleVsSlowTitle}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {vsSlowTop.map((p, idx) => (
              <div key={p.id} className="match-item" style={{ cursor: "pointer" }} onClick={() => onSelectPlayer(p)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{pName(p)}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  <span className="badge-win">{p.styleMatchup.slowRate}%</span>
                  <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{p.styleMatchup.slowW}{t.winsShort} {p.styleMatchup.slowL}{t.lossesShort}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 11. Hot Form & Active Win Streaks + 12. Yearly Dominance */}
      <div className="two-col" style={{ marginTop: 20 }}>
        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Flame size={18} color="var(--rose)" />
                {t.hotFormTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.hotFormSub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {hotFormTop.map((item, idx) => (
              <div key={item.player.id} className="match-item" style={{ cursor: "pointer" }} onClick={() => onSelectPlayer(item.player)}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ color: idx < 3 ? "var(--gold)" : "var(--text-muted)", fontWeight: 700 }}>#{idx + 1}</span>
                  <span style={{ fontWeight: 600 }}>{pName(item.player)}</span>
                </div>
                <div className="mono" style={{ fontSize: 12 }}>
                  {item.streak > 0 && (
                    <span className="badge-live" style={{ marginRight: 8 }}>{item.streak}{t.streakUnit}</span>
                  )}
                  <span style={{ color: "var(--emerald)" }}>{t.last10Label} {item.l10Wins}/10 ({item.l10Rate}%)</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Award size={18} color="var(--gold)" />
                {t.yearlyDomTitle}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.yearlyDomSub}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {yearlyDom.map((y) => (
              <div key={y.year} style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: "10px 14px", border: "1px solid var(--border)" }}>
                <div className="mono" style={{ fontWeight: 700, fontSize: 14, color: "var(--gold)", marginBottom: 6 }}>{y.year}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  {y.top3.map((item, i) => (
                    <span
                      key={item.name}
                      onClick={() => item.player && onSelectPlayer(item.player)}
                      className="pill-btn"
                      style={{ cursor: item.player ? "pointer" : "default", color: i === 0 ? "var(--emerald)" : "var(--text)" }}
                    >
                      #{i + 1} {item.player ? pName(item.player) : item.name} ({item.wins}{t.winsUnit})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 13. 147 Chronicle & Age Extremes */}
      {stats147?.yearly?.length > 0 && (
        <section className="panel" style={{ marginTop: 20 }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Zap size={18} color="var(--gold)" />
                {t.chronicle147Title}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.chronicle147Sub}</div>
            </div>
          </div>

          <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: "14px 12px 8px", border: "1px solid var(--border)", marginBottom: 16 }}>
            <svg viewBox="0 0 760 150" style={{ width: "100%", height: "auto", display: "block" }}>
              {stats147.yearly.map((item, idx) => {
                const maxC = Math.max(...stats147.yearly.map((x) => x.count), 1);
                const bw = 720 / stats147.yearly.length;
                const bh = (item.count / maxC) * 105;
                const x = 20 + idx * bw;
                const y = 122 - bh;
                return (
                  <g key={item.year}>
                    <rect x={x + 1.5} y={y} width={Math.max(3, bw - 3)} height={bh} rx="2" fill={item.year >= 2020 ? "#10b981" : "#d4af37"} fillOpacity="0.85" />
                    {(idx % 4 === 0 || idx === stats147.yearly.length - 1) && (
                      <text x={x + bw / 2} y={138} textAnchor="middle" fill="#9ab2a6" fontSize="9">
                        {item.year}
                      </text>
                    )}
                    {item.count >= 12 && (
                      <text x={x + bw / 2} y={y - 3} textAnchor="middle" fill="#f3efe6" fontSize="8">
                        {item.count}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="two-col">
            <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--emerald)", marginBottom: 8 }}>{t.youngest147Title}</div>
              {(stats147.youngest || []).map((item, i) => (
                <div key={`${item.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 0", borderBottom: "1px solid rgba(30,63,49,0.4)" }}>
                  <span>#{i + 1} {lang === "zh" ? item.nameZh : item.name}</span>
                  <span className="mono" style={{ color: "var(--emerald)" }}>
                    {item.ageYrs}{t.ageYearsUnit}{item.ageDaysRem}{t.ageDaysUnit} ({item.date})
                  </span>
                </div>
              ))}
            </div>

            <div style={{ background: "var(--bg-elevated)", borderRadius: 12, padding: 14, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "var(--gold)", marginBottom: 8 }}>{t.oldest147Title}</div>
              {(stats147.oldest || []).map((item, i) => (
                <div key={`${item.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 0", borderBottom: "1px solid rgba(30,63,49,0.4)" }}>
                  <span>#{i + 1} {lang === "zh" ? item.nameZh : item.name}</span>
                  <span className="mono" style={{ color: "var(--gold)" }}>
                    {item.ageYrs}{t.ageYearsUnit}{item.ageDaysRem}{t.ageDaysUnit} ({item.date})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
