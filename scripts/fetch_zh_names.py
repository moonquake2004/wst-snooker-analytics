import json
import subprocess
import urllib.parse
from pathlib import Path

DATA_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/public/data/snooker_data.json")
OUT_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/zh_names.json")

# Manual overrides for exact mainland Chinese snooker media conventions
PLAYER_ZH_OVERRIDES = {
    "Onyee Ng": "吴安仪",
    "Ryan Day": "瑞恩·戴",
    "Michael Holt": "迈克尔·霍尔特",
    "Liam Davies": "利亚姆·戴维斯",
    "Liam Graham": "利亚姆·格雷厄姆",
    "Liam Pullen": "利亚姆·普伦",
    "Liam Highfield": "利亚姆·海菲尔德",
    "Chang Bingyu": "常冰玉",
    "Yao Pengcheng": "姚朋成",
    "Lan Yuhao": "蓝宇豪",
    "Zhao Hanyang": "赵翰洋",
    "Huang Jiahao": "黄佳浩",
    "Wang Yuchen": "王雨晨",
    "Gong Chenzhi": "巩晨智",
    "Bai Yulu": "白雨露",
    "Mink Nutcharut": "努查鲁特·旺哈鲁泰",
    "Sunny Akani": "阿卡尼·宋沙瓦",
    "Noppon Saengkham": "诺鹏·桑坎姆",
    "Thepchaiya Un-Nooh": "塔猜亚·乌努",
    "Chatchapong Nasa": "查查蓬·纳萨",
    "Panchaya Channoi": "潘查亚·钱诺伊",
    "Ishpreet Singh Chadha": "伊什普里特·辛格·查达",
    "Kreishh Gurbaxani": "克雷什·古尔巴克萨尼",
    "Mahmoud El Hareedy": "马哈茂德·哈里迪",
    "Hatem Yassen": "哈特姆·亚辛",
    "Mateusz Baranowski": "马特乌什·巴拉诺夫斯基",
    "Michal Szubarczyk": "米哈乌·舒巴尔奇克",
    "Antoni Kowalski": "安东尼·科瓦尔斯基",
    "Florian Nuessle": "弗洛里安·努斯勒",
    "Iulian Boiko": "尤利安·博伊科",
    "Bulcsu Revesz": "布尔丘·雷维斯",
    "Jonas Luz": "乔纳斯·卢斯",
    "Leone Crowley": "莱昂内·克劳利",
    "Connor Benzey": "康纳·本泽",
    "Mitchell Mann": "米切尔·曼恩",
    "Sam Craigie": "萨姆·克雷吉",
    "Stuart Carrington": "斯图尔特·卡林顿",
    "Dylan Emery": "迪伦·埃默里",
    "Ashley Hugill": "阿什利·休吉尔",
    "Zak Surety": "扎克·舒尔第",
    "Oliver Sykes": "奥利弗·赛克斯",
    "Oliver Brown": "奥利弗·布朗",
    "Fergal Quinn": "费格尔·奎因",
    "Robbie McGuigan": "罗比·麦奎根",
    "Chris Totten": "克里斯·托滕",
    "Ross Muir": "罗斯·缪尔",
    "Haydon Pinhey": "海顿·平海",
    "Farakh Ajaib": "法拉赫·阿贾伊布",
    "Reanne Evans": "瑞安·埃文斯",
    "Ken Doherty": "肯·达赫迪",
    "Jimmy White": "吉米·怀特",
    "Marco Fu": "傅家俊",
    "Cheung Ka Wai": "张家玮",
    "Ka Wai Cheung": "张家玮",
    "Xu Yichen": "许医尘",
    "Liu Wenwei": "刘文炜",
    "Gao Yang": "高阳",
    "Jiang Jun": "江俊",
    "He Guoqiang": "贺国强",
    "Liu Hongyu": "刘宏宇",
    "Long Zehuang": "龙泽煌",
    "Ma Hailong": "马海龙",
    "Xing Zihao": "邢子豪",
    "Tian Pengfei": "田鹏飞",
    "Fan Zhengyi": "范争一",
    "Xu Si": "徐思",
    "Pang Junxu": "庞俊旭",
    "Lei Peifan": "雷佩凡",
    "Yuan Sijun": "袁思俊",
    "Si Jiahui": "斯佳辉",
    "Ding Junhui": "丁俊晖",
    "Zhang Anda": "张安达",
    "Zhou Yuelong": "周跃龙",
    "Xiao Guodong": "肖国栋",
    "Wu Yize": "吴宜泽",
    "Zhao Xintong": "赵心童",
    "Lyu Haotian": "吕昊天",
}


