import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WST_DATA = Path(os.environ.get("WST_DATA_DIR", PROJECT_ROOT.parent / "wst-snooker-data"))
RAW_DIR = WST_DATA / "raw"
TOURNAMENTS_DIR = RAW_DIR / "tournaments"
TOURNAMENTS_DIR.mkdir(parents=True, exist_ok=True)


def fetch_one(tid: str) -> tuple[str, int]:
    out_file = TOURNAMENTS_DIR / f"{tid}.json"
    if out_file.exists():
        return tid, 0
    url = f"https://tournaments.snooker.web.gc.wstservices.co.uk/v2/{tid}"
    res = subprocess.run(["curl", "-sS", "--max-time", "20", url], capture_output=True, text=True)
    if res.returncode != 0 or not res.stdout.strip():
        return tid, -1
    try:
        data = json.loads(res.stdout)
        out_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        return tid, 1
    except Exception:
        return tid, -1


def main() -> None:
    tournaments = json.loads((RAW_DIR / "tournaments.json").read_text(encoding="utf-8"))
    tids = [t["id"] for t in tournaments]
    todo = [tid for tid in tids if not (TOURNAMENTS_DIR / f"{tid}.json").exists()]
    print(f"Total tournaments: {len(tids)}, missing/to fetch: {len(todo)}", flush=True)

    fetched = 0
    failed = 0
    with ThreadPoolExecutor(max_workers=10) as pool:
        futs = [pool.submit(fetch_one, tid) for tid in todo]
        for fut in as_completed(futs):
            _, status = fut.result()
            if status == 1:
                fetched += 1
            elif status == -1:
                failed += 1
    print(f"Done fetching 2023-2025 tournaments: fetched={fetched}, failed={failed}")


if __name__ == "__main__":
    main()
