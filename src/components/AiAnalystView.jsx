import React, { useEffect, useMemo, useState } from "react";
import { Bot, Play, Sparkles, Swords } from "lucide-react";
import { TRANSLATIONS, formatT } from "../i18n.js";
import { predictMatch } from "../utils/aiPredictor.js";
import StatusPill from "./StatusPill.jsx";
import ReasoningTrail from "./ReasoningTrail.jsx";

const ROUND_KEYS = ["R1", "R2_32", "L16", "QF", "SF", "F"];
const BEST_OF_OPTIONS = [7, 9, 11, 13, 19, 35];

export default function AiAnalystView({
  players = [],
  matches = [],
  onSelectPlayerName,
  lang = "zh",
}) {
  const t = TRANSLATIONS[lang];
  const pName = (p) => (lang === "zh" ? p?.nameZh || p?.name : p?.name) || "-";

  const [playerAName, setPlayerAName] = useState(() => players[0]?.name || "Zhao Xintong");
  const [playerBName, setPlayerBName] = useState(() => players[1]?.name || "Wu Yize");
  const [roundKey, setRoundKey] = useState("QF");
  const [bestOf, setBestOf] = useState(11);
  const [depth, setDepth] = useState("deep");
  const [runNonce, setRunNonce] = useState(0);
  const [visibleSteps, setVisibleSteps] = useState(6);
  const [analyzing, setAnalyzing] = useState(false);

  const playerA = useMemo(
    () => players.find((p) => p.name === playerAName) || players[0],
    [players, playerAName]
  );
  const playerB = useMemo(
    () => players.find((p) => p.name === playerBName) || players[1] || players[0],
    [players, playerBName]
  );

  const featuredFixtures = useMemo(() => {
    const playerSet = new Set(players.map((p) => p.name));
    return matches
      .filter((m) => (m.status === "Live" || m.status === "Scheduled") && playerSet.has(m.hp) && playerSet.has(m.ap))
      .slice(0, 6);
  }, [matches, players]);

  const prediction = useMemo(
    () =>
      predictMatch({
        playerA,
        playerB,
        matches,
        roundKey,
        bestOf,
        depth,
        lang,
      }),
    [playerA, playerB, matches, roundKey, bestOf, depth, lang]
  );

  useEffect(() => {
    if (!prediction?.steps?.length) return undefined;
    const total = prediction.steps.length;
    if (runNonce === 0) {
      setVisibleSteps(total);
      setAnalyzing(false);
      return undefined;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setVisibleSteps(total);
      setAnalyzing(false);
      return undefined;
    }

    setAnalyzing(true);
    setVisibleSteps(1);
    let step = 1;
    const timer = setInterval(() => {
      step += 1;
      setVisibleSteps(step);
      if (step >= total) {
        clearInterval(timer);
        setAnalyzing(false);
      }
    }, 110);
    return () => clearInterval(timer);
  }, [runNonce, prediction?.steps?.length]);

  const applyFixture = (m) => {
    setPlayerAName(m.hp);
    setPlayerBName(m.ap);
    if (m.bo && BEST_OF_OPTIONS.includes(m.bo)) {
      setBestOf(m.bo);
    }
    setRunNonce((n) => n + 1);
  };

  const confidenceLabel =
    prediction?.confidence === "high"
      ? t.aiConfHigh
      : prediction?.confidence === "medium"
        ? t.aiConfMedium
        : t.aiConfTossup;

  const confidenceState =
    prediction?.confidence === "high"
      ? "success"
      : prediction?.confidence === "medium"
        ? "idle"
        : "syncing";

  return (
    <div className="ai-layout">
      <div className="panel">
        <div className="panel-header" style={{ marginBottom: 14 }}>
          <div>
            <div className="panel-title">
              <Bot size={18} color="var(--gold)" />
              {t.aiTitle}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{t.aiSubtitle}</div>
          </div>
          <div className="controls-row">
            <div className="dm-mode-picker" role="group" aria-label="Analysis depth">
              <button
                type="button"
                className={`dm-mode-btn ${depth === "fast" ? "active" : ""}`}
                onClick={() => {
                  setDepth("fast");
                  setRunNonce((n) => n + 1);
                }}
              >
                {t.aiModeFast}
              </button>
              <button
                type="button"
                className={`dm-mode-btn ${depth === "deep" ? "active" : ""}`}
                onClick={() => {
                  setDepth("deep");
                  setRunNonce((n) => n + 1);
                }}
              >
                {t.aiModeDeep}
              </button>
            </div>

            <StatusPill
              state={analyzing ? "syncing" : "success"}
              size="sm"
              label={analyzing ? t.aiStatusRunning : t.aiStatusReady}
              meta={prediction ? `${prediction.steps.length} ${t.aiStepsUnit}` : undefined}
              onClick={() => setRunNonce((n) => n + 1)}
            />
          </div>
        </div>

        {featuredFixtures.length > 0 && (
          <div className="ai-fixtures-bar">
            <span className="ai-fixtures-label">{t.aiQuickFixtures}:</span>
            {featuredFixtures.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`pill-btn ${playerAName === m.hp && playerBName === m.ap ? "active" : ""}`}
                onClick={() => applyFixture(m)}
              >
                {lang === "zh" ? `${m.hpZh || m.hp} vs ${m.apZh || m.ap}` : `${m.hp} vs ${m.ap}`}
              </button>
            ))}
          </div>
        )}

        <div className="ai-controls-grid">
          <label className="ai-field">
            <span>{t.aiPlayerA}</span>
            <select
              className="select"
              value={playerA?.name || ""}
              onChange={(e) => {
                setPlayerAName(e.target.value);
                setRunNonce((n) => n + 1);
              }}
            >
              {players.map((p) => (
                <option key={p.id} value={p.name}>
                  #{p.rank} {pName(p)}
                </option>
              ))}
            </select>
          </label>

          <label className="ai-field">
            <span>{t.aiPlayerB}</span>
            <select
              className="select"
              value={playerB?.name || ""}
              onChange={(e) => {
                setPlayerBName(e.target.value);
                setRunNonce((n) => n + 1);
              }}
            >
              {players.map((p) => (
                <option key={p.id} value={p.name}>
                  #{p.rank} {pName(p)}
                </option>
              ))}
            </select>
          </label>

          <label className="ai-field">
            <span>{t.aiRoundLabel}</span>
            <select
              className="select"
              value={roundKey}
              onChange={(e) => {
                setRoundKey(e.target.value);
                setRunNonce((n) => n + 1);
              }}
            >
              {ROUND_KEYS.map((rk) => (
                <option key={rk} value={rk}>
                  {t.roundNames?.[rk] || rk}
                </option>
              ))}
            </select>
          </label>

          <label className="ai-field">
            <span>{t.aiFormatLabel}</span>
            <select
              className="select"
              value={bestOf}
              onChange={(e) => {
                setBestOf(Number(e.target.value));
                setRunNonce((n) => n + 1);
              }}
            >
              {BEST_OF_OPTIONS.map((bo) => (
                <option key={bo} value={bo}>
                  {formatT(t.bestOfLabel, { bo, need: Math.ceil(bo / 2) })}
                </option>
              ))}
            </select>
          </label>

          <div className="ai-run-wrap">
            <button
              type="button"
              className="pill-btn active"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px" }}
              onClick={() => setRunNonce((n) => n + 1)}
            >
              <Play size={13} />
              {t.aiRunBtn}
            </button>
          </div>
        </div>
      </div>

      {!prediction ? (
        <div className="panel" style={{ color: "var(--text-muted)", fontSize: 13 }}>
          {t.aiSelectDifferent}
        </div>
      ) : (
        <div className="ai-results-grid">
          <div className="panel ai-verdict-card">
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div className="panel-title">
                <Swords size={18} color="var(--emerald)" />
                {t.aiVerdictTitle}
              </div>
              <StatusPill state={confidenceState} size="sm" label={confidenceLabel} />
            </div>

            <div className="ai-matchup-hero">
              <button
                type="button"
                className="ai-hero-player"
                onClick={() => onSelectPlayerName && onSelectPlayerName(playerA.name)}
              >
                <span className="ai-hero-rank mono">#{playerA.rank}</span>
                <span className="ai-hero-name">{pName(playerA)}</span>
                <span className="ai-hero-prob mono" style={{ color: prediction.winnerIsA ? "var(--gold)" : "var(--text-muted)" }}>
                  {prediction.probA}%
                </span>
              </button>

              <div className="ai-hero-score">
                <div className="ai-hero-score-val mono">
                  {prediction.predictedScoreA} - {prediction.predictedScoreB}
                </div>
                <div className="ai-hero-score-sub mono">
                  {formatT(t.bestOfLabel, { bo: bestOf, need: Math.ceil(bestOf / 2) })}
                </div>
              </div>

              <button
                type="button"
                className="ai-hero-player is-right"
                onClick={() => onSelectPlayerName && onSelectPlayerName(playerB.name)}
              >
                <span className="ai-hero-rank mono">#{playerB.rank}</span>
                <span className="ai-hero-name">{pName(playerB)}</span>
                <span className="ai-hero-prob mono" style={{ color: !prediction.winnerIsA ? "var(--gold)" : "var(--text-muted)" }}>
                  {prediction.probB}%
                </span>
              </button>
            </div>

            <div className="ai-prob-bar" aria-label="Win probability split">
              <div className="ai-prob-fill-a" style={{ width: `${prediction.probA}%` }} />
              <div className="ai-prob-fill-b" style={{ width: `${prediction.probB}%` }} />
            </div>

            <div className="ai-verdict-summary">
              <Sparkles size={14} color="var(--gold)" />
              <span>
                {formatT(t.aiProjectedWinner, {
                  name: prediction.winnerName,
                  prob: Math.max(prediction.probA, prediction.probB),
                })}
              </span>
            </div>

            <div className="ai-telemetry-note">{t.aiEngineNote}</div>
          </div>

          <ReasoningTrail
            title={t.aiTraceTitle}
            steps={prediction.steps}
            visibleCount={visibleSteps}
            analyzing={analyzing}
          />
        </div>
      )}
    </div>
  );
}
