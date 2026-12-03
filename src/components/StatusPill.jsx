import React from "react";
import { AlertCircle, CheckCircle2, Clock, RefreshCw } from "lucide-react";

/**
 * Compact status pill adapted from designme.dev StatusPill patterns
 * to the snooker-analytics emerald/gold/rose theme.
 */
export default function StatusPill({
  state = "idle",
  label,
  meta,
  onClick,
  disabled = false,
  title,
  size = "md",
  className = "",
}) {
  const isButton = typeof onClick === "function";
  const Tag = isButton ? "button" : "span";

  const renderIndicator = () => {
    if (state === "syncing") {
      return <RefreshCw size={size === "sm" ? 11 : 13} className="spin" aria-hidden="true" />;
    }
    if (state === "success") {
      return <CheckCircle2 size={size === "sm" ? 11 : 13} aria-hidden="true" />;
    }
    if (state === "error") {
      return <AlertCircle size={size === "sm" ? 11 : 13} aria-hidden="true" />;
    }
    if (state === "scheduled") {
      return <Clock size={size === "sm" ? 11 : 13} aria-hidden="true" />;
    }
    return <span className={`dm-pill-dot dm-pill-dot--${state}`} aria-hidden="true" />;
  };

  return (
    <Tag
      type={isButton ? "button" : undefined}
      onClick={onClick}
      disabled={isButton ? disabled : undefined}
      title={title}
      className={`dm-status-pill dm-status-pill--${state} dm-status-pill--${size} ${isButton ? "dm-status-pill--interactive" : ""} ${className}`.trim()}
    >
      <span className="dm-status-pill__lead">
        {renderIndicator()}
        <span className="dm-status-pill__label">{label}</span>
      </span>
      {meta !== undefined && meta !== null && meta !== "" && (
        <span className="dm-status-pill__meta mono">{meta}</span>
      )}
    </Tag>
  );
}
