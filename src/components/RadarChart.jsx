import React from "react";
import { TRANSLATIONS } from "../i18n.js";

const AXIS_KEYS = ["rankScore", "winRate", "frameWinRate", "centuryScore", "speedScore"];

export function normalizePlayerMetrics(p) {
  if (!p) return { rankScore: 0, winRate: 0, frameWinRate: 0, centuryScore: 0, speedScore: 0 };
  const rankScore = Math.min(100, Math.round((p.prizeMoney / 1300000) * 100));
  const winRate = Math.min(100, Math.round(p.winRate || 0));
  const frameWinRate = Math.min(100, Math.round(p.frameWinRate || 0));
  const centuryScore = Math.min(100, Math.round(((p.centuries || 0) / 36) * 100));
  const ast = p.ast || 25;
  const speedScore = Math.max(15, Math.min(100, Math.round(((34 - ast) / 18) * 100)));
  return { rankScore, winRate, frameWinRate, centuryScore, speedScore };
}

export default function RadarChart({ playerA, playerB = null, size = 260, lang = "zh" }) {
  const labels = TRANSLATIONS[lang].radarAxes;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const n = AXIS_KEYS.length;

  const pointAt = (index, valuePct) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    const dist = (valuePct / 100) * r;
    return [cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist];
  };

  const polygonPoints = (metrics) =>
    AXIS_KEYS.map((key, i) => pointAt(i, metrics[key]).join(",")).join(" ");

  const mA = normalizePlayerMetrics(playerA);
  const mB = playerB ? normalizePlayerMetrics(playerB) : null;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: "block", margin: "0 auto" }}>
      {[20, 40, 60, 80, 100].map((ring) => (
        <polygon
          key={ring}
          points={AXIS_KEYS.map((_, i) => pointAt(i, ring).join(",")).join(" ")}
          fill="none"
          stroke="rgba(154, 178, 166, 0.18)"
          strokeWidth="1"
        />
      ))}

      {AXIS_KEYS.map((key, i) => {
        const [x, y] = pointAt(i, 100);
        const [lx, ly] = pointAt(i, 122);
        return (
          <g key={key}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(154, 178, 166, 0.22)" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#9ab2a6"
              fontSize="11"
              fontWeight="600"
            >
              {labels[i]}
            </text>
          </g>
        );
      })}

      <polygon
        points={polygonPoints(mA)}
        fill="rgba(16, 185, 129, 0.28)"
        stroke="#10b981"
        strokeWidth="2"
      />

      {mB && (
        <polygon
          points={polygonPoints(mB)}
          fill="rgba(212, 175, 55, 0.24)"
          stroke="#d4af37"
          strokeWidth="2"
        />
      )}
    </svg>
  );
}
