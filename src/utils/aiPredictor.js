/**
 * Deterministic multi-factor snooker match prediction engine.
 * Combines ranking power, season/frame win rates, H2H history, recent form,
 * style matchup (AST), and round/format profile into an auditable reasoning trace.
 */

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function logistic(diff) {
  return 1 / (1 + Math.exp(-diff));
}

function getRecentForm(playerName, matches, limit = 10) {
  const recent = [];
  for (let i = matches.length - 1; i >= 0 && recent.length < limit; i -= 1) {
    const m = matches[i];
    if (m.status !== "Completed") continue;
    if (m.hp === playerName || m.ap === playerName) {
      recent.push(m.w === playerName ? 1 : 0);
    }
  }
  if (!recent.length) return { count: 0, wins: 0, rate: 50 };
  const wins = recent.reduce((acc, v) => acc + v, 0);
  return { count: recent.length, wins, rate: Math.round((wins / recent.length) * 1000) / 10 };
}

function getH2HStats(nameA, nameB, matches) {
  let winsA = 0;
  let winsB = 0;
  let framesA = 0;
  let framesB = 0;
  for (const m of matches) {
    if (m.status !== "Completed") continue;
    const isAB = m.hp === nameA && m.ap === nameB;
    const isBA = m.hp === nameB && m.ap === nameA;
    if (!isAB && !isBA) continue;
    if (m.w === nameA) winsA += 1;
    else if (m.w === nameB) winsB += 1;
    if (isAB) {
      framesA += m.hs || 0;
      framesB += m.as || 0;
    } else {
      framesA += m.as || 0;
      framesB += m.hs || 0;
    }
  }
  return { total: winsA + winsB, winsA, winsB, framesA, framesB };
}

