import React from "react";
import { Check, Clock } from "lucide-react";

/**
 * Stepped progression timeline adapted from designme.dev Status Timeline patterns.
 * Displays tournament round progression or event stages with interactive filtering.
 */
export default function StatusTimeline({
  title,
  items = [],
  activeId = null,
  onSelectItem,
  emptyText,
}) {
  if (!items.length && !emptyText) return null;

  return (
    <div className="dm-timeline-wrap">
      {title && <div className="dm-timeline-title">{title}</div>}
      {items.length === 0 ? (
        <div className="dm-timeline-empty">{emptyText}</div>
      ) : (
        <div className="dm-timeline" role="list">
          {items.map((item) => {
            const isSelected = activeId && activeId === item.id;
            const clickable = typeof onSelectItem === "function";
            const Tag = clickable ? "button" : "div";
            return (
              <Tag
                key={item.id}
                type={clickable ? "button" : undefined}
                role={clickable ? undefined : "listitem"}
                onClick={clickable ? () => onSelectItem(item.id) : undefined}
                className={`dm-timeline-node dm-timeline-node--${item.status} ${isSelected ? "is-selected" : ""} ${clickable ? "is-clickable" : ""}`.trim()}
              >
                <span className="dm-timeline-marker" aria-hidden="true">
                  {item.status === "completed" ? (
                    <Check size={10} strokeWidth={2.75} />
                  ) : item.status === "live" ? (
                    <span className="dm-timeline-pulse" />
                  ) : (
                    <Clock size={10} />
                  )}
                </span>
                <span className="dm-timeline-content">
                  <span className="dm-timeline-label">{item.label}</span>
                  {item.meta && <span className="dm-timeline-meta mono">{item.meta}</span>}
                </span>
              </Tag>
            );
          })}
        </div>
      )}
    </div>
  );
}
