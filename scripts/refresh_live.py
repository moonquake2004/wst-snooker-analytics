import json
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

WST_DATA = Path("/Users/waterfly/gemini工作区/wst-snooker-data")
RAW_DIR = WST_DATA / "raw"
RANKINGS_DIR = RAW_DIR / "rankings"
TOURNAMENTS_DIR = RAW_DIR / "tournaments"
EXPORT_SCRIPT = WST_DATA / "export_csv.py"
BUILD_SCRIPT = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/build_data.py")


def fetch_json(url: str) -> dict:
    res = subprocess.run(
        ["curl", "-sS", "--max-time", "15", url],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(res.stdout)


def main() -> None:
    today = datetime.now().strftime("%Y-%m-%d")
    cutoff_start = (datetime.now() - timedelta(days=21)).strftime("%Y-%m-%d")
    cutoff_end = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")

    # 1. Refresh rankings (Official, Live, Centuries, AST)
    rankings_list = json.loads((RAW_DIR / "rankings_list.json").read_text(encoding="utf-8"))
    for r in rankings_list:
        rid = r["id"]
        try:
            rdata = fetch_json(f"https://rankings.snooker.web.gc.wstservices.co.uk/v2/{rid}")
            (RANKINGS_DIR / f"{rid}.json").write_text(json.dumps(rdata, ensure_ascii=False, indent=2), encoding="utf-8")
        except Exception as exc:
            print(f"Skip ranking {rid}: {exc}", flush=True)

    # 2. Refresh active/recent tournaments (within recent 21 days to +7 days)
    tournaments = json.loads((RAW_DIR / "tournaments.json").read_text(encoding="utf-8"))
    updated = 0
    for t in tournaments:
        a = t.get("attributes", {})
        sd = a.get("customStartDate") or a.get("startDate") or ""
        ed = a.get("customEndDate") or a.get("endDate") or sd
        if sd and sd <= cutoff_end and ed >= cutoff_start:
            tid = t["id"]
            try:
                tdata = fetch_json(f"https://tournaments.snooker.web.gc.wstservices.co.uk/v2/{tid}")
                (TOURNAMENTS_DIR / f"{tid}.json").write_text(json.dumps(tdata, ensure_ascii=False, indent=2), encoding="utf-8")
                updated += 1
            except Exception as exc:
                print(f"Skip tournament {tid}: {exc}", flush=True)

    print(f"[{today}] Refreshed {updated} active/recent tournaments.", flush=True)

    # 3. Rebuild CSVs and frontend JSON
    subprocess.run(["python3", str(EXPORT_SCRIPT)], check=True)
    subprocess.run(["python3", str(BUILD_SCRIPT)], check=True)


if __name__ == "__main__":
    main()
