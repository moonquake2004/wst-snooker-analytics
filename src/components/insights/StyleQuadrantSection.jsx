import React, { useState } from "react";
import { Flame, Gauge, ShieldAlert } from "lucide-react";
import { formatT } from "../../i18n.js";

export default function StyleQuadrantSection({
  t,
  lang,
  pName,
  scatterPlayers,
  fastestTop5,
  slowestTop5,
  deciderKings,
  biggestUpsets,
  onSelectPlayer,
}) {
  const [hoveredDot, setHoveredDot] = useState(null);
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
    <>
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

              {(() => {
                // Deterministic collision avoidance for Top-16 scatter labels
                const placed = [];
                const getLabelPos = (cx, cy, text) => {
                  const estW = text.length * 9 + 6;
                  const estH = 12;
                  const candidates = [
                    { dx: 7, dy: 3, anchor: "start" },
                    { dx: -7, dy: 3, anchor: "end" },
                    { dx: 0, dy: -9, anchor: "middle" },
                    { dx: 0, dy: 14, anchor: "middle" },
                    { dx: 8, dy: -7, anchor: "start" },
                    { dx: -8, dy: 12, anchor: "end" },
                  ];
                  for (const c of candidates) {
                    const lx = c.anchor === "start" ? cx + c.dx : c.anchor === "end" ? cx + c.dx - estW : cx + c.dx - estW / 2;
                    const ly = cy + c.dy - estH + 2;
                    if (lx < PAD.l || lx + estW > W - PAD.r || ly < PAD.t || ly + estH > H - PAD.b) continue;
                    const hit = placed.some((b) => !(lx + estW < b.x || lx > b.x + b.w || ly + estH < b.y || ly > b.y + b.h));
                    if (!hit) {
                      placed.push({ x: lx, y: ly, w: estW, h: estH });
                      return c;
                    }
                  }
                  return null;
                };

                return scatterPlayers.map((p) => {
                  const cx = xPos(p.ast);
                  const cy = yPos(p.winRate);
                  const isTop16 = p.rank <= 16;
                  const isChn = p.country === "CHN";
                  const fill = isChn ? "#f43f5e" : isTop16 ? "#d4af37" : "#10b981";
                  const shortLabel = isTop16 ? pName(p).split("·").pop().split(" ").pop() : "";
                  const labelPos = isTop16 ? getLabelPos(cx, cy, shortLabel) : null;
                  return (
                    <g
                      key={p.id}
                      style={{ cursor: "pointer" }}
                      onMouseEnter={() => setHoveredDot(p)}
                      onMouseLeave={() => setHoveredDot(null)}
                      onClick={() => onSelectPlayer(p)}
                    >
                      <circle cx={cx} cy={cy} r={isTop16 ? 5.5 : 3.8} fill={fill} fillOpacity={0.85} stroke="#07130e" strokeWidth="1" />
                      {labelPos && (
                        <text
                          x={cx + labelPos.dx}
                          y={cy + labelPos.dy}
                          textAnchor={labelPos.anchor}
                          fill="#f3efe6"
                          fontSize="9.5"
                          opacity={0.92}
                        >
                          {shortLabel}
                        </text>
                      )}
                    </g>
                  );
                });
              })()}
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
    </>
  );
}
