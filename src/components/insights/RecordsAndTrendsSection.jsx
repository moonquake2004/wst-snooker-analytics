import React from "react";
import { Award, Flame, Gauge, ShieldAlert, Target, Zap } from "lucide-react";

export default function RecordsAndTrendsSection({
  t,
  lang,
  pName,
  playerMap,
  endOfSeasonList,
  betVictorList,
  crucibleBubble,
  tourSurvivalBubble,
  longKings,
  shortKings,
  whitewashLeaders,
  vsFastTop,
  vsSlowTop,
  hotFormTop,
  yearlyDom,
  stats147,
  onSelectPlayer,
}) {
  return (
    <>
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
                  <span style={{ fontWeight: 600 }}>{item.player ? pName(item.player) : lang === "zh" ? item.nameZh || item.name : item.name}</span>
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
                  <span style={{ fontWeight: 600 }}>{item.player ? pName(item.player) : lang === "zh" ? item.nameZh || item.name : item.name}</span>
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
                      #{i + 1} {item.player ? pName(item.player) : lang === "zh" ? item.nameZh || item.name : item.name} ({item.wins}{t.winsUnit})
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
              {(stats147.oldest || []).map((item, i, arr) => {
                const sameDayTotal = arr.filter((x) => x.name === item.name && x.date === item.date).length;
                const sameDayOrder = sameDayTotal > 1
                  ? arr.slice(0, i + 1).filter((x) => x.name === item.name && x.date === item.date).length
                  : 0;
                return (
                  <div key={`${item.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 0", borderBottom: "1px solid rgba(30,63,49,0.4)", gap: 8 }}>
                    <span>
                      #{i + 1} {lang === "zh" ? item.nameZh : item.name}
                      {sameDayOrder > 0 && (
                        <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: 6 }}>
                          {lang === "zh" ? `· 同场第${sameDayOrder}杆` : `· #${sameDayOrder} same match`}
                        </span>
                      )}
                    </span>
                    <span className="mono" style={{ color: "var(--gold)" }}>
                      {item.ageYrs}{t.ageYearsUnit}{item.ageDaysRem}{t.ageDaysUnit} ({item.date})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
