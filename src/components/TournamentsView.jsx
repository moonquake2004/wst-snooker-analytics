import React, { useEffect, useMemo, useState } from "react";
import { Award, Calendar, Clock, MapPin } from "lucide-react";
import { TRANSLATIONS, formatT } from "../i18n.js";
import StatusPill from "./StatusPill.jsx";
import StatusTimeline from "./StatusTimeline.jsx";

function isTournamentOngoing(item, todayStr) {
  if (!item) return false;
  if ((item.liveCount || 0) > 0) return true;
  if (item.winner) return false;
  if (item.matchCount > 0 && item.completedCount >= item.matchCount) return false;
  if (item.startDate && item.endDate) {
    return todayStr >= item.startDate && todayStr <= item.endDate;
  }
  return false;
}

export default function TournamentsView({ tournaments, matches, onSelectPlayerName, lang = "zh" }) {
  const t = TRANSLATIONS[lang];
  const todayStr = new Date().toISOString().slice(0, 10);

  const [query, setQuery] = useState("");
  const [selectedTid, setSelectedTid] = useState(() => {
    const ongoing = tournaments.find((item) => isTournamentOngoing(item, todayStr));
    return ongoing?.id || tournaments[0]?.id || "";
  });
  const [roundFilter, setRoundFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    setRoundFilter("all");
    setStatusFilter("all");
  }, [selectedTid]);

  const tLabel = (item) => (lang === "zh" ? item?.nameZh || item?.name : item?.name) || "";
  const wLabel = (item) => (lang === "zh" ? item?.winnerZh || item?.winner : item?.winner) || "";

  const filteredTournaments = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? tournaments.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            (item.nameZh && item.nameZh.toLowerCase().includes(q)) ||
            (item.city && item.city.toLowerCase().includes(q)) ||
            (item.country && item.country.toLowerCase().includes(q))
        )
      : tournaments;
    // Pin ongoing tournaments first while keeping chronological order inside each group
    return [...list].sort((a, b) => {
      const oa = isTournamentOngoing(a, todayStr) ? 1 : 0;
      const ob = isTournamentOngoing(b, todayStr) ? 1 : 0;
      return ob - oa;
    });
  }, [tournaments, query, todayStr]);

  const activeTournament = useMemo(
    () => tournaments.find((item) => item.id === selectedTid) || filteredTournaments[0],
    [tournaments, filteredTournaments, selectedTid]
  );

  const tournamentMatches = useMemo(() => {
    if (!activeTournament) return [];
    return matches
      .filter((m) => m.tid === activeTournament.id)
      .filter((m) => roundFilter === "all" || m.round === roundFilter)
      .filter((m) => statusFilter === "all" || m.status === statusFilter)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [matches, activeTournament, roundFilter, statusFilter]);

  const locationStr = [activeTournament?.venue, activeTournament?.city, activeTournament?.country]
    .filter(Boolean)
    .join(", ");

  const dateRange = activeTournament?.startDate
    ? activeTournament.endDate && activeTournament.endDate !== activeTournament.startDate
      ? `${activeTournament.startDate} ~ ${activeTournament.endDate}`
      : activeTournament.startDate
    : "-";

  const translateStatus = (status) => {
    if (status === "Completed") return t.statusCompleted;
    if (status === "Live") return t.statusLive;
    return t.statusScheduled;
  };

  const activeOngoing = isTournamentOngoing(activeTournament, todayStr);

  const roundTimelineItems = useMemo(() => {
    if (!activeTournament?.rounds?.length) return [];
    const tidMatches = matches.filter((m) => m.tid === activeTournament.id);
    return activeTournament.rounds.map((r) => {
      const rMatches = tidMatches.filter((m) => m.round === r);
      const completed = rMatches.filter((m) => m.status === "Completed").length;
      const live = rMatches.filter((m) => m.status === "Live").length;
      let status = "scheduled";
      if (live > 0 || (completed > 0 && completed < rMatches.length)) {
        status = "live";
      } else if (rMatches.length > 0 && completed === rMatches.length) {
        status = "completed";
      }
      const matchWithZh = rMatches.find((m) => m.roundZh);
      return {
        id: r,
        label: lang === "zh" && matchWithZh ? matchWithZh.roundZh : r,
        meta: rMatches.length > 0 ? `${completed}/${rMatches.length}` : undefined,
        status,
      };
    });
  }, [activeTournament, matches, lang]);

  return (
    <div className="tournaments-layout">
      <div className="panel tournaments-list-panel">
        <div className="panel-header">
          <div className="panel-title">
            <Calendar size={18} color="var(--gold)" />
            {formatT(t.tournamentsTitle, { n: filteredTournaments.length })}
          </div>
        </div>
        <input
          className="input"
          placeholder={t.searchTournaments}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ width: "100%", marginBottom: 12 }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {filteredTournaments.map((item) => {
            const active = activeTournament?.id === item.id;
            const ongoing = isTournamentOngoing(item, todayStr);
            return (
              <div
                key={item.id}
                onClick={() => setSelectedTid(item.id)}
                className={ongoing ? "tournament-card-live" : ""}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  cursor: "pointer",
                  border: `1px solid ${active ? "var(--gold)" : "var(--border)"}`,
                  background: active ? "var(--gold-soft)" : "var(--bg-elevated)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{tLabel(item)}</div>
                  {ongoing && (
                    <StatusPill
                      state="live"
                      size="sm"
                      label={t.ongoingBadge}
                      meta={item.liveCount > 0 ? `${item.liveCount} ${t.liveUnit}` : undefined}
                    />
                  )}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-muted)", marginTop: 4, gap: 8 }}>
                  <span className="mono">{item.startDate || "-"}</span>
                  <span className="mono">
                    {item.completedCount}/{item.matchCount} {t.completedUnit}
                    {item.liveCount > 0 ? ` · ${item.liveCount} ${t.liveUnit}` : ""}
                  </span>
                </div>
                {(item.city || item.winner || item.prize) && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--gold)", marginTop: 3, gap: 8 }}>
                    <span>{[item.city, item.country].filter(Boolean).join(", ")}</span>
                    <span className="mono">
                      {item.winner ? `🏆 ${wLabel(item)}` : item.prize?.total ? `£${item.prize.total.toLocaleString()}` : ""}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel tournaments-detail-panel">
        {activeTournament && (
          <div
            style={{
              background: "var(--bg-elevated)",
              border: `1px solid ${activeOngoing ? "rgba(244, 63, 94, 0.55)" : "var(--border-bright)"}`,
              borderRadius: 12,
              padding: "14px 16px",
              marginBottom: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
              <div className="panel-title">{tLabel(activeTournament)}</div>
              {activeOngoing && (
                <StatusPill
                  state="live"
                  size="sm"
                  label={t.ongoingBadge}
                  meta={`${activeTournament.completedCount}/${activeTournament.matchCount}`}
                />
              )}
            </div>
            {lang === "zh" && activeTournament.nameZh && activeTournament.nameZh !== activeTournament.name && (
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
                {activeTournament.name}
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 12, color: "var(--text-muted)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Clock size={13} color="var(--gold)" />
                {t.tournamentDates}: <strong style={{ color: "var(--text)" }} className="mono">{dateRange}</strong>
              </span>
              {locationStr && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <MapPin size={13} color="var(--gold)" />
                  {t.tournamentLocation}: <strong style={{ color: "var(--text)" }}>{locationStr}</strong>
                </span>
              )}
              <span>
                {t.tournamentSeason}: <strong style={{ color: "var(--text)" }} className="mono">{activeTournament.season}</strong>
              </span>
              {activeTournament.winner && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--gold)" }}>
                  <Award size={14} />
                  {t.tournamentChampion}: <strong>{wLabel(activeTournament)}</strong>
                </span>
              )}
            </div>

            {activeTournament.prize && (
              <div className="tournament-prize-strip">
                <div className="tournament-prize-item">
                  <span className="tournament-prize-label">{t.tournamentPrizeTotal}</span>
                  <span className="tournament-prize-val mono">£{activeTournament.prize.total.toLocaleString()}</span>
                </div>
                <div className="tournament-prize-item">
                  <span className="tournament-prize-label">{t.tournamentPrizeWinner}</span>
                  <span className="tournament-prize-val mono" style={{ color: "var(--gold)" }}>
                    £{activeTournament.prize.winner.toLocaleString()}
                  </span>
                </div>
                <div className="tournament-prize-item">
                  <span className="tournament-prize-label">{t.tournamentPrizeRunnerUp}</span>
                  <span className="tournament-prize-val mono" style={{ color: "var(--emerald)" }}>
                    £{activeTournament.prize.runnerUp.toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            <StatusTimeline
              title={t.roundTimelineTitle}
              items={roundTimelineItems}
              activeId={roundFilter === "all" ? null : roundFilter}
              onSelectItem={(id) => setRoundFilter((prev) => (prev === id ? "all" : id))}
            />

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12, alignItems: "center" }}>
              <select
                className="select"
                value={roundFilter}
                onChange={(e) => setRoundFilter(e.target.value)}
                style={{ fontSize: 12, padding: "6px 10px" }}
              >
                <option value="all">{t.allRounds}</option>
                {(activeTournament.rounds || []).map((r) => {
                  const matchWithZh = matches.find((m) => m.tid === activeTournament.id && m.round === r && m.roundZh);
                  return (
                    <option key={r} value={r}>
                      {lang === "zh" && matchWithZh ? matchWithZh.roundZh : r}
                    </option>
                  );
                })}
              </select>

              {[
                { key: "all", label: `${t.allStatuses} (${activeTournament.matchCount})` },
                { key: "Completed", label: `${t.statusCompleted} (${activeTournament.completedCount})` },
                { key: "Live", label: `${t.statusLive} (${activeTournament.liveCount})` },
                { key: "Scheduled", label: `${t.statusScheduled} (${activeTournament.scheduledCount || 0})` },
              ].map((st) => (
                <button
                  key={st.key}
                  className={`pill-btn ${statusFilter === st.key ? "active" : ""}`}
                  onClick={() => setStatusFilter(st.key)}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {tournamentMatches.map((m) => {
            const hpLabel = lang === "zh" ? m.hpZh || m.hp : m.hp;
            const apLabel = lang === "zh" ? m.apZh || m.ap : m.ap;
            const roundLabel = lang === "zh" ? m.roundZh || m.round : m.round;
            return (
              <div key={m.id} className="match-item">
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <button
                      onClick={() => onSelectPlayerName(m.hp)}
                      style={{
                        background: "none",
                        border: "none",
                        color: m.w === m.hp ? "var(--emerald)" : "var(--text)",
                        fontWeight: 600,
                        cursor: "pointer",
                        fontSize: 13,
                      }}
                    >
                      {hpLabel}
                    </button>
                    <span className="mono" style={{ color: m.status === "Scheduled" ? "var(--text-muted)" : "var(--gold)", fontWeight: 700 }}>
                      {m.status === "Scheduled" || (m.status !== "Completed" && m.status !== "Live" && m.hs === 0 && m.as === 0)
                        ? "vs"
                        : m.hs !== null && m.as !== null
                          ? `${m.hs} - ${m.as}`
                          : "vs"}
                    </span>
                    <button
                      onClick={() => onSelectPlayerName(m.ap)}
                      style={{
                        background: "none",
                        border: "none",
                        color: m.w === m.ap ? "var(--emerald)" : "var(--text)",
                        fontWeight: 600,
                        cursor: "pointer",
                        fontSize: 13,
                      }}
                    >
                      {apLabel}
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
                    {roundLabel}
                    {m.bo
                      ? ` · ${lang === "zh" ? `${m.bo}局${Math.ceil(m.bo / 2)}胜` : formatT(t.bestOfLabel, { bo: m.bo })}`
                      : ""}
                    {m.date ? ` · ${m.date}` : ""}
                  </div>
                </div>
                <StatusPill
                  size="sm"
                  state={m.status === "Live" ? "live" : m.status === "Scheduled" ? "scheduled" : "success"}
                  label={translateStatus(m.status)}
                />
              </div>
            );
          })}
          {tournamentMatches.length === 0 && (
            <div style={{ color: "var(--text-muted)", fontSize: 13, padding: 12 }}>{t.noMatchesFilter}</div>
          )}
        </div>
      </div>
    </div>
  );
}
