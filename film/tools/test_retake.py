"""Deterministic tests for the retake editor, recorder and protected outputs."""

import unittest
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory

from retake import DEFAULT, Shelf, cues, interval, settings
from retake_video import assemble, clip_camera, media_range, splice_camera
from studio_camera import pose
from studio_tape import action_fields, timeline, visible_ms

KEYS = [
    {"frame": 10, "frames": 20, "from": [0, 0, 1], "to": [0.1, 0.2, 0.5]},
    {"frame": 54, "frames": 14, "from": [0.1, 0.2, 0.5], "to": [0, 0, 1]},
]
PLAN = {"fps": 25, "keys": KEYS, "omit": []}


class TimeTests(unittest.TestCase):
    def test_frame_bounds(self):
        self.assertEqual(interval(0, 1, 1), (0, 1))
        self.assertEqual(interval(5, 55, 55), (5, 55))
        for first, end in [(-1, 2), (2, 2), (5, 4), (0, 61), (False, 10), (3.2, 6)]:
            with self.assertRaises(ValueError):
                interval(first, end, 60)

    def test_omit_collapses_at_edit(self):
        camera = dict(PLAN, omit=[[3, 8], [10, 12]])
        for a, b in [(80, 80), (120, 120), (194, 120), (320, 120), (360, 160), (480, 200), (520, 240)]:
            self.assertEqual(visible_ms(a, camera), b)

    def test_mid_zoom_clipping_preserves_original_easing(self):
        keys = clip_camera(PLAN, 17, 51)
        for i in range(34):
            self.assertEqual(pose(keys, i), pose(KEYS, i + 17))

    def test_camera_jump_and_new_length(self):
        plan = dict(PLAN, omit=[[18, 22], [52, 57]])
        clipped = clip_camera(plan, 6, 60)
        for n in range(54):
            old = n + 6
            if old >= 18:
                old += 4
            if old >= 52:
                old += 5
            self.assertEqual(pose(clipped, n), pose(KEYS, old))
        for length in (2, 6, 13):
            edited = splice_camera(PLAN, 12, 18, length, 92 + length)
            for i in range(92 + length):
                frame = i if i < 12 else min(17, i) if i < 12 + length else i - length + 6
                self.assertEqual(pose(edited, i), pose(KEYS, frame))

    def test_disabling_camera_keeps_wide_insert_in_the_next_version(self):
        edited = splice_camera(PLAN, 18, 23, 5, 76, keep=False)
        for i in range(76):
            expected = [0, 0, 1] if 18 <= i < 23 else pose(KEYS, i)
            self.assertEqual(pose(edited, i), expected)

    def test_double_click_updates_second_button_pair(self):
        events = [
            {"stamp": 2000 + n, "kind": k, "device": "pc"}
            for n, k in enumerate(("down", "up", "down", "up", "double"))
        ]
        result = timeline(events[::-1], 2000, PLAN)
        self.assertEqual([e.get("count", 1) for e in result], [1, 1, 2, 2])
        self.assertEqual([e["t"] for e in result], [0, 1, 2, 3])

    def test_preview_distinguishes_remote_machine_and_multiple_lines(self):
        data = {
            "baseline": {"active": "home"},
            "events": [
                {"t": 1, "kind": "down", "device": "office"},
                {"t": 3, "kind": "text", "device": "office", "target": "wechat.input", "text": "收倒"},
                {"t": 4, "kind": "text", "device": "office", "target": "wechat.input", "text": "收到"},
                {"t": 9, "kind": "send", "device": "office", "target": "wechat.input"},
                {"t": 16, "kind": "text", "device": "office", "target": "wechat.input", "text": "明天"},
                {"t": 20, "kind": "select", "device": "office"},
            ],
        }
        expected = deepcopy(data)
        selection, first, second, last = cues(data)
        self.assertEqual(selection, {"device": "office", "host": "home", "first": 1, "kind": "select"})
        self.assertEqual(last["host"], "office")
        self.assertTrue(first["send"])
        self.assertEqual((first["keys"], first["last"], first["text"]), (2, 9, "收到"))
        self.assertEqual(second["text"], "明天")
        self.assertEqual(data, expected)


class ShelfTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.shelf = Shelf(self.root)

    def test_workspace_preferences_are_independent(self):
        self.shelf.configure({"typing": "free", "enter": False, "move": False})
        self.assertEqual(Shelf(self.root).options, dict(DEFAULT, typing="free", enter=False, move=False))
        self.assertEqual(Shelf(self.root / "other").options, DEFAULT)

    def test_bad_settings_do_not_replace_known_good_values(self):
        self.shelf.configure({"typing": "auto", "countdown": 5})
        for bad in [
            {"enter": 1},
            {"move": "false"},
            {"typing": "system"},
            {"device": "invalid"},
            {"duration": "infinite"},
            {"countdown": False},
            {"countdown": 99},
        ]:
            with self.assertRaises(ValueError):
                self.shelf.configure(bad)
        self.assertEqual(self.shelf.options, settings({"typing": "auto", "countdown": 5}))
        self.assertEqual(Shelf(self.root).options, self.shelf.options)

    def test_only_allow_known_folders_and_complete_takes(self):
        (self.root / "other.mp4").write_bytes(b"unrelated")
        for key in [
            "../",
            "..\\old",
            str(self.root / "other.mp4"),
            None,
            "manual-20261221-195555-123456/other",
        ]:
            with self.assertRaises(ValueError):
                self.shelf.path(key)
        path = self.shelf.new("manual")
        path.write_bytes(b"unindexed")
        self.assertEqual(self.shelf.list(), [])

    def test_deny_destructive_targets(self):
        original = self.root / "source.mp4"
        original.write_bytes(b"keep")
        with self.assertRaises(ValueError):
            assemble(
                original,
                self.root / "patch.mp4",
                original,
                first=0,
                end=2,
                total=2,
                length=2,
                size=[2, 2],
            )
        self.assertEqual(original.read_bytes(), b"keep")

    def test_byte_ranges(self):
        self.assertEqual(media_range("bytes=1-18", 32), (1, 19))
        self.assertEqual(media_range("bytes=-6", 32), (26, 32))
        self.assertEqual(media_range("bytes=16-", 32), (16, 32))
        self.assertEqual(media_range("bytes=1-80", 32), (1, 32))
        self.assertEqual(media_range(None, 32), (0, 32))

    def test_local_replay_allowlist(self):
        for key in (
            "saveRole",
            "saveDisk",
            "loadDisk",
            "loadSession",
            "importAsset",
            "checkpoint",
            "at",
            "key",
        ):
            self.assertIsNone(action_fields({key: "anything"}))
        self.assertEqual(
            action_fields({"file": "write", "args": [], "saveRole": True, "at": 7}),
            {"file": "write", "args": []},
        )


if __name__ == "__main__":
    unittest.main()
