import json
import re
import subprocess
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import zhconv

DATA_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/public/data/snooker_data.json")
CACHE_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/zh_details_cache.json")
ZH_NAMES_FILE = Path("/Users/waterfly/gemini工作区/snooker-analytics/scripts/zh_names.json")

NICKNAME_ZH = {
    "The Ace in the Pack": "王牌君",
    "The Pistol": "小钢炮",
    "The Rocket": "火箭",
    "The Jester from Leicester": "莱斯特小丑",
    "The Jester": "莱斯特小丑",
    "The Thunder from Down Under": "墨尔本机器",
    "The Magician": "魔术师",
    "The Warrior": "囧哥",
    "The Wizard of Wishaw": "巫师",
    "The Captain": "机长",
    "The Hawk": "老鹰",
    "The Welsh Potting Machine": "金左手",
    "The Whirlwind": "白旋风",
    "The Darling of Dublin": "达赫迪",
    "The Dragon": "中国龙",
    "The Cyclone": "台风",
    "The Phantom": "幽灵",
    "The Milkman": "牛奶工",
    "The Taxi Driver": "出租车司机",
    "The Beast": "野兽",
    "The Hitman": "杀手",
    "The Belgian Bullet": "比利时子弹",
    "The Angry Farmer": "愤怒的农夫",
    "The Sheriff of Pottingham": "诺丁汉警长",
    "The Ballrun": "球跑",
}

TOURNAMENT_PARTS = [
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
    ("China Open", "中国公开赛"),
    ("Wuhan Open", "武汉公开赛"),
    ("World Open", "世界公开赛"),
    ("Shoot Out", "单局限时赛"),
    ("European Masters", "欧洲大师赛"),
    ("Gibraltar Open", "直布罗陀公开赛"),
    ("Turkish Masters", "土耳其大师赛"),
    ("Xi'an Grand Prix", "西安大奖赛"),
    ("Paul Hunter Classic", "保罗·亨特经典赛"),
    ("Masters", "大师赛"),
    ("World Amateur title", "世界业余锦标赛冠军"),
    ("World Amateur", "世界业余锦标赛"),
]

PHRASE_MAP = [
    ("Wins his first ranking title at the", "夺得生涯首个排名赛冠军："),
    ("Wins first ranking title at the", "夺得生涯首个排名赛冠军："),
    ("Wins maiden ranking title at the", "夺得生涯首个排名赛冠军："),
    ("Claims maiden Triple Crown title at the", "夺得生涯首个三大赛冠军："),
    ("Wins his first-ever ranking title on UK soil at the", "在英国本土首夺排名赛冠军："),
    ("Wins the", "夺得"),
    ("Wins ", "夺得 "),
    ("Won the", "夺得"),
    ("Claims ", "夺得 "),
    ("Captures ", "斩获 "),
    ("Retains the", "卫冕"),
    ("Retains ", "卫冕 "),
    ("Reaches the final of the", "闯入决赛："),
    ("Reaches the final", "闯入决赛"),
    ("Gets to the final of a ranking event for the first time at the", "首次闯入排名赛决赛："),
    ("Reaches the semi-finals at the Crucible", "在克鲁斯堡闯入半决赛"),
    ("Reaches the semi-finals of the", "闯入半决赛："),
    ("Reaches the semi-finals", "闯入半决赛"),
    ("Reaches the quarter-finals of the", "闯入1/4决赛："),
    ("Reaches the quarter-finals", "闯入1/4决赛"),
    ("Runner-up to", "决赛负于"),
    ("Runner-up at the", "获得亚军："),
    ("Runner-up", "获得亚军"),
    ("in the final", "在决赛中"),
    ("at the Crucible", "在克鲁斯堡"),
    ("for the first time", "首次"),
    ("for the second time", "第二次"),
    ("for the third time", "第三次"),
    ("for the fourth time", "第四次"),
    ("ranking title", "排名赛冠军"),
    ("ranking event", "排名赛"),
    ("Triple Crown", "三大赛"),
    ("world number one", "世界第一"),
    ("knocking out", "淘汰"),
    ("defeating", "击败"),
    ("beating", "击败"),
    ("losing narrowly", "惜败"),
    ("losing to", "负于"),
    ("losing", "负于"),
    ("to take the", "赢得"),
    ("top prize", "头名奖金"),
    ("makes a 147", "打出147满分杆"),
    ("147 break", "147满分杆"),
    ("maximum", "147满分杆"),
    ("Turns professional", "转入职业"),
    ("Turned professional", "转入职业"),
]


