import csv
import json
import os
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPTS_DIR.parent
DEFAULT_DATA_ROOT = PROJECT_ROOT / "data-source" if (PROJECT_ROOT / "data-source").exists() else PROJECT_ROOT.parent / "wst-snooker-data"
DATA_ROOT = Path(os.environ.get("WST_DATA_DIR", DEFAULT_DATA_ROOT))
OUT_DIR = PROJECT_ROOT / "public/data"

ZH_FILE = SCRIPTS_DIR / "zh_names.json"
ZH_DETAILS_FILE = SCRIPTS_DIR / "zh_details_cache.json"
ALLTIME_CHAMP_FILE = SCRIPTS_DIR / "alltime_champions.json"
ALLTIME_147_FILE = SCRIPTS_DIR / "alltime_147.json"
ALLTIME_147_STATS_FILE = SCRIPTS_DIR / "alltime_147_stats.json"
ALLTIME_CENT_FILE = SCRIPTS_DIR / "alltime_centuries.json"
ALLTIME_PRIZE_FILE = SCRIPTS_DIR / "alltime_prize_money.json"
OUT_DIR.mkdir(parents=True, exist_ok=True)

KNOWN_TOURNAMENTS = [
    ("Riyadh Season Snooker Championship", "利雅得斯诺克锦标赛"),
    ("Saudi Arabia Snooker Masters", "沙特斯诺克大师赛"),
    ("World Championship", "世界斯诺克锦标赛"),
    ("UK Championship", "英国锦标赛"),
    ("Champion of Champions", "冠中冠赛"),
    ("Championship League", "冠军联赛"),
    ("German Masters", "德国大师赛"),
    ("Welsh Open", "威尔士公开赛"),
    ("Scottish Open", "苏格兰公开赛"),
    ("English Open", "英格兰公开赛"),
    ("Northern Ireland Open", "北爱尔兰公开赛"),
    ("British Open", "英国公开赛"),
    ("World Grand Prix", "世界大奖赛"),
    ("Players Championship", "球员锦标赛"),
    ("Tour Championship", "巡回锦标赛"),
    ("International Championship", "国际锦标赛"),
    ("Shanghai Masters", "上海大师赛"),
    ("China Championship", "中国锦标赛"),
    ("China Open", "中国公开赛"),
    ("Wuhan Open", "武汉公开赛"),
    ("World Open", "世界公开赛"),
    ("Shenzhen Open", "深圳公开赛"),
    ("Shoot Out", "单局限时赛"),
    ("European Masters", "欧洲大师赛"),
    ("Gibraltar Open", "直布罗陀公开赛"),
    ("Turkish Masters", "土耳其大师赛"),
    ("Xi'an Grand Prix", "西安大奖赛"),
    ("Paul Hunter Classic", "保罗·亨特经典赛"),
    ("Australian Goldfields Open", "澳大利亚公开赛"),
    ("Indian Open", "印度公开赛"),
    ("Wuxi Classic", "无锡精英赛"),
    ("Riga Masters", "里加大师赛"),
    ("Grand Prix", "大奖赛"),
    ("Masters", "大师赛"),
]

TITLE_PATTERNS = [
    r"\bwin(?:s|ning)?\b", r"\bwon\b", r"\bclaim(?:s|ing)?\b",
    r"\bcapture(?:s|d)?\b", r"\bretain(?:s|ed)?\b", r"\blift(?:s|ed)?\b",
    r"\bconquer(?:s|ed)?\b", r"\btitle\b", r"\bchampion\b",
]
RUNNER_PATTERNS = [
    r"\brunner-up\b", r"\bfinal defeat\b", r"\blosing\b", r"\blost\b",
    r"\bdefeat to\b", r"\bbeaten in the final\b",
]


