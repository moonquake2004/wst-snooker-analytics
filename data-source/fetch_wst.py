import csv
import json
import os
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "raw"
RANKINGS_DIR = RAW_DIR / "rankings"
TOURNAMENTS_DIR = RAW_DIR / "tournaments"
PROCESSED_DIR = BASE_DIR / "processed"

for d in (RAW_DIR, RANKINGS_DIR, TOURNAMENTS_DIR, PROCESSED_DIR):
    d.mkdir(parents=True, exist_ok=True)


def fetch_json(url: str) -> dict:
    """Fetch JSON via curl using macOS system trust store."""
    res = subprocess.run(
        ["curl", "-sS", "--max-time", "20", url],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(res.stdout)


def fetch_all_pages(start_url: str) -> list:
    """Follow JSON:API links.next pagination if present."""
    items = []
    url = start_url
    while url:
        payload = fetch_json(url)
        data = payload.get("data", [])
        if isinstance(data, list):
            items.extend(data)
        else:
            items.append(data)
        url = (payload.get("links") or {}).get("next")
    return items


def save_json(path: Path, obj) -> None:
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    print("1. Fetching players...", flush=True)
    players = fetch_all_pages("https://players.snooker.web.gc.wstservices.co.uk/v2")
    save_json(RAW_DIR / "players.json", players)
    print(f"   Saved {len(players)} players.", flush=True)

    print("2. Fetching rankings list...", flush=True)
    rankings_list = fetch_all_pages("https://rankings.snooker.web.gc.wstservices.co.uk/v2")
    save_json(RAW_DIR / "rankings_list.json", rankings_list)
    print(f"   Saved {len(rankings_list)} ranking definitions.", flush=True)

    for r in rankings_list:
        rid = r["id"]
        rname = r.get("attributes", {}).get("name", rid)
        try:
            rdata = fetch_json(f"https://rankings.snooker.web.gc.wstservices.co.uk/v2/{rid}")
            save_json(RANKINGS_DIR / f"{rid}.json", rdata)
            print(f"   Ranking '{rname}': {len(rdata.get('data', []))} rows", flush=True)
        except Exception as exc:
            print(f"   Failed ranking {rid}: {exc}", flush=True)

    print("3. Fetching tournaments list...", flush=True)
    tournaments = fetch_all_pages("https://tournaments.snooker.web.gc.wstservices.co.uk/v2")
    save_json(RAW_DIR / "tournaments.json", tournaments)
    print(f"   Saved {len(tournaments)} tournaments.", flush=True)

    # Fetch detail for 2026 tournaments (startDate >= 2026-01-01)
    recent = [
        t for t in tournaments
        if (t.get("attributes", {}).get("startDate") or "") >= "2026-01-01"
    ]
    print(f"4. Fetching details for {len(recent)} tournaments in 2026+...", flush=True)
    for t in recent:
        tid = t["id"]
        tname = t.get("attributes", {}).get("name", tid)
        try:
            tdata = fetch_json(f"https://tournaments.snooker.web.gc.wstservices.co.uk/v2/{tid}")
            save_json(TOURNAMENTS_DIR / f"{tid}.json", tdata)
            included = tdata.get("included", [])
            print(f"   Tournament '{tname}': included={len(included)}", flush=True)
        except Exception as exc:
            print(f"   Failed tournament {tid}: {exc}", flush=True)


if __name__ == "__main__":
    main()
