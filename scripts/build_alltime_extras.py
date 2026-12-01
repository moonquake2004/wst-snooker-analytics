import json
import re
from collections import Counter
from html import unescape
from pathlib import Path

WIKI_147 = Path("/tmp/wiki_147.json")
WIKI_CENT = Path("/tmp/wiki_centuries.json")
ZH_NAMES_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/zh_names.json")
ALLTIME_CHAMP_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/alltime_champions.json")
DATA_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/public/data/snooker_data.json")

OUT_147 = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/alltime_147.json")
OUT_CENT = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/alltime_centuries.json")


def clean_cell(raw: str) -> str:
    txt = re.sub(r"\[[^\]]+\]", "", re.sub(r"<[^>]+>", "", unescape(raw)))
    return txt.replace("\xa0", " ").strip()


def main() -> None:
    zh_names = json.loads(ZH_NAMES_FILE.read_text(encoding="utf-8"))
    player_zh = dict(zh_names.get("players", {}))
    if ALLTIME_CHAMP_FILE.exists():
        for c in json.loads(ALLTIME_CHAMP_FILE.read_text(encoding="utf-8")):
            player_zh.setdefault(c["name"], c["nameZh"])

    player_zh["Thanawat Thirapongpaiboon"] = "塔纳瓦·提拉蓬派汶"
    player_zh["Michał Szubarczyk"] = "米哈乌·舒巴尔奇克"
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    active_map = {p["name"]: p for p in data["players"]}

    # 1. Parse all 249 official 147s from Wikipedia Table 0
    html_147 = json.loads(WIKI_147.read_text(encoding="utf-8"))["parse"]["text"]["*"]
    tables_147 = re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html_147, re.S)
    counts_147 = Counter()
    latest_147 = {}
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", tables_147[0], re.S)[1:]:
        cols = [clean_cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S)]
        if len(cols) >= 4:
            p_name = re.sub(r"\s*\([^)]*\)", "", cols[3]).strip()
            if p_name:
                counts_147[p_name] += 1
                latest_147[p_name] = cols[1].strip()

    # Also parse summary Table 1 (handles rowspan / retired players like Stephen Hendry 11)
    if len(tables_147) > 1:
        for r in re.findall(r"<tr[^>]*>(.*?)</tr>", tables_147[1], re.S)[1:]:
            cols = [clean_cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S)]
            # Row with rank has [rank, player, count, date]; rowspan row has [player, count, date]
            if len(cols) >= 3:
                if cols[0].isdigit():
                    p_name, cnt_str = cols[1], cols[2]
                else:
                    p_name, cnt_str = cols[0], cols[1]
                if p_name and cnt_str.isdigit():
                    counts_147[p_name] = max(counts_147[p_name], int(cnt_str))

    # Sync with active players' maxBreaks
    for p in data["players"]:
        mb = (p.get("career") or {}).get("maxBreaks") or 0
        if mb > counts_147[p["name"]]:
            counts_147[p["name"]] = mb

    list_147 = []
    for name, cnt in counts_147.most_common():
        if cnt < 2:
            continue
        act_p = active_map.get(name)
        list_147.append({
            "name": name,
            "nameZh": player_zh.get(name, name),
            "count": cnt,
            "latest": latest_147.get(name, ""),
            "active": bool(act_p),
            "avatar": act_p.get("avatar") if act_p else None,
        })
    OUT_147.write_text(json.dumps(list_147, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(list_147)} players with 2+ 147s. Top 5:", [(x["nameZh"], x["count"]) for x in list_147[:5]])

    # 1B. Parse all 249 individual 147 events for youngest/oldest & yearly counts
    events_147 = []
    yearly_147 = Counter()
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", tables_147[0], re.S)[1:]:
        cols = [clean_cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S)]
        if len(cols) >= 5:
            dt_str = cols[1].strip()
            p_name = re.sub(r"\s*\([^)]*\)", "", cols[3]).strip()
            age_str = cols[4].strip()
            yr_m = re.search(r"\b(19\d{2}|20\d{2})\b", dt_str)
            if yr_m:
                yearly_147[int(yr_m.group(1))] += 1
            age_m = re.search(r"(\d+)\s*years?,\s*(\d+)\s*days?", age_str)
            if age_m and p_name:
                yrs, days = int(age_m.group(1)), int(age_m.group(2))
                events_147.append({
                    "name": p_name,
                    "nameZh": player_zh.get(p_name, p_name),
                    "date": dt_str,
                    "ageDays": yrs * 365 + days,
                    "ageYrs": yrs,
                    "ageDaysRem": days,
                })

    youngest_147 = sorted(events_147, key=lambda x: x["ageDays"])[:5]
    oldest_147 = sorted(events_147, key=lambda x: -x["ageDays"])[:5]
    yearly_list = [{"year": y, "count": yearly_147[y]} for y in sorted(yearly_147.keys())]
    stats_147_out = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/alltime_147_stats.json")
    stats_147_out.write_text(
        json.dumps({"youngest": youngest_147, "oldest": oldest_147, "yearly": yearly_list}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Saved 147 chronicle stats: {len(yearly_list)} years, youngest={youngest_147[0]['nameZh']} ({youngest_147[0]['ageYrs']}y), oldest={oldest_147[0]['nameZh']} ({oldest_147[0]['ageYrs']}y)")

    # 2. Parse Career Century Break Milestones from Wikipedia Century_break Table 0
    html_cent = json.loads(WIKI_CENT.read_text(encoding="utf-8"))["parse"]["text"]["*"]
    tables_cent = re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html_cent, re.S)
    best_cent = {}
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", tables_cent[0], re.S)[1:]:
        cols = [clean_cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S)]
        if len(cols) >= 3:
            thresh_str = re.sub(r"[^\d]", "", cols[0])
            if not thresh_str:
                continue
            thresh = int(thresh_str)
            p_raw = re.sub(r"\s*\([^)]*\)", "", cols[1]).strip()
            if p_raw not in best_cent or thresh > best_cent[p_raw]["threshold"]:
                best_cent[p_raw] = {
                    "name": p_raw,
                    "nameZh": player_zh.get(p_raw, p_raw),
                    "threshold": thresh,
                    "date": cols[2].strip(),
                    "active": p_raw in active_map,
                    "avatar": active_map[p_raw].get("avatar") if p_raw in active_map else None,
                }
    list_cent = sorted(best_cent.values(), key=lambda x: (-x["threshold"], x["name"]))
    OUT_CENT.write_text(json.dumps(list_cent, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(list_cent)} career century leaders. Top 5:", [(x["nameZh"], x["threshold"]) for x in list_cent[:5]])


if __name__ == "__main__":
    main()
