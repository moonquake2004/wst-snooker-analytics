import json
import re
from html import unescape
from pathlib import Path

WIKI_FILE = Path("/tmp/wiki_titles.json")
ZH_NAMES_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/zh_names.json")
DATA_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/public/data/snooker_data.json")
OUT_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/alltime_champions.json")

RETIRED_ZH = {
    "Stephen Hendry": "斯蒂芬·亨德利",
    "Steve Davis": "史蒂夫·戴维斯",
    "Peter Ebdon": "彼得·艾伯顿",
    "John Parrott": "约翰·帕洛特",
    "Ray Reardon": "雷·里尔顿",
    "Stephen Lee": "斯蒂芬·李",
    "Graeme Dott": "格雷姆·多特",
    "Mark King": "马克·金",
    "Paul Hunter": "保罗·亨特",
    "James Wattana": "詹姆斯·瓦塔纳",
    "Doug Mountjoy": "道格·芒特乔伊",
    "Alan McManus": "阿兰·麦克马努斯",
    "Cliff Thorburn": "克里夫·桑本",
    "Terry Griffiths": "特里·格里菲斯",
    "Dennis Taylor": "丹尼斯·泰勒",
    "Alex Higgins": "亚历克斯·希金斯",
    "Tony Knowles": "托尼·诺尔斯",
    "John Spencer": "约翰·斯宾塞",
    "Willie Thorne": "威利·索恩",
    "Neal Foulds": "尼尔·富尔兹",
    "Nigel Bond": "奈杰尔·邦德",
    "Yan Bingtao": "颜丙涛",
    "Liang Wenbo": "梁文博",
    "Martin Gould": "马丁·古尔德",
    "Anthony Hamilton": "安东尼·汉密尔顿",
    "Dominic Dale": "多米尼克·戴尔",
    "Joe Perry": "乔·佩里",
    "Joe Swail": "乔·斯威尔",
    "Michael White": "迈克尔·怀特",
    "Fergal O'Brien": "费加尔·奥布莱恩",
    "Andy Hicks": "安迪·希克斯",
    "Dave Harold": "戴夫·哈罗德",
    "Tony Drago": "托尼·德拉戈",
    "Steve James": "史蒂夫·詹姆斯",
    "Mike Hallett": "迈克·哈雷特",
    "Dean Reynolds": "迪恩·雷诺兹",
    "Silvino Francisco": "西尔维诺·弗朗西斯科",
    "John Virgo": "约翰·维尔戈",
    "Perrie Mans": "佩里·曼斯",
    "Eddie Charlton": "埃迪·查尔顿",
    "Kirk Stevens": "柯克·史蒂文斯",
    "Bill Werbeniuk": "比尔·韦伯尼克",
    "Joe Johnson": "乔·约翰逊",
    "David Roe": "大卫·罗",
    "Chris Small": "克里斯·斯莫尔",
    "Darren Morgan": "达伦·摩根",
    "Tony Meo": "托尼·梅奥",
    "David Taylor": "大卫·泰勒",
    "Bob Chaperon": "鲍勃·查佩隆",
    "Tony Jones": "托尼·琼斯",
    "Peter Francisco": "彼得·弗朗西斯科",
    "Brian Morgan": "布莱恩·摩根",
    "Nigel Gilbert": "奈杰尔·吉尔伯特",
    "Rory McLeod": "罗里·麦克劳德",
    "Luca Brecel": "卢卡·布雷塞尔",
}

COUNTRY_MAP = {
    "ENG": "英格兰",
    "SCO": "苏格兰",
    "SCT": "苏格兰",
    "WAL": "威尔士",
    "NIR": "北爱尔兰",
    "AUS": "澳大利亚",
    "CHN": "中国",
    "IRL": "爱尔兰",
    "CAN": "加拿大",
    "THA": "泰国",
    "BEL": "比利时",
    "HKG": "中国香港",
    "RSA": "南非",
    "MLT": "马耳他",
    "NOR": "挪威",
    "IRN": "伊朗",
}