export function predictMatch({
  playerA,
  playerB,
  matches = [],
  roundKey = "QF",
  bestOf = 11,
  depth = "deep",
  lang = "zh",
}) {
  if (!playerA || !playerB || playerA.name === playerB.name) return null;

  const zh = lang === "zh";
  const nameA = zh ? playerA.nameZh || playerA.name : playerA.name;
  const nameB = zh ? playerB.nameZh || playerB.name : playerB.name;

  // 1. World rank & prize power
  const rankA = playerA.rank || 128;
  const rankB = playerB.rank || 128;
  const rankScore = clamp((rankB - rankA) / 28, -1.35, 1.35);

  // 2. Season match & frame win rates
  const wrA = playerA.winRate ?? 50;
  const wrB = playerB.winRate ?? 50;
  const fwrA = playerA.frameWinRate ?? 50;
  const fwrB = playerB.frameWinRate ?? 50;
  const winRateScore = clamp(((wrA - wrB) * 0.65 + (fwrA - fwrB) * 0.35) / 18, -1.2, 1.2);

  // 3. Direct H2H history
  const h2h = getH2HStats(playerA.name, playerB.name, matches);
  const h2hDiff = h2h.total > 0 ? (h2h.winsA - h2h.winsB) / Math.max(h2h.total, 3) : 0;
  const h2hScore = clamp(h2hDiff * 1.1, -0.9, 0.9);

  // 4. Recent 10-match form & century firepower
  const formA = getRecentForm(playerA.name, matches, 10);
  const formB = getRecentForm(playerB.name, matches, 10);
  const centRateA = playerA.framesWon ? ((playerA.centuries || 0) / Math.max(playerA.framesWon, 1)) * 100 : 0;
  const centRateB = playerB.framesWon ? ((playerB.centuries || 0) / Math.max(playerB.framesWon, 1)) * 100 : 0;
  const formScore = clamp(((formA.rate - formB.rate) / 35) + ((centRateA - centRateB) / 15), -0.85, 0.85);

  // 5. Style matchup (AST) & Round profile
  const astA = playerA.ast || 23;
  const astB = playerB.ast || 23;
  let styleEdge = 0;
  if (astB < 21.5 && playerA.styleMatchup?.fastRate != null) {
    styleEdge += (playerA.styleMatchup.fastRate - 50) / 50;
  } else if (astB >= 25 && playerA.styleMatchup?.slowRate != null) {
    styleEdge += (playerA.styleMatchup.slowRate - 50) / 50;
  }
  if (astA < 21.5 && playerB.styleMatchup?.fastRate != null) {
    styleEdge -= (playerB.styleMatchup.fastRate - 50) / 50;
  } else if (astA >= 25 && playerB.styleMatchup?.slowRate != null) {
    styleEdge -= (playerB.styleMatchup.slowRate - 50) / 50;
  }
  const rProfA = playerA.roundProfile?.[roundKey]?.rate ?? wrA;
  const rProfB = playerB.roundProfile?.[roundKey]?.rate ?? wrB;
  const roundScore = clamp(((rProfA - rProfB) / 35) + styleEdge * 0.45, -0.8, 0.8);

  // Weighting by depth mode
  const rawLogit =
    depth === "fast"
      ? rankScore * 0.55 + winRateScore * 0.65 + h2hScore * 0.45
      : rankScore * 0.42 + winRateScore * 0.55 + h2hScore * 0.48 + formScore * 0.42 + roundScore * 0.38;

  // Longer Best-of formats amplify skill edge slightly
  const formatMultiplier = bestOf >= 19 ? 1.18 : bestOf >= 11 ? 1.05 : 0.92;
  const probA = clamp(Math.round(logistic(rawLogit * formatMultiplier) * 1000) / 10, 8, 92);
  const probB = Math.round((100 - probA) * 10) / 10;

  const framesToWin = Math.ceil(bestOf / 2);
  const winnerIsA = probA >= probB;
  const winProb = Math.max(probA, probB) / 100;
  // Expected loser frames scaled smoothly from win probability
  const loserFrames = clamp(
    Math.round(framesToWin * (1 - (winProb - 0.5) * 1.45) - 0.25),
    0,
    framesToWin - 1
  );
  const predictedScoreA = winnerIsA ? framesToWin : loserFrames;
  const predictedScoreB = winnerIsA ? loserFrames : framesToWin;

  const spread = Math.abs(probA - probB);
  const confidence = spread >= 24 ? "high" : spread >= 10 ? "medium" : "tossup";

  const steps = [
    {
      id: "rank",
      title: zh ? "世界排名与奖金战力基准" : "World Ranking & Prize Power",
      summary: zh
        ? `${nameA} (#${rankA}) vs ${nameB} (#${rankB})，排名差 ${Math.abs(rankA - rankB)} 位`
        : `${nameA} (#${rankA}) vs ${nameB} (#${rankB}), ${Math.abs(rankA - rankB)} rank gap`,
      impact: rankScore,
      durationMs: 12,
      evidence: [
        `${nameA}: #${rankA} · £${(playerA.prizeMoney || 0).toLocaleString()}`,
        `${nameB}: #${rankB} · £${(playerB.prizeMoney || 0).toLocaleString()}`,
      ],
    },
    {
      id: "winrate",
      title: zh ? "2023–2027 胜率与局胜率对比" : "Season Match & Frame Win Rate",
      summary: zh
        ? `胜率 ${wrA}% vs ${wrB}%，局胜率 ${fwrA}% vs ${fwrB}%`
        : `Match ${wrA}% vs ${wrB}% · Frame ${fwrA}% vs ${fwrB}%`,
      impact: winRateScore,
      durationMs: 18,
      evidence: [
        `${nameA}: ${playerA.wins}W-${playerA.losses}L (${wrA}%)`,
        `${nameB}: ${playerB.wins}W-${playerB.losses}L (${wrB}%)`,
      ],
    },
    {
      id: "h2h",
      title: zh ? "历史交手 H2H 检索" : "Head-to-Head Matchup Lookup",
      summary:
        h2h.total > 0
          ? zh
            ? `近四赛季交手 ${h2h.total} 场，${nameA} ${h2h.winsA} 胜 ${h2h.winsB} 负（局分 ${h2h.framesA}:${h2h.framesB}）`
            : `${h2h.total} matches: ${nameA} leads ${h2h.winsA}-${h2h.winsB} (${h2h.framesA}:${h2h.framesB} frames)`
          : zh
            ? "近四赛季暂无直接完赛交手记录，H2H 权重置中"
            : "No completed H2H matches in 2023–2027; neutral weight",
      impact: h2hScore,
      durationMs: 24,
      evidence: [
        h2h.total > 0
          ? `${nameA} ${h2h.winsA} - ${h2h.winsB} ${nameB}`
          : zh
            ? "0 场历史交手"
            : "0 H2H matches",
      ],
    },
  ];

  if (depth === "deep") {
    steps.push(
      {
        id: "form",
        title: zh ? "近期 10 场状态与破百火力" : "Recent 10-Match Form & Century Firepower",
        summary: zh
          ? `近10场胜率 ${formA.rate}% vs ${formB.rate}%，破百 ${playerA.centuries || 0} vs ${playerB.centuries || 0}`
          : `Last 10: ${formA.rate}% vs ${formB.rate}% · Centuries: ${playerA.centuries || 0} vs ${playerB.centuries || 0}`,
        impact: formScore,
        durationMs: 29,
        evidence: [
          `${nameA}: ${formA.wins}/${formA.count} (${formA.rate}%)`,
          `${nameB}: ${formB.wins}/${formB.count} (${formB.rate}%)`,
        ],
      },
      {
        id: "style",
        title: zh ? "出杆节奏克制与轮次画像" : "Pace Matchup (AST) & Round Profile",
        summary: zh
          ? `出杆 ${astA}s vs ${astB}s，${roundKey} 轮次胜率 ${rProfA}% vs ${rProfB}%`
          : `AST ${astA}s vs ${astB}s · ${roundKey} win rate ${rProfA}% vs ${rProfB}%`,
        impact: roundScore,
        durationMs: 21,
        evidence: [
          `${nameA}: AST ${astA}s · ${roundKey} ${rProfA}%`,
          `${nameB}: AST ${astB}s · ${roundKey} ${rProfB}%`,
        ],
      }
    );
  }

  steps.push({
    id: "synthesis",
    title: zh ? `BO${bestOf} 赛制胜率合成与比分推演` : `BO${bestOf} Probability Synthesis`,
    summary: zh
      ? `综合胜率 ${nameA} ${probA}% vs ${nameB} ${probB}%，推演比分 ${predictedScoreA} - ${predictedScoreB}`
      : `Win prob ${nameA} ${probA}% vs ${nameB} ${probB}% · Projected ${predictedScoreA} - ${predictedScoreB}`,
    impact: winnerIsA ? 0.5 : -0.5,
    durationMs: 9,
    evidence: [
      `BO${bestOf} (${framesToWin} to win)`,
      `${nameA} ${predictedScoreA} - ${predictedScoreB} ${nameB}`,
    ],
  });

  return {
    probA,
    probB,
    predictedScoreA,
    predictedScoreB,
    winnerName: winnerIsA ? nameA : nameB,
    winnerIsA,
    confidence,
    steps,
    h2h,
    formA,
    formB,
  };
}
