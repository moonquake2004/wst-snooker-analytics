import json
import sys
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "scripts"))

import build_data  # noqa: E402


class TestBuildDataParsing(unittest.TestCase):
    def setUp(self):
        self.player_zh = {
            "Judd Trump": "贾德·特鲁姆普",
            "John Higgins": "约翰·希金斯",
            "Neil Robertson": "尼尔·罗伯逊",
            "Wu Yize": "吴宜泽",
            "Mark Selby": "马克·塞尔比",
        }

    def test_skips_having_previously_won_clause(self):
        highlights = [
            {
                "year": 2019,
                "description": (
                    "Wins the World Championship for the first time, beating John Higgins 18-9. "
                    "Completes the Triple Crown (having previously won the UK Championship and the Masters)."
                ),
            }
        ]
        finals = build_data.extract_finals_from_highlights(highlights, "Judd Trump", self.player_zh)
        tournaments = [f["tournament"] for f in finals]
        self.assertIn("World Championship", tournaments)
        self.assertNotIn("UK Championship", tournaments)

    def test_runner_up_prefers_losing_preposition(self):
        highlights = [
            {
                "year": 2024,
                "description": (
                    "Beats Judd Trump in the quarter-finals before reaching the English Open final, "
                    "losing 9-7 to Neil Robertson."
                ),
            }
        ]
        finals = build_data.extract_finals_from_highlights(highlights, "Wu Yize", self.player_zh)
        self.assertEqual(len(finals), 1)
        self.assertEqual(finals[0]["result"], "runner_up")
        self.assertEqual(finals[0]["opponent"], "Neil Robertson")
        self.assertEqual(finals[0]["score"], "9-7")


class TestBuiltDataIntegrity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        core_path = PROJECT_ROOT / "public/data/snooker_core.json"
        matches_path = PROJECT_ROOT / "public/data/snooker_matches.json"
        cls.core = json.loads(core_path.read_text(encoding="utf-8"))
        cls.matches = json.loads(matches_path.read_text(encoding="utf-8"))

    def test_split_files_counts_and_schema(self):
        self.assertEqual(len(self.core["players"]), 128)
        self.assertGreaterEqual(len(self.core["tournaments"]), 160)
        self.assertIsInstance(self.matches, list)
        self.assertGreater(len(self.matches), 9000)
        completed = sum(1 for m in self.matches if m.get("status") == "Completed")
        self.assertEqual(self.core["completedMatchesCount"], completed)

    def test_judd_trump_finals_deduplicated(self):
        trump = next(p for p in self.core["players"] if p["name"] == "Judd Trump")
        finals = trump.get("finalsList", [])
        uk_2019 = [f for f in finals if f.get("year") == 2019 and "UK Championship" in (f.get("tournament") or "")]
        uk_2025 = [f for f in finals if f.get("year") == 2025 and "UK Championship" in (f.get("tournament") or "")]
        self.assertEqual(uk_2019, [])
        self.assertEqual(len(uk_2025), 1)
        self.assertEqual(uk_2025[0]["source"], "official")
        self.assertEqual(uk_2025[0]["opponent"], "Mark Selby")

    def test_alltime_prize_active_flags(self):
        prize_map = {x["name"]: x for x in self.core["allTimePrize"]}
        self.assertTrue(prize_map["Jimmy White"]["active"])
        self.assertTrue(prize_map["Ken Doherty"]["active"])
        self.assertFalse(prize_map["Graeme Dott"]["active"])


if __name__ == "__main__":
    unittest.main()
