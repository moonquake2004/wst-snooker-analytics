import json
import subprocess
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

DATA_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/public/data/snooker_data.json")
OUT_FILE = Path("/Users/waterfly/gemini工作区/wst-snooker-data/raw/player_details.json")


def fetch_one(pid: str) -> tuple[str, dict]:
    url = f"https://players.snooker.web.gc.wstservices.co.uk/v2/{pid}"
    res = subprocess.run(
        ["curl", "-sS", "--max-time", "15", url],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0 or not res.stdout.strip():
        return pid, {}
    try:
        attrs = json.loads(res.stdout).get("data", {}).get("attributes", {})
        return pid, {
            "careerStats": attrs.get("careerStats") or {},
            "careerHighlights": attrs.get("careerHighlights") or [],
            "seasonStats": attrs.get("seasonStats") or [],
        }
    except Exception:
        return pid, {}


def main() -> None:
    players = json.loads(DATA_FILE.read_text(encoding="utf-8"))["players"]
    pids = [p["id"] for p in players]
    details = {}
    with ThreadPoolExecutor(max_workers=12) as pool:
        futures = [pool.submit(fetch_one, pid) for pid in pids]
        for fut in as_completed(futures):
            pid, info = fut.result()
            details[pid] = info

    OUT_FILE.write_text(json.dumps(details, ensure_ascii=False, indent=2), encoding="utf-8")
    with_stats = sum(1 for v in details.values() if v.get("careerStats"))
    print(f"Fetched player details: {with_stats}/{len(pids)} with careerStats.")


if __name__ == "__main__":
    main()
