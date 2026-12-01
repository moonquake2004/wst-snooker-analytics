import React, { useMemo, useState } from "react";
import { Award, Trophy, X } from "lucide-react";
import RadarChart from "./RadarChart.jsx";
import { TRANSLATIONS, formatT } from "../i18n.js";

export default function PlayerModal({ player, matches, onClose, onCompare, lang = "zh" }) {
  const t = TRANSLATIONS[lang];
  const [milestoneTab, setMilestoneTab] = useState("finals");

  const recentMatches = useMemo(() => {
    if (!player) return [];
    return matches
      .filter((m) => (m.hp === player.name || m.ap === player.name) && m.status === "Completed")
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 20);
  }, [player, matches]);

  const finalsList = player?.finalsList || [];
  const milestonesAll = player?.milestones || [];

  if (!player) return null;

  const displayName = lang === "zh" ? player.nameZh || player.name : player.name;
  const countryLabel = lang === "zh" ? player.countryZh || player.country : player.country;
  const nicknameLabel = lang === "zh" ? player.nicknameZh || player.nickname : player.nickname;
  const career = player.career || {};
  const lastWinLabel = lang === "zh" ? career.lastWinZh || career.lastWin : career.lastWin;

  const bioParts = [
    nicknameLabel ? `${t.nicknameLabel}: ${nicknameLabel}` : null,
    player.dob ? `${t.dobLabel}: ${player.dob}` : null,
    player.turnedPro ? `${t.turnedProLabel}: ${player.turnedPro}` : null,
  ].filter(Boolean);

  const kindBadge = (kind) => {
    if (kind === "title") return { label: t.badgeTitle, cls: "badge-win" };
    if (kind === "both") return { label: t.badgeBoth, cls: "badge-win" };
    if (kind === "runner_up") return { label: t.badgeRunnerUp, cls: "badge-live" };
    return { label: t.badgeMilestone, cls: "country-tag" };
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {player.avatar && <img src={player.avatar} alt={displayName} className="avatar-lg" />}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>{displayName}</h2>
                <span className={`country-tag ${player.country === "CHN" ? "chn" : ""}`}>{countryLabel}</span>
                <span className="pill-btn active mono">{formatT(t.worldRankBadge, { n: player.rank })}</span>
              </div>
              {bioParts.length > 0 && (
                <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
                  {bioParts.join(" · ")}
                </p>
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="pill-btn active"
              onClick={() => {
                onCompare(player.name);
                onClose();
              }}
            >
              {t.compareBtn}
            </button>
            <button className="close-btn" onClick={onClose} aria-label={t.closeLabel}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="two-col" style={{ marginBottom: 18 }}>
          <div className="panel" style={{ marginBottom: 0 }}>
            <div className="panel-title" style={{ marginBottom: 12 }}>{t.modalRadarTitle}</div>
            <RadarChart playerA={player} size={235} lang={lang} />
          </div>

          <div className="panel" style={{ marginBottom: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <div className="kpi-label">{t.officialPrize}</div>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>£{player.prizeMoney.toLocaleString()}</div>
            </div>
            <div>
              <div className="kpi-label">{t.liveRank}</div>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>#{player.liveRank || player.rank}</div>
            </div>
            <div>
              <div className="kpi-label">{t.seasonRecord}</div>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>
                {player.wins}{t.winsShort} {player.losses}{t.lossesShort}
              </div>
              <div className="kpi-sub mono">{t.winRateLabel} {player.winRate}%</div>
            </div>
            <div>
              <div className="kpi-label">{t.frameWinRateLabel}</div>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>{player.frameWinRate}%</div>
              <div className="kpi-sub mono">{player.framesWon} / {player.framesWon + player.framesLost} {t.framesUnit}</div>
            </div>
            <div>
              <div className="kpi-label">{t.centuriesLabel}</div>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>{player.centuries ?? "-"}</div>
              {player.fiftyPlus > 0 && (
                <div className="kpi-sub mono">{t.fiftyPlusLabel}: <span style={{ whiteSpace: "nowrap" }}>{player.fiftyPlus} / {player.highestBreak || "-"}</span></div>
              )}
            </div>
            <div>
              <div className="kpi-label">{t.astLabel}</div>
              <div className="kpi-value mono" style={{ fontSize: 20 }}>{player.ast ? `${player.ast}s` : "-"}</div>
            </div>
          </div>
        </div>

        {(Object.keys(player.roundProfile || {}).length > 0 || player.styleMatchup?.fastRate !== null || player.styleMatchup?.slowRate !== null) && (
          <div className="two-col" style={{ marginBottom: 18 }}>
            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="panel-title" style={{ marginBottom: 10, fontSize: 14 }}>{t.roundProfileTitle}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {["R1", "R2_32", "L16", "QF", "SF", "F"].map((rk) => {
                  const stat = player.roundProfile?.[rk];
                  if (!stat) return null;
                  return (
                    <div key={rk} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12 }}>
                      <span style={{ width: 82, color: "var(--text-muted)" }}>{t.roundNames[rk]}</span>
                      <div className="bar-track" style={{ flex: 1 }}>
                        <div className="bar-fill" style={{ width: `${stat.rate}%` }} />
                      </div>
                      <span className="mono" style={{ width: 92, textAlign: "right" }}>
                        {stat.rate}% ({stat.w}-{stat.l})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel" style={{ marginBottom: 0 }}>
              <div className="panel-title" style={{ marginBottom: 10, fontSize: 14 }}>{t.styleMatchupTitle}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
                  <div className="kpi-label">{t.vsFastLabel}</div>
                  <div className="kpi-value mono" style={{ fontSize: 20, color: "var(--emerald)" }}>
                    {player.styleMatchup?.fastRate !== null && player.styleMatchup?.fastRate !== undefined ? `${player.styleMatchup.fastRate}%` : "-"}
                  </div>
                  <div className="kpi-sub mono">
                    {player.styleMatchup?.fastW ?? 0}{t.winsShort} {player.styleMatchup?.fastL ?? 0}{t.lossesShort}
                  </div>
                </div>
                <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
                  <div className="kpi-label">{t.vsSlowLabel}</div>
                  <div className="kpi-value mono" style={{ fontSize: 20, color: "var(--gold)" }}>
                    {player.styleMatchup?.slowRate !== null && player.styleMatchup?.slowRate !== undefined ? `${player.styleMatchup.slowRate}%` : "-"}
                  </div>
                  <div className="kpi-sub mono">
                    {player.styleMatchup?.slowW ?? 0}{t.winsShort} {player.styleMatchup?.slowL ?? 0}{t.lossesShort}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="panel" style={{ marginBottom: 18 }}>
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <div className="panel-title">
              <Trophy size={16} color="var(--gold)" />
              {t.careerTitle}
            </div>
            <div className="controls-row">
              <button
                className={`pill-btn ${milestoneTab === "finals" ? "active" : ""}`}
                onClick={() => setMilestoneTab("finals")}
              >
                {formatT(t.careerTabFinals, { n: finalsList.length })}
              </button>
              <button
                className={`pill-btn ${milestoneTab === "all" ? "active" : ""}`}
                onClick={() => setMilestoneTab("all")}
              >
                {formatT(t.careerTabAll, { n: milestonesAll.length })}
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))",
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
              <div className="kpi-label">{t.careerRankingTitles}</div>
              <div className="kpi-value mono" style={{ fontSize: 22, color: "var(--gold)" }}>{career.rankingTitles ?? 0}</div>
            </div>
            <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
              <div className="kpi-label">{t.careerRunnerUps}</div>
              <div className="kpi-value mono" style={{ fontSize: 22 }}>{career.runnerUps ?? 0}</div>
            </div>
            <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
              <div className="kpi-label">{t.careerTripleCrown}</div>
              <div className="kpi-value mono" style={{ fontSize: 22, color: "var(--emerald)" }}>{career.tripleCrownTitles ?? 0}</div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2 }}>
                {formatT(t.careerBreakdown, {
                  wc: career.worldChampionships ?? 0,
                  uk: career.ukChampionships ?? 0,
                  ma: career.masters ?? 0,
                })}
              </div>
            </div>
            <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
              <div className="kpi-label">{t.careerHighestRank}</div>
              <div className="kpi-value mono" style={{ fontSize: 22 }}>
                {career.highestRanking ? `#${career.highestRanking}` : "-"}
              </div>
            </div>
            <div style={{ background: "var(--bg-elevated)", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
              <div className="kpi-label">{t.careerMaxBreaks}</div>
              <div className="kpi-value mono" style={{ fontSize: 22 }}>{career.maxBreaks ?? 0}</div>
            </div>
          </div>

          {lastWinLabel && (
            <div style={{ fontSize: 12, color: "var(--gold)", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
              <Award size={14} />
              {t.careerLastWin}: {lastWinLabel}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 240, overflowY: "auto" }}>
            {milestoneTab === "finals" && finalsList.length > 0
              ? finalsList.map((f, idx) => {
                  const isWin = f.result === "title";
                  const tLabel = lang === "zh" ? f.tournamentZh || f.tournament : f.tournament;
                  const oppLabel = lang === "zh" ? f.opponentZh || f.opponent : f.opponent;
                  const vsText = oppLabel
                    ? `${f.score ? `${f.score} ` : ""}${isWin ? t.finalsBeat : t.finalsLostTo} ${oppLabel}`
                    : f.score || "";
                  return (
                    <div key={`${f.year}-${f.tournament}-${idx}`} className="match-item">
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span className="mono" style={{ color: "var(--gold)", fontWeight: 700 }}>{f.year}</span>
                        <span className={isWin ? "badge-win" : "badge-live"}>
                          {isWin ? t.badgeTitle : t.badgeRunnerUp}
                        </span>
                        <span style={{ fontWeight: 600 }}>{tLabel}</span>
                      </div>
                      {vsText && (
                        <div className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          {vsText}
                        </div>
                      )}
                    </div>
                  );
                })
              : (milestoneTab === "finals" ? milestonesAll : milestonesAll).map((item, idx) => {
                  const b = kindBadge(item.kind);
                  const descText = lang === "zh" ? item.descZh || item.desc : item.desc;
                  return (
                    <div key={`${item.year}-${idx}`} className="match-item" style={{ alignItems: "flex-start" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                        <span className="mono" style={{ color: "var(--gold)", fontWeight: 700 }}>{item.year || "-"}</span>
                        <span className={b.cls}>{b.label}</span>
                      </div>
                      <div style={{ flex: 1, fontSize: 12, color: "var(--text)", lineHeight: 1.5 }}>{descText}</div>
                    </div>
                  );
                })}
            {milestonesAll.length === 0 && finalsList.length === 0 && (
              <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{t.noMilestones}</div>
            )}
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-title" style={{ marginBottom: 12 }}>
            {formatT(t.recentMatchesTitle, { n: recentMatches.length })}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recentMatches.map((m) => {
              const won = m.w === player.name;
              const opp = m.hp === player.name ? (lang === "zh" ? m.apZh || m.ap : m.ap) : (lang === "zh" ? m.hpZh || m.hp : m.hp);
              const score = m.hp === player.name ? `${m.hs} - ${m.as}` : `${m.as} - ${m.hs}`;
              const tname = lang === "zh" ? m.tnameZh || m.tname : m.tname;
              const roundText = lang === "zh" ? m.roundZh || m.round : m.round;
              return (
                <div key={m.id} className="match-item">
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {lang === "zh" ? "对阵" : "vs"} {opp}{" "}
                      <span className={won ? "badge-win" : "badge-live"} style={{ marginLeft: 6 }}>
                        {won ? t.winTag : t.lossTag} {score}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {tname} · {roundText}
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>{m.date}</div>
                </div>
              );
            })}
            {recentMatches.length === 0 && (
              <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{t.noRecentMatches}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
