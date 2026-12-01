import React, { useMemo } from "react";
import { Swords } from "lucide-react";
import RadarChart from "./RadarChart.jsx";
import { TRANSLATIONS, formatT } from "../i18n.js";

const PRESET_RIVALRIES = [
  ["Zhao Xintong", "Xiao Guodong"],
  ["Mark Selby", "Wu Yize"],
  ["Zhao Xintong", "Neil Robertson"],
  ["Judd Trump", "Kyren Wilson"],
];

export default function H2HView({ players, matches, playerAName, playerBName, setPlayerAName, setPlayerBName, lang = "zh" }) {
  const t = TRANSLATIONS[lang];

  const playerMap = useMemo(() => {
    const map = {};
    players.forEach((p) => {
      map[p.name] = p;
    });
    return map;
  }, [players]);

  const pLabel = (p) => (lang === "zh" ? p?.nameZh || p?.name : p?.name) || "";
  const playerA = playerMap[playerAName] || players[0];
  const playerB = playerMap[playerBName] || players[1];

  const h2hMatches = useMemo(() => {
    if (!playerA || !playerB) return [];
    return matches
      .filter(
        (m) =>
          m.status === "Completed" &&
          ((m.hp === playerA.name && m.ap === playerB.name) ||
            (m.hp === playerB.name && m.ap === playerA.name))
      )
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [matches, playerA, playerB]);

  const winsA = h2hMatches.filter((m) => m.w === playerA?.name).length;
  const winsB = h2hMatches.filter((m) => m.w === playerB?.name).length;

  const shortLabel = (enName) => {
    const p = playerMap[enName];
    if (lang === "zh" && p?.nameZh) return p.nameZh.split("·").pop();
    return enName.split(" ").pop();
  };

  // Auto-detect lopsided Top-32 bogey matchups (>= 4 matches, >= 75% win rate)
  const bogeyMatchups = useMemo(() => {
    const pairStats = {};
    matches.forEach((m) => {
      if (m.status !== "Completed" || !m.w) return;
      const p1 = playerMap[m.hp];
      const p2 = playerMap[m.ap];
      if (!p1?.rank || !p2?.rank || p1.rank > 32 || p2.rank > 32) return;
      const [a, b] = [m.hp, m.ap].sort();
      const key = `${a}|||${b}`;
      if (!pairStats[key]) pairStats[key] = { a, b, wa: 0, wb: 0 };
      if (m.w === a) pairStats[key].wa += 1;
      else if (m.w === b) pairStats[key].wb += 1;
    });
    return Object.values(pairStats)
      .filter((x) => x.wa + x.wb >= 4)
      .map((x) => {
        const tot = x.wa + x.wb;
        const winner = x.wa >= x.wb ? x.a : x.b;
        const loser = x.wa >= x.wb ? x.b : x.a;
        const w = Math.max(x.wa, x.wb);
        const l = Math.min(x.wa, x.wb);
        return { winner, loser, w, l, tot, rate: w / tot };
      })
      .filter((x) => x.rate >= 0.75)
      .sort((a, b) => b.tot - a.tot || b.rate - a.rate)
      .slice(0, 8);
  }, [matches, playerMap]);

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Swords size={18} color="var(--gold)" />
            {t.h2hTitle}
          </div>
          <div className="controls-row">
            {PRESET_RIVALRIES.map(([a, b]) => (
              <button
                key={`${a}-${b}`}
                className={`pill-btn ${playerAName === a && playerBName === b ? "active" : ""}`}
                onClick={() => {
                  setPlayerAName(a);
                  setPlayerBName(b);
                }}
              >
                {shortLabel(a)} vs {shortLabel(b)}
              </button>
            ))}
          </div>
        </div>

        {bogeyMatchups.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>{t.bogeyTitle}</div>
            <div className="controls-row">
              {bogeyMatchups.map((b) => (
                <button
                  key={`${b.winner}-${b.loser}`}
                  className={`pill-btn ${playerAName === b.winner && playerBName === b.loser ? "active" : ""}`}
                  onClick={() => {
                    setPlayerAName(b.winner);
                    setPlayerBName(b.loser);
                  }}
                >
                  {shortLabel(b.winner)} {b.w}-{b.l} {shortLabel(b.loser)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="controls-row" style={{ marginBottom: 18 }}>
          <select className="select" value={playerAName} onChange={(e) => setPlayerAName(e.target.value)} style={{ flex: 1, minWidth: 200 }}>
            {players.map((p) => (
              <option key={p.id} value={p.name}>
                #{p.rank} {pLabel(p)} ({p.country})
              </option>
            ))}
          </select>
          <span className="h2h-vs" style={{ color: "var(--gold)", fontWeight: 700 }}>VS</span>
          <select className="select" value={playerBName} onChange={(e) => setPlayerBName(e.target.value)} style={{ flex: 1, minWidth: 200 }}>
            {players.map((p) => (
              <option key={p.id} value={p.name}>
                #{p.rank} {pLabel(p)} ({p.country})
              </option>
            ))}
          </select>
        </div>

        {playerA && playerB && (
          <div className="h2h-banner">
            <div className="h2h-player">
              {playerA.avatar && <img src={playerA.avatar} alt={pLabel(playerA)} className="avatar-lg" style={{ borderColor: "#10b981" }} />}
              <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700 }}>{pLabel(playerA)}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {formatT(t.h2hPlayerMeta, {
                  rank: playerA.rank,
                  wr: playerA.winRate,
                  ast: playerA.ast ? `${playerA.ast}s` : "-",
                })}
              </div>
            </div>

            <div className="h2h-score">
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>{t.h2hSeasonLabel}</div>
              <div className="h2h-score-num">
                {winsA} : {winsB}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                {formatT(t.h2hTotalMatches, { n: h2hMatches.length })}
              </div>
            </div>

            <div className="h2h-player">
              {playerB.avatar && <img src={playerB.avatar} alt={pLabel(playerB)} className="avatar-lg" />}
              <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700 }}>{pLabel(playerB)}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {formatT(t.h2hPlayerMeta, {
                  rank: playerB.rank,
                  wr: playerB.winRate,
                  ast: playerB.ast ? `${playerB.ast}s` : "-",
                })}
              </div>
            </div>
          </div>
        )}

        <div className="two-col">
          <div className="panel" style={{ marginBottom: 0 }}>
            <div className="panel-title" style={{ marginBottom: 10 }}>{t.h2hRadarTitle}</div>
            <RadarChart playerA={playerA} playerB={playerB} size={270} lang={lang} />
            <div style={{ display: "flex", justifyContent: "center", gap: 18, fontSize: 12, marginTop: 8 }}>
              <span style={{ color: "#10b981" }}>● {pLabel(playerA)}</span>
              <span style={{ color: "#d4af37" }}>● {pLabel(playerB)}</span>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 0 }}>
            <div className="panel-title" style={{ marginBottom: 12 }}>{t.h2hDetailsTitle}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {h2hMatches.map((m) => {
                const hp = lang === "zh" ? m.hpZh || m.hp : m.hp;
                const ap = lang === "zh" ? m.apZh || m.ap : m.ap;
                const w = lang === "zh" ? m.wZh || m.w : m.w;
                const tname = lang === "zh" ? m.tnameZh || m.tname : m.tname;
                return (
                  <div key={m.id} className="match-item">
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {hp} <span className="mono" style={{ color: "var(--gold)", margin: "0 6px" }}>{m.hs} - {m.as}</span> {ap}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                        {tname} · {lang === "zh" ? m.roundZh || m.round : m.round}
                      </div>
                    </div>
                    <span className="badge-win">{t.winnerPrefix}: {w}</span>
                  </div>
                );
              })}
              {h2hMatches.length === 0 && (
                <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{t.h2hEmpty}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
