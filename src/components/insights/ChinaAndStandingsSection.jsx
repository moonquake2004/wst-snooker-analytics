import React from "react";
import { Award, Flame, Target, TrendingUp, Users, Zap } from "lucide-react";
import { formatT } from "../../i18n.js";

export default function ChinaAndStandingsSection({
  t,
  lang,
  pName,
  playerMap,
  chnStats,
  deciderKings,
  biggestUpsets,
  centuryLeaders,
  generations,
  oneYearList,
  betVictorList,
  onSelectPlayer,
}) {
  return (
    <>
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
    </>
  );
}