def curl_json(url: str) -> dict:
    res = subprocess.run(
        ["curl", "-sS", "--max-time", "20", "-A", "SnookerAnalyticsBot/1.0 (https://github.com/snooker-analytics)", url],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0 or not res.stdout.strip():
        return {}
    try:
        return json.loads(res.stdout)
    except json.JSONDecodeError:
        return {}


def fetch_wiki_batch(titles: list[str]) -> dict[str, str]:
    out = {}
    for i in range(0, len(titles), 25):
        batch = titles[i : i + 25]
        url = (
            "https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1"
            "&prop=langlinks&lllang=zh&lllimit=500&titles="
            + urllib.parse.quote("|".join(batch))
        )
        resp = curl_json(url)
        redirects = {r["from"]: r["to"] for r in resp.get("query", {}).get("redirects", [])}
        pages = resp.get("query", {}).get("pages", {})
        title_to_zh = {}
        for page in pages.values():
            lls = page.get("langlinks", [])
            if lls:
                zh_title = lls[0]["*"].split(" (")[0].strip()
                title_to_zh[page["title"]] = zh_title
        for t in batch:
            resolved = redirects.get(t, t)
            if resolved in title_to_zh:
                out[t] = title_to_zh[resolved]
    return out


def to_simplified(zh_list: list[str]) -> dict[str, str]:
    trad_to_simp = {}
    for i in range(0, len(zh_list), 50):
        batch = zh_list[i : i + 50]
        url = (
            "https://zh.wikipedia.org/w/api.php?action=query&format=json&converttitles=1&uselang=zh-cn&titles="
            + urllib.parse.quote("|".join(batch))
        )
        resp = curl_json(url)
        for c in resp.get("query", {}).get("converted", []):
            trad_to_simp[c["from"]] = c["to"]
    return trad_to_simp


def translate_tournament(name: str) -> str:
    """Translate WST tournament names to standard Chinese snooker terminology."""
    s = name
    # Strip sponsor prefixes for cleaner core translation or keep year
    replacements = [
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
        ("World Grand Prix", "世界大奖赛"),
        ("World Open", "世界公开赛"),
        ("International Championship", "国际锦标赛"),
        ("Shanghai Masters", "上海大师赛"),
        ("China Open", "中国公开赛"),
        ("Wuhan Open", "武汉公开赛"),
        ("Shenzhen Open", "深圳公开赛"),
        ("TAOM Shoot Out", "单局限时赛"),
        ("Asia-Oceania Q School", "亚太 Q School 资格赛"),
        ("Q School", "Q School 资格赛"),
        ("Qualifiers", "资格赛"),
        ("Winners Group", "胜者组"),
        ("Stage One/WK1", "第一阶段第1周"),
        ("Stage One/WK2", "第一阶段第2周"),
        ("Stage One/WK3", "第一阶段第3周"),
        ("Stage Two/WK1", "第二阶段第1周"),
        ("Stage Two/WK2", "第二阶段第2周"),
        ("Stage Three & Final", "第三阶段及决赛"),
        ("Group ", "第"),
        ("Event ", "第"),
    ]
    for en, zh in replacements:
        s = s.replace(en, zh)
    # Clean up "(第1)" -> "(第1组)" for Championship League
    for n in range(1, 8):
        s = s.replace(f"(第{n})", f"(第{n}组)")
    return s


def main() -> None:
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    player_names = [p["name"] for p in data["players"]]

    # Also collect any match players not in ranked 128
    extra_names = set(player_names)
    for m in data["matches"]:
        if m.get("hp"):
            extra_names.add(m["hp"])
        if m.get("ap"):
            extra_names.add(m["ap"])

    all_names = sorted(extra_names)
    wiki_direct = fetch_wiki_batch(all_names)
    missing = [n for n in all_names if n not in wiki_direct and n not in PLAYER_ZH_OVERRIDES]
    wiki_disambig = fetch_wiki_batch([f"{n} (snooker player)" for n in missing])

    raw_zh = {}
    for n in all_names:
        if n in PLAYER_ZH_OVERRIDES:
            raw_zh[n] = PLAYER_ZH_OVERRIDES[n]
        elif n in wiki_direct:
            raw_zh[n] = wiki_direct[n]
        elif f"{n} (snooker player)" in wiki_disambig:
            raw_zh[n] = wiki_disambig[f"{n} (snooker player)"]

    simp_map = to_simplified(list(set(raw_zh.values())))
    player_zh = {}
    for n in all_names:
        if n in raw_zh:
            player_zh[n] = simp_map.get(raw_zh[n], raw_zh[n])

    tournament_zh = {t["name"]: translate_tournament(t["name"]) for t in data["tournaments"]}

    out = {"players": player_zh, "tournaments": tournament_zh}
    OUT_FILE.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    ranked_covered = sum(1 for n in player_names if n in player_zh)
    print(f"Ranked players covered: {ranked_covered}/{len(player_names)}")
    print(f"Total players covered: {len(player_zh)}/{len(all_names)}")
    print(f"Tournaments translated: {len(tournament_zh)}")
    still_missing = [n for n in player_names if n not in player_zh]
    if still_missing:
        print("Still missing ranked:", still_missing)


if __name__ == "__main__":
    main()