def translate_rule_based(text: str, player_zh: dict) -> str:
    out = text
    for en, zh in TOURNAMENT_PARTS:
        out = out.replace(en, zh)
    for en, zh in PHRASE_MAP:
        out = out.replace(en, zh)
    # Replace player names (longest first)
    for en in sorted(player_zh.keys(), key=len, reverse=True):
        if en in out:
            out = out.replace(en, player_zh[en])
    return out


def translate_mymemory(text: str) -> tuple[str, str, bool]:
    if not text or not text.strip():
        return text, "", False
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    translated_parts = []
    quota_hit = False
    for sent in sentences:
        if not sent:
            continue
        url = (
            "https://api.mymemory.translated.net/get?langpair=en|zh-CN&de=snooker@example.com&q="
            + urllib.parse.quote(sent[:450])
        )
        res = subprocess.run(["curl", "-sS", "--max-time", "10", url], capture_output=True, text=True)
        if res.returncode != 0 or not res.stdout.strip():
            translated_parts.append(sent)
            continue
        try:
            d = json.loads(res.stdout)
            zh = d.get("responseData", {}).get("translatedText") or sent
            if d.get("quotaFinished") or "MYMEMORY WARNING" in zh:
                quota_hit = True
                translated_parts.append(sent)
                continue
            zh = zhconv.convert(zh, "zh-cn")
            zh = zh.replace("克鲁西布", "克鲁斯堡").replace("排位赛", "排名赛").replace("三冠王", "三大赛")
            translated_parts.append(zh)
        except Exception:
            translated_parts.append(sent)
    return text, " ".join(translated_parts), quota_hit


def main() -> None:
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    zh_names = json.loads(ZH_NAMES_FILE.read_text(encoding="utf-8"))
    player_zh = zh_names.get("players", {})
    cache = json.loads(CACHE_FILE.read_text(encoding="utf-8")) if CACHE_FILE.exists() else {}

    # 1. Nicknames & lastWin
    for p in data["players"]:
        nick = p.get("nickname")
        if nick:
            cache[nick] = NICKNAME_ZH.get(nick, translate_rule_based(nick, player_zh))
        lw = (p.get("career") or {}).get("lastWin")
        if lw:
            cache[lw] = translate_rule_based(lw, player_zh)

    # 2. Online MyMemory for Top 8 players' milestones (~80 items, fast)
    top_texts = []
    seen = set()
    for p in sorted(data["players"], key=lambda x: x.get("rank") or 999)[:8]:
        for m in p.get("milestones") or []:
            desc = m.get("desc")
            if desc and desc not in seen and (desc not in cache or cache[desc] == desc):
                seen.add(desc)
                top_texts.append(desc)

    print(f"Translating Top 8 milestones via MyMemory ({len(top_texts)} items)...", flush=True)
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(translate_mymemory, t) for t in top_texts]
        for fut in as_completed(futs):
            src, dst, qhit = fut.result()
            if not qhit and dst and dst != src:
                cache[src] = dst

    # 3. Rule-based snooker translator for all remaining milestones
    for p in data["players"]:
        for m in p.get("milestones") or []:
            desc = m.get("desc")
            if desc and (desc not in cache or cache[desc] == desc):
                cache[desc] = translate_rule_based(desc, player_zh)

    CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(cache)} translations to {CACHE_FILE.name}.")


if __name__ == "__main__":
    main()
