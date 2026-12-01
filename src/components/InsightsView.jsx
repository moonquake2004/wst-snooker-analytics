import React, { useMemo } from "react";
import { TRANSLATIONS } from "../i18n.js";
import StyleQuadrantSection from "./insights/StyleQuadrantSection.jsx";
import ChinaAndStandingsSection from "./insights/ChinaAndStandingsSection.jsx";
import RecordsAndTrendsSection from "./insights/RecordsAndTrendsSection.jsx";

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

  // Map English player names from matches to their Chinese translations
  const matchNameZhMap = useMemo(() => {
    const map = {};
    matches.forEach((m) => {
      if (m.hp && m.hpZh && m.hpZh !== m.hp) map[m.hp] = m.hpZh;
      if (m.ap && m.apZh && m.apZh !== m.ap) map[m.ap] = m.apZh;
      if (m.w && m.wZh && m.wZh !== m.w) map[m.w] = m.wZh;
    });
    return map;
  }, [matches]);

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
        nameZh: matchNameZhMap[r.name] || r.name,
        total: r.wins + r.losses,
        rate: Math.round((r.wins / (r.wins + r.losses)) * 1000) / 10,
        player: playerMap[r.name],
      }))
      .sort((a, b) => b.rate - a.rate || b.wins - a.wins)
      .slice(0, 10);
  }, [matches, playerMap, matchNameZhMap]);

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
          nameZh: matchNameZhMap[r.name] || r.name,
          rate: Math.round((r.wins / (r.wins + r.losses)) * 1000) / 10,
          player: playerMap[r.name],
        }))
        .sort((a, b) => b.rate - a.rate || b.wins - a.wins)
        .slice(0, 10);

    const ww = Object.entries(shutouts)
      .map(([name, count]) => ({ name, nameZh: matchNameZhMap[name] || name, count, player: playerMap[name] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      longKings: toSorted(longRec, 5),
      shortKings: toSorted(shortRec, 8),
      whitewashLeaders: ww,
    };
  }, [matches, playerMap, matchNameZhMap]);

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
        .map(([name, wins]) => ({ name, nameZh: matchNameZhMap[name] || name, wins, player: playerMap[name] }))
        .sort((a, b) => b.wins - a.wins)
        .slice(0, 3);
      return { year: yr, top3 };
    });

    return { hotFormTop: hot, yearlyDom: yearly };
  }, [matches, playerMap, matchNameZhMap]);

  const crucibleBubble = useMemo(
    () => endOfSeasonList.filter((r) => r.pos >= 12 && r.pos <= 20),
    [endOfSeasonList]
  );

  const tourSurvivalBubble = useMemo(
    () => endOfSeasonList.filter((r) => r.pos >= 58 && r.pos <= 70),
    [endOfSeasonList]
  );


  return (
    <div>
      <StyleQuadrantSection
        t={t}
        lang={lang}
        pName={pName}
        scatterPlayers={scatterPlayers}
        fastestTop5={fastestTop5}
        slowestTop5={slowestTop5}
        deciderKings={deciderKings}
        biggestUpsets={biggestUpsets}
        onSelectPlayer={onSelectPlayer}
      />
      <ChinaAndStandingsSection
        t={t}
        lang={lang}
        pName={pName}
        playerMap={playerMap}
        chnStats={chnStats}
        deciderKings={deciderKings}
        biggestUpsets={biggestUpsets}
        centuryLeaders={centuryLeaders}
        generations={generations}
        oneYearList={oneYearList}
        betVictorList={betVictorList}
        onSelectPlayer={onSelectPlayer}
      />
      <RecordsAndTrendsSection
        t={t}
        lang={lang}
        pName={pName}
        playerMap={playerMap}
        endOfSeasonList={endOfSeasonList}
        betVictorList={betVictorList}
        crucibleBubble={crucibleBubble}
        tourSurvivalBubble={tourSurvivalBubble}
        longKings={longKings}
        shortKings={shortKings}
        whitewashLeaders={whitewashLeaders}
        vsFastTop={vsFastTop}
        vsSlowTop={vsSlowTop}
        hotFormTop={hotFormTop}
        yearlyDom={yearlyDom}
        stats147={stats147}
        onSelectPlayer={onSelectPlayer}
      />
    </div>
  );
}