def read_csv(path: Path) -> list[dict]:
    with path.open("r", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def to_num(val, cast=float):
    if val is None or val == "":
        return None
    try:
        num = float(val)
        return int(round(num)) if cast is int else num
    except ValueError:
        return None


def translate_last_win(text: str) -> str:
    out = text
    for t_en, t_zh in KNOWN_TOURNAMENTS:
        out = out.replace(t_en, t_zh)
    return out


def translate_tournament_fallback(name: str) -> str:
    s = name
    reps = [
        ("BetVictor Championship League Snooker Invitational", "冠军联赛邀请赛"),
        ("BetVictor Championship League Snooker", "冠军联赛"),
        ("Leasing Options UK Championship", "英国锦标赛"),
        ("UK Championship", "英国锦标赛"),
        ("Johnstone's Paint Masters", "大师赛"),
        ("Sportsbet.io Champion of Champions", "冠中冠赛"),
        ("Sportsbet.io Players Championship", "球员锦标赛"),
        ("Sportsbet.io Tour Championship", "巡回锦标赛"),
        ("Players Championship", "球员锦标赛"),
        ("Tour Championship", "巡回锦标赛"),
        ("Halo World Championship", "世界斯诺克锦标赛"),
        ("World Championship", "世界斯诺克锦标赛"),
        ("Machineseeker German Masters", "德国大师赛"),
        ("MachineSeeker German Masters", "德国大师赛"),
        ("German Masters", "德国大师赛"),
        ("BetVictor Welsh Open", "威尔士公开赛"),
        ("BetVictor Scottish Open", "苏格兰公开赛"),
        ("BetVictor English Open", "英格兰公开赛"),
        ("BetVictor Northern Ireland Open", "北爱尔兰公开赛"),
        ("Unibet British Open", "英国公开赛"),
        ("British Open", "英国公开赛"),
        ("Saudi Arabia Snooker Masters", "沙特斯诺克大师赛"),
        ("Riyadh Season Snooker Championship", "利雅得斯诺克锦标赛"),
        ("Xi'an Grand Prix", "西安大奖赛"),
        ("World Grand Prix", "世界大奖赛"),
        ("World Open", "世界公开赛"),
        ("International Championship", "国际锦标赛"),
        ("Shanghai Masters", "上海大师赛"),
        ("China Open", "中国公开赛"),
        ("Wuhan Open", "武汉公开赛"),
        ("Shenzhen Open", "深圳公开赛"),
        ("European Masters", "欧洲大师赛"),
        ("TAOM Shoot Out", "单局限时赛"),
        ("Shoot Out", "单局限时赛"),
        ("Asia-Oceania Q School", "亚太 Q School 资格赛"),
        ("Q School", "Q School 资格赛"),
        ("Qualifiers", "资格赛"),
        ("Winners Group", "胜者组"),
        ("Group ", "第"),
        ("Event ", "第"),
    ]
    for en, zh in reps:
        s = s.replace(en, zh)
    return s


def classify_highlight(desc: str) -> str:
    low = desc.lower()
    is_title = any(
        k in low
        for k in [
            "wins ", "won ", "claims ", "captures ", "retains ",
            "title", "champion", "lifts the trophy",
        ]
    ) and "world amateur" not in low
    is_runner_up = any(
        k in low
        for k in [
            "runner-up", "losing ", "lost ", "beaten in the final",
            "reaches the final", "reached the final",
        ]
    )
    if is_title and is_runner_up:
        return "both"
    if is_title:
        return "title"
    if is_runner_up:
        return "runner_up"
    return "milestone"


def find_opponent_and_score(text: str, player_name: str, sorted_names: list[str], is_runner: bool = False) -> tuple[str, str]:
    score_match = re.search(r"\b(\d{1,2}-\d{1,2})\b", text)
    score = score_match.group(1) if score_match else ""
    loss_pat = r"(?:losing(?:\s+\d{1,2}-\d{1,2})?\s+to|lost(?:\s+\d{1,2}-\d{1,2})?\s+to|defeat to|defeat against|runner-up to)\s+([A-Z][A-Za-z'\-]+(?:\s+[A-Z][A-Za-z'\-]+){1,2})"
    win_pat = r"(?:beating|defeating|thrashing|victory over|final defeat of|defeat of)\s+([A-Z][A-Za-z'\-]+(?:\s+[A-Z][A-Za-z'\-]+){1,2})"
    pats = [loss_pat] if is_runner else [win_pat, loss_pat]
    for pat in pats:
        for m in re.finditer(pat, text):
            cand = m.group(1).strip()
            for known in sorted_names:
                if known != player_name and known in cand:
                    return known, score
    if is_runner:
        return "", score
    for known in sorted_names:
        if known == player_name:
            continue
        idx = text.find(known)
        if idx != -1:
            prefix = text[max(0, idx - 12) : idx].lower()
            if any(w in prefix for w in ["after ", "since ", "behind ", "like "]):
                continue
            return known, score
    return "", score


def extract_finals_from_highlights(highlights: list[dict], player_name: str, player_zh: dict) -> list[dict]:
    results = []
    seen_keys = set()
    sorted_names = sorted(player_zh.keys(), key=len, reverse=True)

    for h in sorted(highlights, key=lambda x: x.get("year") or 0, reverse=True):
        year = h.get("year")
        desc = (h.get("description") or "").strip()
        if not desc or not year:
            continue
        sentences = re.split(r"(?<=[.!?])\s+", desc)
        for idx, sent in enumerate(sentences):
            low = sent.lower()
            if any(skip in low for skip in ["world amateur", "q school", "having previously won", "previously won"]):
                continue
            if "semi-final" in low and "final" not in low.replace("semi-final", ""):
                continue

            found_t = None
            for t_en, t_zh in KNOWN_TOURNAMENTS:
                if t_en.lower() in low:
                    found_t = (t_en, t_zh)
                    break
            if not found_t:
                continue

            is_runner = any(re.search(p, low) for p in RUNNER_PATTERNS)
            if "final defeat of" in low or "defeat of" in low:
                is_runner = False
            elif is_runner and not (re.search(r"(?<!quarter-)(?<!semi-)\bfinal\b", low) or "runner-up" in low):
                is_runner = False

            is_title = (not is_runner) and any(re.search(p, low) for p in TITLE_PATTERNS)
            if not is_title and not is_runner:
                continue
            if is_title and any(x in low for x in ["wins a match", "wins three", "wins nine", "wins four", "first-round", "quarter-final"]):
                if "title" not in low and "final" not in low and "retains" not in low:
                    continue

            opp_en, score = find_opponent_and_score(sent, player_name, sorted_names, is_runner=is_runner)
            if (not opp_en or not score) and idx + 1 < len(sentences):
                next_sent = sentences[idx + 1]
                next_low = next_sent.lower()
                if "final" in next_low or "victory over" in next_low or "beating" in next_low:
                    n_opp, n_score = find_opponent_and_score(next_sent, player_name, sorted_names, is_runner=is_runner)
                    opp_en = opp_en or n_opp
                    score = score or n_score

            key = (year, found_t[0], "runner_up" if is_runner else "title")
            if key in seen_keys:
                continue
            seen_keys.add(key)

            results.append({
                "year": year,
                "result": "runner_up" if is_runner else "title",
                "tournament": found_t[0],
                "tournamentZh": found_t[1],
                "opponent": opp_en,
                "opponentZh": player_zh.get(opp_en, opp_en) if opp_en else "",
                "score": score,
                "source": "highlight",
            })

    return results


def bucket_round(rnd: str) -> str:
    low = (rnd or "").lower()
    if not low:
        return ""
    if "quarter" in low:
        return "QF"
    if "semi" in low:
        return "SF"
    if "final" in low:
        return "F"
    if "round 1" in low or "pre-qual" in low or "wildcard" in low:
        return "R1"
    if "round 2" in low or "last 64" in low or "last 48" in low or "last 32" in low:
        return "R2_32"
    if "round 3" in low or "round 4" in low or "last 16" in low:
        return "L16"
    return ""


def main() -> None:
    zh_data = json.loads(ZH_FILE.read_text(encoding="utf-8"))
    player_zh = zh_data.get("players", {})
    player_zh["Mina Awad"] = "米娜·阿瓦德"
    extra_opps = {
        "Yan Bingtao": "颜丙涛",
        "Luca Brecel": "卢卡·布雷塞尔",
        "Stephen Lee": "斯蒂芬·李",
        "Matthew Stevens": "马修·史蒂文斯",
        "Stephen Maguire": "斯蒂芬·马奎尔",
        "Graeme Dott": "格雷姆·多特",
        "Peter Ebdon": "彼得·艾伯顿",
        "Ken Doherty": "肯·达赫迪",
        "Steve Davis": "史蒂夫·戴维斯",
        "Stephen Hendry": "斯蒂芬·亨德利",
        "Jimmy White": "吉米·怀特",
        "Mark King": "马克·金",
        "Allister Carter": "阿里·卡特",
        "Liang Wenbo": "梁文博",
        "Ricky Walden": "里奇·沃顿",
    }
    for k, v in extra_opps.items():
        player_zh[k] = v

    tournament_zh = zh_data.get("tournaments", {})
    country_zh = zh_data.get("countries", {})
    round_zh = zh_data.get("rounds", {})
    details_zh = json.loads(ZH_DETAILS_FILE.read_text(encoding="utf-8")) if ZH_DETAILS_FILE.exists() else {}

    prizes_path = Path(__file__).resolve().parent / "tournament_prizes.json"
    prize_rules = json.loads(prizes_path.read_text(encoding="utf-8")).get("rules", []) if prizes_path.exists() else []

    def resolve_tournament_prize(name: str, season: int, start_date: str) -> dict | None:
        if not name or not prize_rules:
            return None
        lower = name.lower()
        if "qualifiers" in lower or "q school" in lower or "q tour" in lower:
            return None
        year_match = re.search(r"(20\d{2})", name) or re.search(r"^(20\d{2})", start_date or "")
        year = int(year_match.group(1)) if year_match else int(season or 2026)
        for rule in prize_rules:
            if not any(kw in lower for kw in rule.get("match", [])):
                continue
            if any(ex in lower for ex in rule.get("exclude", [])):
                continue
            if rule.get("includeAll") and not all(req in lower for req in rule["includeAll"]):
                continue
            if rule.get("minYear") and year < rule["minYear"]:
                continue
            if rule.get("maxYear") and year > rule["maxYear"]:
                continue
            return {
                "total": rule["total"],
                "winner": rule["winner"],
                "runnerUp": rule["runnerUp"],
                "currency": "GBP",
            }
        return None

    details_path = DATA_ROOT / "raw/player_details.json"
    player_details = json.loads(details_path.read_text(encoding="utf-8")) if details_path.exists() else {}

    players_raw = json.loads((DATA_ROOT / "raw/players.json").read_text(encoding="utf-8"))
    media_map = {}
    bio_map = {}
    for p in players_raw:
        pid = p["id"]
        attrs = p.get("attributes", {})
        media = attrs.get("media") or {}
        profile = media.get("profile")
        media_map[pid] = f"https://images.gc.wstservices.co.uk/fit-in/240x240/{profile}" if profile else None
        bio_map[pid] = {
            "nickname": attrs.get("customNickname") or attrs.get("nickname") or "",
            "dob": attrs.get("customDob") or attrs.get("dob") or "",
            "turnedPro": attrs.get("customTurnedPro") or attrs.get("turnedPro"),
            "slug": attrs.get("playerSlug") or "",
        }

    t_raw_list = json.loads((DATA_ROOT / "raw/tournaments.json").read_text(encoding="utf-8"))
    t_meta_map = {}
    for t in t_raw_list:
        a = t.get("attributes", {})
        t_meta_map[t["id"]] = {
            "name": a.get("name") or "",
            "season": a.get("season") or 2026,
            "startDate": a.get("customStartDate") or a.get("startDate") or "",
            "endDate": a.get("customEndDate") or a.get("endDate") or "",
            "city": a.get("city") or "",
            "country": a.get("country") or "",
            "venue": a.get("venue") or "",
            "winner": a.get("winner") or "",
        }

    matches = []
    tournaments_summary = {}
    official_finals_by_player = {}

    def full_name(pobj: dict) -> str:
        f = pobj.get("customFirstName") or pobj.get("firstName") or ""
        l = pobj.get("customSurname") or pobj.get("surname") or ""
        return f"{f} {l}".strip()

    for tfile in sorted((DATA_ROOT / "raw/tournaments").glob("*.json")):
        tdata = json.loads(tfile.read_text(encoding="utf-8")).get("data", {})
        tid = tdata.get("id") or tfile.stem
        ta = tdata.get("attributes", {})
        meta = t_meta_map.get(tid, {})
        resolved_tname = meta.get("name") or ta.get("name") or ""
        t_zh = tournament_zh.get(resolved_tname) or translate_tournament_fallback(resolved_tname)

        if tid not in tournaments_summary:
            winner_en = meta.get("winner") or ta.get("winner") or ""
            t_season = meta.get("season") or ta.get("season") or 2026
            t_start = meta.get("startDate") or ta.get("startDate") or ""
            t_prize = resolve_tournament_prize(resolved_tname, t_season, t_start)
            tournaments_summary[tid] = {
                "id": tid,
                "name": resolved_tname,
                "nameZh": t_zh,
                "season": t_season,
                "startDate": t_start,
                "endDate": meta.get("endDate") or ta.get("endDate") or "",
                "city": meta.get("city") or ta.get("city") or "",
                "country": meta.get("country") or ta.get("country") or "",
                "venue": meta.get("venue") or ta.get("venue") or "",
                "winner": winner_en,
                "winnerZh": player_zh.get(winner_en, winner_en) if winner_en else "",
                "prize": t_prize,
                "matchCount": 0,
                "completedCount": 0,
                "liveCount": 0,
                "scheduledCount": 0,
                "rounds": [],
            }
        ts = tournaments_summary[tid]

        for m in ta.get("matches") or []:
            status = m.get("status") or ""
            hs = to_num(m.get("homePlayerScore"), int)
            as_ = to_num(m.get("awayPlayerScore"), int)
            if status == "Completed" and (hs is None or as_ is None or (hs == 0 and as_ == 0)):
                continue

            hp = full_name(m.get("homePlayer") or {})
            ap = full_name(m.get("awayPlayer") or {})
            if not hp or not ap:
                continue

            w = ""
            if status == "Completed" and hs is not None and as_ is not None:
                if hs > as_:
                    w = hp
                elif as_ > hs:
                    w = ap

            rnd = m.get("round") or ""
            dt = (m.get("startDateTime") or "")[:16]
            bo = to_num(m.get("numberOfFrames"), int)

            ts["matchCount"] += 1
            if status == "Completed":
                ts["completedCount"] += 1
                if rnd.strip().lower() == "final" and w:
                    if not ts["winner"]:
                        ts["winner"] = w
                        ts["winnerZh"] = player_zh.get(w, w)
                    yr = int(dt[:4]) if dt[:4].isdigit() else (ts["season"] or 2026)
                    loser = ap if w == hp else hp
                    official_finals_by_player.setdefault(w, []).append({
                        "year": yr,
                        "result": "title",
                        "tournament": resolved_tname,
                        "tournamentZh": t_zh,
                        "opponent": loser,
                        "opponentZh": player_zh.get(loser, loser),
                        "score": f"{max(hs, as_)}-{min(hs, as_)}",
                        "source": "official",
                    })
                    official_finals_by_player.setdefault(loser, []).append({
                        "year": yr,
                        "result": "runner_up",
                        "tournament": resolved_tname,
                        "tournamentZh": t_zh,
                        "opponent": w,
                        "opponentZh": player_zh.get(w, w),
                        "score": f"{min(hs, as_)}-{max(hs, as_)}",
                        "source": "official",
                    })
            elif status == "Live":
                ts["liveCount"] += 1
            else:
                ts["scheduledCount"] += 1

            if rnd and rnd not in ts["rounds"]:
                ts["rounds"].append(rnd)

            matches.append({
                "id": m.get("matchID") or "",
                "tid": tid,
                "tname": resolved_tname,
                "tnameZh": t_zh,
                "round": rnd,
                "roundZh": round_zh.get(rnd, rnd),
                "status": status,
                "date": dt,
                "bo": bo,
                "hp": hp,
                "hpZh": player_zh.get(hp, hp),
                "hs": hs,
                "ap": ap,
                "apZh": player_zh.get(ap, ap),
                "as": as_,
                "w": w,
                "wZh": player_zh.get(w, w) if w else "",
            })

    stats_rows = read_csv(DATA_ROOT / "analysis/player_stats_2026.csv")
    live_rows = {r["playerID"]: to_num(r["position"], int) for r in read_csv(DATA_ROOT / "processed/world_rankings_live.csv")}
    live_prize = {r["playerID"]: to_num(r["prizeMoney"], int) for r in read_csv(DATA_ROOT / "processed/world_rankings_live.csv")}
    ast_by_name = {r["playerName"]: to_num(r["playerAst"], float) for r in stats_rows if r.get("playerAst")}

    round_rec = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    style_rec = defaultdict(lambda: {"fw": 0, "fl": 0, "sw": 0, "sl": 0})
    for m in matches:
        if m["status"] != "Completed" or not m["w"]:
            continue
        bkt = bucket_round(m["round"])
        hp, ap, w = m["hp"], m["ap"], m["w"]
        if bkt:
            round_rec[hp][bkt][0 if w == hp else 1] += 1
            round_rec[ap][bkt][0 if w == ap else 1] += 1
        h_ast = ast_by_name.get(hp)
        a_ast = ast_by_name.get(ap)
        if a_ast:
            if a_ast < 21.5:
                style_rec[hp]["fw" if w == hp else "fl"] += 1
            elif a_ast >= 25.0:
                style_rec[hp]["sw" if w == hp else "sl"] += 1
        if h_ast:
            if h_ast < 21.5:
                style_rec[ap]["fw" if w == ap else "fl"] += 1
            elif h_ast >= 25.0:
                style_rec[ap]["sw" if w == ap else "sl"] += 1

    players = []
    for r in stats_rows:
        pid = r["playerID"]
        name = r["playerName"]
        country = r["country"]
        b = bio_map.get(pid, {})
        nickname = b.get("nickname") or r.get("nickname") or ""
        det = player_details.get(pid, {})
        cs = det.get("careerStats") or {}
        r_titles = cs.get("rankingTitles") or 0
        r_finals = cs.get("rankingFinals") or 0
        r_runner_ups = max(0, r_finals - r_titles)
        last_win = cs.get("lastTournamentWin") or ""

        s_stats = det.get("seasonStats") or []
        fifty_plus = sum(s.get("fiftyPlusBreaks") or 0 for s in s_stats)
        highest_break = max([s.get("highestBreak") or 0 for s in s_stats] or [0])

        highlights_raw = det.get("careerHighlights") or []
        milestones = []
        for h in sorted(highlights_raw, key=lambda x: x.get("year") or 0, reverse=True):
            desc = (h.get("description") or "").strip()
            if not desc:
                continue
            milestones.append({
                "year": h.get("year"),
                "kind": classify_highlight(desc),
                "desc": desc,
                "descZh": details_zh.get(desc, desc),
            })

        # Structured official 2023-2027 finals take priority over narrative highlights
        official_list = list(official_finals_by_player.get(name, []))
        highlight_list = extract_finals_from_highlights(highlights_raw, name, player_zh)
        finals_list = list(official_list)
        for hf in highlight_list:
            dup = any(
                of["year"] == hf["year"]
                and (hf["tournamentZh"] in of["tournamentZh"] or of["tournamentZh"] in hf["tournamentZh"])
                for of in finals_list
            )
            if not dup:
                finals_list.append(hf)
        finals_list.sort(key=lambda x: x["year"], reverse=True)

        r_profile = {}
        for bk in ["R1", "R2_32", "L16", "QF", "SF", "F"]:
            rw, rl = round_rec[name][bk]
            if rw + rl > 0:
                r_profile[bk] = {"w": rw, "l": rl, "rate": round(rw / (rw + rl) * 100, 1)}

        st = style_rec[name]
        ft = st["fw"] + st["fl"]
        sl_t = st["sw"] + st["sl"]
        style_matchup = {
            "fastW": st["fw"], "fastL": st["fl"], "fastRate": round(st["fw"] / ft * 100, 1) if ft else None,
            "slowW": st["sw"], "slowL": st["sl"], "slowRate": round(st["sw"] / sl_t * 100, 1) if sl_t else None,
        }

        players.append({
            "id": pid,
            "name": name,
            "nameZh": player_zh.get(name, name),
            "nickname": nickname,
            "nicknameZh": details_zh.get(nickname, nickname) if nickname else "",
            "country": country,
            "countryZh": country_zh.get(country, country),
            "rank": to_num(r["position"], int),
            "liveRank": live_rows.get(pid),
            "prizeMoney": to_num(r["prizeMoney"], int) or 0,
            "livePrizeMoney": live_prize.get(pid) or 0,
            "matches": to_num(r["matches"], int) or 0,
            "wins": to_num(r["wins"], int) or 0,
            "losses": to_num(r["losses"], int) or 0,
            "winRate": to_num(r["winRate"], float) or 0.0,
            "framesWon": to_num(r["framesWon"], int) or 0,
            "framesLost": to_num(r["framesLost"], int) or 0,
            "frameWinRate": to_num(r["frameWinRate"], float) or 0.0,
            "centuries": to_num(r["centuriesCount"], int),
            "fiftyPlus": fifty_plus,
            "highestBreak": highest_break,
            "ast": to_num(r["playerAst"], float),
            "dob": b.get("dob") or "",
            "turnedPro": b.get("turnedPro"),
            "avatar": media_map.get(pid),
            "career": {
                "highestRanking": cs.get("highestRanking"),
                "rankingTitles": r_titles,
                "rankingFinals": r_finals,
                "runnerUps": r_runner_ups,
                "tripleCrownTitles": cs.get("tripleCrownTitles") or 0,
                "worldChampionships": cs.get("worldChampionships") or 0,
                "masters": cs.get("masters") or 0,
                "ukChampionships": cs.get("ukChampionships") or 0,
                "maxBreaks": cs.get("maxBreaks") or 0,
                "lastWin": last_win,
                "lastWinZh": translate_last_win(details_zh.get(last_win, last_win)) if last_win else "",
            },
            "finalsList": finals_list,
            "milestones": milestones,
            "roundProfile": r_profile,
            "styleMatchup": style_matchup,
        })

    tournaments_list = sorted(
        [t for t in tournaments_summary.values() if t["matchCount"] > 0],
        key=lambda x: x["startDate"] or "9999",
        reverse=True,
    )

    def load_ranking_board(rid: str, limit: int = 128) -> list[dict]:
        rpath = DATA_ROOT / f"raw/rankings/{rid}.json"
        if not rpath.exists():
            return []
        rdata = json.loads(rpath.read_text(encoding="utf-8")).get("data", [])
        rows = []
        p_lookup = {p["id"]: p for p in players}
        for item in rdata[:limit]:
            ia = item.get("attributes", {})
            pid = (item.get("relationships", {}).get("participant", {}).get("data") or {}).get("id", "")
            pinfo = p_lookup.get(pid, {})
            pname = pinfo.get("name", "")
            if not pname:
                continue
            rows.append({
                "pos": ia.get("position"),
                "id": pid,
                "name": pname,
                "nameZh": pinfo.get("nameZh", pname),
                "country": pinfo.get("country", ""),
                "countryZh": pinfo.get("countryZh", ""),
                "prize": ia.get("prizeMoney") or 0,
                "safe": bool(ia.get("twoYearCardSafe")),
                "top64": bool(ia.get("top64Secured")),
            })
        return rows

    one_year_list = load_ranking_board("a7fa4b57-8458-5834-9f41-788a4dbf61d1", 40)
    end_of_season_list = load_ranking_board("38350b71-4a18-51cf-96a4-101f514b72ec", 128)
    bet_victor_list = load_ranking_board("0e5de7ca-3c41-5864-84b1-fcf0e31d0a4c", 16)
    alltime_champions = json.loads(ALLTIME_CHAMP_FILE.read_text(encoding="utf-8")) if ALLTIME_CHAMP_FILE.exists() else []
    alltime_prize = json.loads(ALLTIME_PRIZE_FILE.read_text(encoding="utf-8")) if ALLTIME_PRIZE_FILE.exists() else []
    alltime_147 = json.loads(ALLTIME_147_FILE.read_text(encoding="utf-8")) if ALLTIME_147_FILE.exists() else []
    stats_147 = json.loads(ALLTIME_147_STATS_FILE.read_text(encoding="utf-8")) if ALLTIME_147_STATS_FILE.exists() else {}
    alltime_cent = json.loads(ALLTIME_CENT_FILE.read_text(encoding="utf-8")) if ALLTIME_CENT_FILE.exists() else []

    completed_matches_count = sum(1 for m in matches if m["status"] == "Completed")

    core_bundle = {
        "updatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "completedMatchesCount": completed_matches_count,
        "players": players,
        "tournaments": tournaments_list,
        "oneYearList": one_year_list,
        "endOfSeasonList": end_of_season_list,
        "betVictorList": bet_victor_list,
        "allTimeChampions": alltime_champions,
        "allTimePrize": alltime_prize,
        "allTime147": alltime_147,
        "stats147": stats_147,
        "allTimeCenturies": alltime_cent,
    }
    core_file = OUT_DIR / "snooker_core.json"
    matches_file = OUT_DIR / "snooker_matches.json"
    core_file.write_text(json.dumps(core_bundle, ensure_ascii=False), encoding="utf-8")
    matches_file.write_text(json.dumps(matches, ensure_ascii=False), encoding="utf-8")
    print(
        f"Built {core_file.name} ({core_file.stat().st_size / 1024:.1f} KB) + "
        f"{matches_file.name} ({matches_file.stat().st_size / 1024:.1f} KB): "
        f"{len(players)} players, {len(tournaments_list)} tournaments, {len(matches)} matches"
    )


if __name__ == "__main__":
    main()
