import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Sparkles } from "lucide-react";

/**
 * Reasoning Trail component adapted from designme.dev Reasoning Trail / Trace View patterns.
 * Shows step-by-step analytical evidence and directional impact for each prediction factor.
 */
export default function ReasoningTrail({ steps = [], visibleCount = steps.length, title, analyzing = false }) {
  const [expandedId, setExpandedId] = useState(null);

  if (!steps.length) return null;

  return (
    <div className="dm-trace-card">
      <div className="dm-trace-header">
        <div className="dm-trace-title">
          <Sparkles size={15} color="var(--gold)" />
          <span>{title}</span>
        </div>
        <span className="dm-trace-count mono">
          {Math.min(visibleCount, steps.length)}/{steps.length}
        </span>
      </div>

      <div className="dm-trace-list">
        {steps.map((step, idx) => {
          const isVisible = idx < visibleCount;
          const isCurrent = analyzing && idx === visibleCount;
          const isExpanded = expandedId === step.id;
          const edgeClass =
            step.impact > 0.12 ? "is-pos" : step.impact < -0.12 ? "is-neg" : "is-neutral";

          return (
            <div
              key={step.id}
              className={`dm-trace-step ${isVisible ? "is-done" : isCurrent ? "is-running" : "is-pending"}`}
            >
              <button
                type="button"
                className="dm-trace-step-btn"
                onClick={() => setExpandedId((prev) => (prev === step.id ? null : step.id))}
                aria-expanded={isExpanded}
              >
                <span className="dm-trace-step-left">
                  <span className="dm-trace-step-icon" aria-hidden="true">
                    {isVisible ? (
                      <CheckCircle2 size={14} color="var(--emerald)" />
                    ) : (
                      <span className={`dm-trace-step-dot ${isCurrent ? "is-pulsing" : ""}`} />
                    )}
                  </span>
                  <span className="dm-trace-step-index mono">0{idx + 1}</span>
                  <span className="dm-trace-step-name">{step.title}</span>
                </span>

                <span className="dm-trace-step-right">
                  <span className={`dm-trace-impact mono ${edgeClass}`}>
                    {step.impact > 0 ? `+${step.impact.toFixed(2)}` : step.impact.toFixed(2)}
                  </span>
                  <span className="dm-trace-ms mono">{step.durationMs}ms</span>
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </span>
              </button>

              <div className="dm-trace-summary">{step.summary}</div>

              {isExpanded && step.evidence?.length > 0 && (
                <div className="dm-trace-evidence">
                  {step.evidence.map((ev, eIdx) => (
                    <span key={eIdx} className="dm-trace-ev-pill mono">
                      {ev}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
