from collections import Counter, defaultdict
import pandas as pd

players = pd.read_csv("/content/players.csv")
rankings = pd.read_csv("/content/world_rankings_official.csv")
centuries = pd.read_csv("/content/centuries_count.csv")
ast = pd.read_csv("/content/players_ast.csv")
matches = pd.read_csv("/content/matches_2026.csv")

# Filter completed matches with valid scores
completed = matches[matches["status"] == "Completed"].copy()
completed["homePlayerScore"] = pd.to_numeric(completed["homePlayerScore"], errors="coerce")
completed["awayPlayerScore"] = pd.to_numeric(completed["awayPlayerScore"], errors="coerce")
completed = completed.dropna(subset=["homePlayerScore", "awayPlayerScore"])
# Exclude 0-0 walkovers/voids if any
completed = completed[(completed["homePlayerScore"] > 0) | (completed["awayPlayerScore"] > 0)]

# Compute per-player match & frame stats
stats = defaultdict(lambda: {"matches": 0, "wins": 0, "losses": 0, "frames_won": 0, "frames_lost": 0})
h2h = defaultdict(lambda: [0, 0])  # sorted pair -> [p1_wins, p2_wins]

for _, row in completed.iterrows():
    h = row["homePlayerName"]
    a = row["awayPlayerName"]
    hs = int(row["homePlayerScore"])
    as_ = int(row["awayPlayerScore"])
    w = row["winnerName"]
    if not h or not a or not w:
        continue

    stats[h]["matches"] += 1
    stats[a]["matches"] += 1
    stats[h]["frames_won"] += hs
    stats[h]["frames_lost"] += as_
    stats[a]["frames_won"] += as_
    stats[a]["frames_lost"] += hs

    if w == h:
        stats[h]["wins"] += 1
        stats[a]["losses"] += 1
    elif w == a:
        stats[a]["wins"] += 1
        stats[h]["losses"] += 1

    pair = tuple(sorted([h, a]))
    if w == pair[0]:
        h2h[pair][0] += 1
    elif w == pair[1]:
        h2h[pair][1] += 1

stats_rows = []
for name, s in stats.items():
    m = s["matches"]
    tf = s["frames_won"] + s["frames_lost"]
    stats_rows.append({
        "playerName": name,
        "matches": m,
        "wins": s["wins"],
        "losses": s["losses"],
        "winRate": round(s["wins"] / m * 100, 1) if m else 0.0,
        "framesWon": s["frames_won"],
        "framesLost": s["frames_lost"],
        "frameWinRate": round(s["frames_won"] / tf * 100, 1) if tf else 0.0,
    })

stats_df = pd.DataFrame(stats_rows)

# Merge with rankings, centuries, ast, and players
merged = rankings[["position", "playerID", "playerName", "country", "prizeMoney"]].merge(
    stats_df, on="playerName", how="left"
).merge(
    centuries[["playerName", "centuriesCount"]], on="playerName", how="left"
).merge(
    ast[["playerName", "playerAst"]], on="playerName", how="left"
).merge(
    players[["playerID", "dob", "turnedPro", "nickname"]], on="playerID", how="left"
)

merged.to_csv("/content/player_stats_2026.csv", index=False, encoding="utf-8-sig")

# Build report
lines = [
    "=== WST 斯诺克 2026+ 赛季数据分析报告 ===",
    f"总比赛记录: {len(matches)} 场",
    f"已完赛有效场次: {len(completed)} 场",
    f"涵盖赛事数: {completed['tournamentName'].nunique()} 站",
    "",
    "--- 1. 2026+ 胜率榜 Top 15 (至少 15 场完赛) ---",
]

qualified = merged[merged["matches"] >= 15].sort_values(
    by=["winRate", "wins"], ascending=[False, False]
).head(15)
for _, r in qualified.iterrows():
    lines.append(
        f"#{int(r['position']):>2} {r['playerName']:<22} "
        f"胜率 {r['winRate']:>5.1f}% ({int(r['wins'])}胜{int(r['losses'])}负) | "
        f"局胜率 {r['frameWinRate']:>5.1f}%"
    )

lines.extend(["", "--- 2. 中国军团 (CHN) 现役排名前 15 表现 ---"])
chn = merged[merged["country"] == "CHN"].sort_values("position").head(15)
for _, r in chn.iterrows():
    m_str = f"{int(r['wins'])}胜{int(r['losses'])}负 ({r['winRate']}%)" if pd.notna(r["matches"]) else "无完赛记录"
    c_str = f"{int(r['centuriesCount'])}" if pd.notna(r["centuriesCount"]) else "-"
    a_str = f"{r['playerAst']:.1f}s" if pd.notna(r["playerAst"]) else "-"
    lines.append(
        f"#{int(r['position']):>3} {r['playerName']:<18} "
        f"奖金 £{int(r['prizeMoney']):>9,} | 战绩 {m_str:<18} | 破百 {c_str:>3} | AST {a_str}"
    )

lines.extend(["", "--- 3. 2026+ 高频交手对决 Top 10 ---"])
top_h2h = sorted(h2h.items(), key=lambda x: x[1][0] + x[1][1], reverse=True)[:10]
for (p1, p2), (w1, w2) in top_h2h:
    lines.append(f"{p1} vs {p2}: {w1} - {w2} (共 {w1 + w2} 场)")

lines.extend(["", "--- 4. 世界前 16 出杆速度 (AST) 与破百对比 ---"])
top16 = merged[merged["position"] <= 16].sort_values("playerAst")
for _, r in top16.iterrows():
    a_str = f"{r['playerAst']:.1f}s" if pd.notna(r["playerAst"]) else "-"
    c_str = f"{int(r['centuriesCount'])}" if pd.notna(r["centuriesCount"]) else "-"
    lines.append(f"#{int(r['position']):>2} {r['playerName']:<20} AST {a_str:<6} | 破百 {c_str:>3}")

# Correlation check
corr_df = merged[["position", "prizeMoney", "winRate", "centuriesCount", "playerAst"]].dropna()
lines.extend([
    "",
    "--- 5. 指标相关性 (Pearson r, 有效样本 " + str(len(corr_df)) + " 人) ---",
    f"奖金 vs 胜率: {corr_df['prizeMoney'].corr(corr_df['winRate']):.3f}",
    f"奖金 vs 破百数: {corr_df['prizeMoney'].corr(corr_df['centuriesCount']):.3f}",
    f"奖金 vs 出杆时间(AST): {corr_df['prizeMoney'].corr(corr_df['playerAst']):.3f}",
])

report = "\n".join(lines)
with open("/content/snooker_analysis_report.txt", "w", encoding="utf-8") as f:
    f.write(report)

print(report, flush=True)
