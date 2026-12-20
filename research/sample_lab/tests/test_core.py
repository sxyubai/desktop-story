"""sample_lab M0 基础单测：python -m unittest research.sample_lab.tests.test_core -v"""
from __future__ import annotations

import unittest
from pathlib import Path

from ..indexer import sha1_file
from ..plugins import describe_plugins, get_plugins, run_stage
from ..util import OUT_DIR, cn_to_int, ms_to_tc, parse_episode, parse_tc


class TestTimeAndNames(unittest.TestCase):
    def test_cn_to_int(self):
        self.assertEqual(cn_to_int("一"), 1)
        self.assertEqual(cn_to_int("十"), 10)
        self.assertEqual(cn_to_int("十二"), 12)
        self.assertEqual(cn_to_int("二十一"), 21)
        self.assertEqual(cn_to_int("1"), 1)
        self.assertIsNone(cn_to_int("啊"))

    def test_parse_episode_from_real_names(self):
        self.assertEqual(parse_episode("video_《空白占位》（第1集） 看着是空的地方"), 1)
        self.assertEqual(parse_episode("video_《空白占位》（第 3 集） 没人看的"), 3)
        self.assertEqual(parse_episode("video_千禧网络怪谈第二期 更新来了"), 2)
        self.assertEqual(parse_episode("video_《别回消息》第五集 #别回消息"), 5)
        self.assertIsNone(parse_episode("video_最优解 如果2008年就有AI"))

    def test_timecode_roundtrip(self):
        self.assertEqual(parse_tc("01:20"), 80000)
        self.assertEqual(parse_tc("1:20.5"), 80500)
        self.assertEqual(parse_tc("00:00:01"), 1000)
        self.assertEqual(parse_tc("12.5"), 12500)
        self.assertEqual(ms_to_tc(80000), "01:20")
        self.assertEqual(ms_to_tc(80000, True), "01:20.000")
        self.assertEqual(ms_to_tc(3723456), "1:02:03")
        with self.assertRaises(ValueError):
            parse_tc("abc")

    def test_sha1_deterministic(self):
        p = Path(__file__).resolve()
        self.assertEqual(sha1_file(p), sha1_file(p))
        self.assertEqual(len(sha1_file(p)), 40)


class TestPlugins(unittest.TestCase):
    def test_reserved_plugins_registered(self):
        names = {p["name"] for p in describe_plugins()}
        for n in ("mouse_tracking", "ime_analysis", "camera_motion", "ocr"):
            self.assertIn(n, names)

    def test_reserved_stage_returns_no_events(self):
        evs, errs = run_stage("inspect", {})
        self.assertEqual(evs, [])
        self.assertEqual(errs, [])

    def test_unknown_stage(self):
        self.assertEqual(get_plugins("nope"), [])


class TestOutputs(unittest.TestCase):
    def test_pilot_outputs_if_present(self):
        if not (OUT_DIR / "index.html").exists():
            self.skipTest("尚未运行 pilot")
        import json
        idx = json.loads((OUT_DIR / "index.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(idx["count"], 17)
        self.assertEqual(idx["unique_count"], 17)
        evs = [json.loads(l) for l in (OUT_DIR / "events.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
        self.assertGreater(len(evs), 20)
        for e in evs[:5]:
            for key in ("video_id", "source_path", "start_ms", "end_ms", "tag", "observed", "inferred", "confidence", "frames", "review_status"):
                self.assertIn(key, e)
        # HTML 内嵌了数据、含服务入口
        html = (OUT_DIR / "index.html").read_text(encoding="utf-8")
        self.assertIn("sample_lab.selection", html)
        self.assertIn("/api/marks", html)


if __name__ == "__main__":
    unittest.main()