def clean_cell(raw: str) -> str:
    txt = re.sub(r"\[[^\]]+\]", "", re.sub(r"<[^>]+>", "", unescape(raw)))
    return txt.replace("\xa0", " ").strip()


def main() -> None:
    html = json.loads(WIKI_FILE.read_text(encoding="utf-8"))["parse"]["text"]["*"]
    tables = re.findall(r"<table[^>]*class=\"[^\"]*wikitable[^\"]*\"[^>]*>(.*?)</table>", html, re.S)

    zh_names = json.loads(ZH_NAMES_FILE.read_text(encoding="utf-8"))
    player_zh = {**RETIRED_ZH, **zh_names.get("players", {})}

    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    active_map = {p["name"]: p for p in data["players"]}

    champions = []
    seen = set()

    for tb in tables:
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", tb, re.S)
        if not rows:
            continue
        header_cols = [clean_cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", rows[0], re.S)]
        if len(header_cols) < 4:
            continue
        m = re.match(r"^(.+?)\s*\(([A-Z]{2,3})\)$", header_cols[0])
        if not m:
            continue
        name = m.group(1).strip()
        country = m.group(2).strip()
        try:
            titles = int(header_cols[1])
        except ValueError:
            continue
        first_yr = header_cols[2]
        latest_yr = header_cols[3]

        world_titles = 0
        uk_titles = 0
        for r in rows[1:]:
            cols = [clean_cell(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", r, re.S)]
            if len(cols) >= 2:
                if "World Championship" in cols[0]:
                    try:
                        world_titles = int(cols[1])
                    except ValueError:
                        pass
                elif "UK Championship" in cols[0]:
                    try:
                        uk_titles = int(cols[1])
                    except ValueError:
                        pass

        act_p = active_map.get(name)
        if act_p:
            titles = max(titles, act_p.get("career", {}).get("rankingTitles", 0))
            world_titles = max(world_titles, act_p.get("career", {}).get("worldChampionships", 0))
            uk_titles = max(uk_titles, act_p.get("career", {}).get("ukChampionships", 0))

        seen.add(name)
        champions.append({
            "name": name,
            "nameZh": player_zh.get(name, name),
            "country": country,
            "countryZh": COUNTRY_MAP.get(country, country),
            "titles": titles,
            "worldTitles": world_titles,
            "ukTitles": uk_titles,
            "firstYear": first_yr,
            "latestYear": latest_yr,
            "active": bool(act_p),
            "avatar": act_p.get("avatar") if act_p else None,
        })

    # Add any active players with rankingTitles > 0 not yet in Wikipedia's table
    for p in data["players"]:
        rt = (p.get("career") or {}).get("rankingTitles", 0)
        if rt > 0 and p["name"] not in seen:
            seen.add(p["name"])
            champions.append({
                "name": p["name"],
                "nameZh": p.get("nameZh", p["name"]),
                "country": p.get("country", ""),
                "countryZh": p.get("countryZh", ""),
                "titles": rt,
                "worldTitles": (p.get("career") or {}).get("worldChampionships", 0),
                "ukTitles": (p.get("career") or {}).get("ukChampionships", 0),
                "firstYear": "",
                "latestYear": "2026",
                "active": True,
                "avatar": p.get("avatar"),
            })

    champions.sort(key=lambda x: (-x["titles"], -x["worldTitles"], x["name"]))
    OUT_FILE.write_text(json.dumps(champions, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(champions)} all-time ranking champions ({sum(1 for c in champions if c['active'])} active, {sum(1 for c in champions if not c['active'])} retired/inactive).")
    for i, c in enumerate(champions[:15], 1):
        print(f"  #{i} {c['nameZh']} ({'现役' if c['active'] else '退役'}) - {c['titles']}冠 (世锦赛{c['worldTitles']}) {c['firstYear']}~{c['latestYear']}")


if __name__ == "__main__":
    main()
