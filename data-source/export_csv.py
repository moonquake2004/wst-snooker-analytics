import csv
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "raw"
RANKINGS_DIR = RAW_DIR / "rankings"
TOURNAMENTS_DIR = RAW_DIR / "tournaments"
PROCESSED_DIR = BASE_DIR / "processed"
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def player_full_name(attrs: dict) -> str:
    first = attrs.get("customFirstName") or attrs.get("firstName") or ""
    last = attrs.get("customSurname") or attrs.get("surname") or ""
    return f"{first} {last}".strip()


def write_csv(path: Path, fieldnames: list, rows: list) -> None:
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    # 1. Players
    players_raw = load_json(RAW_DIR / "players.json")
    player_map = {}
    player_rows = []
    for p in players_raw:
        pid = p["id"]
        a = p.get("attributes", {})
        name = player_full_name(a)
        player_map[pid] = {
            "name": name,
            "country": a.get("country") or "",
            "slug": a.get("playerSlug") or "",
        }
        player_rows.append({
            "playerID": pid,
            "name": name,
            "nickname": a.get("customNickname") or a.get("nickname") or "",
            "country": a.get("country") or "",
            "countryCode": a.get("countryCode") or "",
            "dob": a.get("customDob") or a.get("dob") or "",
            "turnedPro": a.get("customTurnedPro") or a.get("turnedPro") or "",
            "slug": a.get("playerSlug") or "",
        })
    write_csv(
        PROCESSED_DIR / "players.csv",
        ["playerID", "name", "nickname", "country", "countryCode", "dob", "turnedPro", "slug"],
        player_rows,
    )
    print(f"players.csv: {len(player_rows)} rows")

    # 2. Rankings
    rankings_list = load_json(RAW_DIR / "rankings_list.json")
    for r in rankings_list:
        rid = r["id"]
        attrs = r.get("attributes", {})
        rname = attrs.get("name", "")
        is_live = attrs.get("live", False)
        rfile = RANKINGS_DIR / f"{rid}.json"
        if not rfile.exists():
            continue
        rdata = load_json(rfile).get("data", [])
        rows = []
        for item in rdata:
            ia = item.get("attributes", {})
            pid = (item.get("relationships", {}).get("participant", {}).get("data") or {}).get("id", "")
            pinfo = player_map.get(pid, {})
            rows.append({
                "position": ia.get("position"),
                "playerID": pid,
                "playerName": pinfo.get("name", ""),
                "country": pinfo.get("country", ""),
                "prizeMoney": ia.get("prizeMoney"),
                "centuriesCount": ia.get("centuriesCount"),
                "playerAst": ia.get("playerAst"),
            })
        if rname == "World Rankings" and not is_live:
            out_name = "world_rankings_official.csv"
        elif rname == "World Rankings" and is_live:
            out_name = "world_rankings_live.csv"
        elif rname == "Centuries Count":
            out_name = "centuries_count.csv"
        elif rname == "Players AST":
            out_name = "players_ast.csv"
        else:
            continue
        write_csv(
            PROCESSED_DIR / out_name,
            ["position", "playerID", "playerName", "country", "prizeMoney", "centuriesCount", "playerAst"],
            rows,
        )
        print(f"{out_name}: {len(rows)} rows")

    # 3. Tournaments
    tournaments_raw = load_json(RAW_DIR / "tournaments.json")
    t_rows = []
    for t in tournaments_raw:
        a = t.get("attributes", {})
        t_rows.append({
            "tournamentID": t["id"],
            "name": a.get("name") or "",
            "season": a.get("season") or "",
            "startDate": a.get("customStartDate") or a.get("startDate") or "",
            "endDate": a.get("customEndDate") or a.get("endDate") or "",
            "city": a.get("city") or "",
            "country": a.get("country") or "",
            "winner": a.get("winner") or "",
        })
    write_csv(
        PROCESSED_DIR / "tournaments.csv",
        ["tournamentID", "name", "season", "startDate", "endDate", "city", "country", "winner"],
        t_rows,
    )
    print(f"tournaments.csv: {len(t_rows)} rows")

    # 4. Matches from 2026+ tournament detail JSONs
    match_rows = []
    for tfile in sorted(TOURNAMENTS_DIR.glob("*.json")):
        tdata = load_json(tfile).get("data", {})
        ta = tdata.get("attributes", {})
        tname = ta.get("name") or ""
        tseason = ta.get("season") or ""
        for m in ta.get("matches") or []:
            hp = m.get("homePlayer") or {}
            ap = m.get("awayPlayer") or {}
            hname = player_full_name(hp) if hp else player_map.get(m.get("homePlayerID", ""), {}).get("name", "")
            aname = player_full_name(ap) if ap else player_map.get(m.get("awayPlayerID", ""), {}).get("name", "")
            hs = m.get("homePlayerScore")
            as_ = m.get("awayPlayerScore")
            winner = ""
            if m.get("status") == "Completed" and hs is not None and as_ is not None:
                if hs > as_:
                    winner = hname
                elif as_ > hs:
                    winner = aname
            match_rows.append({
                "matchID": m.get("matchID") or "",
                "tournamentID": tdata.get("id") or "",
                "tournamentName": tname,
                "season": tseason,
                "round": m.get("round") or "",
                "status": m.get("status") or "",
                "startDateTime": m.get("startDateTime") or "",
                "numberOfFrames": m.get("numberOfFrames") or "",
                "homePlayerID": m.get("homePlayerID") or "",
                "homePlayerName": hname,
                "homePlayerScore": hs if hs is not None else "",
                "awayPlayerID": m.get("awayPlayerID") or "",
                "awayPlayerName": aname,
                "awayPlayerScore": as_ if as_ is not None else "",
                "winnerName": winner,
            })
    write_csv(
        PROCESSED_DIR / "matches_2026.csv",
        [
            "matchID", "tournamentID", "tournamentName", "season", "round",
            "status", "startDateTime", "numberOfFrames",
            "homePlayerID", "homePlayerName", "homePlayerScore",
            "awayPlayerID", "awayPlayerName", "awayPlayerScore", "winnerName",
        ],
        match_rows,
    )
    print(f"matches_2026.csv: {len(match_rows)} rows")


if __name__ == "__main__":
    main()
