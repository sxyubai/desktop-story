"""Persistence and isolation contracts using synthetic one-machine fixtures."""

import unittest
from base64 import b64encode
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory

from cast_library import CastLibrary, image_bytes, read_scene
from studio_cast import device_path, read_json, save_json, studio_configs


class LibraryTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.seed = self.root / "source.json"
        save_json(
            self.seed,
            {
                "ming": {
                    "os": "w11",
                    "user": "小明",
                    "theme": "light",
                    "quiet": True,
                    "icons": {"positions": [["desktop.wechat", [92, 6]]]},
                    "wechat": {"id": "ming", "name": "小明"},
                }
            },
        )
        self.lib = CastLibrary(self.root / "manager", self.seed)
        self.pc = studio_configs(self.lib.cast)["ming"]
        self.snap = {
            "version": 1,
            "os": "w11",
            "machine": "ming",
            "disk": {"machineId": "ming", "entries": []},
            "state": {
                "personalization": {"id": "ming", "user": "小明", "wallpaper": "dark", "hidden": []},
                "icons": {},
                "notices": {"quiet": False},
                "wechat": {"mailbox": {"id": "ming"}},
            },
        }
        self.scene = {
            "version": 1,
            "active": "ming",
            "root": "ming",
            "computers": {"ming": {"snapshot": self.snap, "layout": {"os": "w11"}}},
        }

    def test_legacy_system_defaults_still_work(self):
        data = studio_configs({"w11": {}, "xp": {}})
        self.assertEqual({name: pc["os"] for name, pc in data.items()}, {"w11": "w11", "xp": "xp"})

    def test_legacy_import_is_once_and_read_only(self):
        legacy = self.root / "old"
        old = device_path(legacy, self.pc)
        save_json(old, self.snap)
        pristine = old.read_bytes()
        lib = CastLibrary(self.root / "copy", self.seed, legacy)
        lib.change(
            "editDevice",
            {"device": "ming", "name": "书房", "theme": "dark", "quiet": True, "wallpaper": "bliss"},
        )
        self.assertEqual(pristine, old.read_bytes())
        current = CastLibrary(lib.root, self.seed, legacy)
        self.assertEqual(current.summary()["computers"]["ming"]["wallpaper"], "bliss")
        self.assertTrue(read_json(device_path(current.devices, self.pc))["state"]["notices"]["quiet"])
        self.assertEqual(read_json(self.seed)["ming"]["theme"], "light")

    def test_bad_legacy_device_never_replaces_existing_data(self):
        self.snap["machine"] = "other"
        path = device_path(self.lib.devices, self.pc)
        save_json(path, self.snap)
        before = path.read_bytes()
        with self.assertRaises(ValueError):
            self.lib.change("editDevice", {"device": "ming", "name": "其他"})
        self.assertEqual(before, path.read_bytes())

    def test_empty_and_invalid_lineups_leave_valid_selection(self):
        lib = self.lib
        desk = lib.change("addDevice", {"role": "ming", "os": "xp", "name": "旧电脑"})["device"]
        lib.change("editDevice", {"device": "ming", "name": "主机", "remoteTarget": desk})
        lib.choose(["ming"])
        for invalid in ([], ["missing"]):
            with self.assertRaises(ValueError):
                lib.choose(invalid)
        self.assertNotIn("remoteTarget", lib.lineup()["computers"]["ming"])
        self.assertEqual(lib.cast["computers"]["ming"]["remoteTarget"], desk)
        self.assertEqual(CastLibrary(lib.root, self.seed).excluded, {desk})

    def test_duplicate_pc_names_and_accounts_leave_disk_unchanged(self):
        lib = self.lib
        original = lib.cast_file.read_bytes()
        for values in [
            {"name": "主电脑"},
            {"name": "便携", "wechatId": "ming"},
            {"name": "便携", "os": "unavailable"},
        ]:
            with self.assertRaises(ValueError):
                lib.change("addDevice", dict(role="ming", **values))
            self.assertEqual(lib.cast_file.read_bytes(), original)

    def test_copy_regenerates_ids_and_keeps_private_files_out(self):
        lib = self.lib
        self.snap["disk"]["entries"].append({"path": "/D/private.txt", "content": "private"})
        self.snap["state"]["icons"] = {"positions": [["desktop.wechat", [92, 6]], ["file:52", [2, 2]]]}
        save_json(device_path(lib.devices, self.pc), self.snap)
        saved = lib.change("duplicateRole", {"role": "ming", "name": "小夏"})
        item = studio_configs(lib.cast)[saved["device"]]
        self.assertEqual(item["icons"]["positions"], [["desktop.wechat", [92, 6]]])
        self.assertNotEqual(item["wechat"]["id"], "ming")
        self.assertEqual(item["user"], "小夏")
        self.assertFalse(device_path(lib.devices, item).exists())
        self.assertNotIn("private", str(lib.summary()))

    def test_custom_photo_replacement_and_removal(self):
        photo = b"\x89PNG\r\n\x1a\n"
        payload = b64encode(photo).decode()
        self.lib.change(
            "editDevice", {"device": "ming", "name": "主机", "wallpaper": "photo", "photo": payload}
        )
        self.assertEqual(self.lib.wallpaper("ming"), (photo, "image/png"))
        self.assertNotIn(payload, str(self.lib.summary()))
        self.lib.change("editDevice", {"device": "ming", "name": "主机", "wallpaper": "dark"})
        self.assertNotIn("photo", self.lib.cast["computers"]["ming"])
        for bad in ("bad", None, "PHN2Zz4="):
            with self.assertRaises(ValueError):
                image_bytes(bad)

    def test_immutable_base_and_duplicate_branch(self):
        lib = self.lib
        p = lib.save_point(lib.cast, self.scene, "起点")
        pristine = lib.path(p["id"]).read_bytes()
        lib.change("editRole", {"role": "ming", "name": "新名字", "avatar": 2})
        cast, scene = lib.load(p["id"])
        self.assertEqual(cast["roles"]["ming"]["name"], "小明")
        child = lib.save_point(cast, scene, "第二版", p["id"], fork=True)
        with self.assertRaises(ValueError):
            lib.save_point(cast, scene, "第二版", p["id"], fork=True)
        self.assertEqual(child["base"], p["id"])
        self.assertEqual(len(CastLibrary(lib.root, self.seed).points), 2)
        self.assertEqual(pristine, lib.path(p["id"]).read_bytes())

    def test_mismatched_scene_or_missing_parent_is_rejected(self):
        lib = self.lib
        with self.assertRaises(ValueError):
            lib.save_point(lib.cast, self.scene, "分支", "unknown")
        for key in ("machine", "account", "os"):
            scene = deepcopy(self.scene)
            info = scene["computers"]["ming"]
            if key == "account":
                info["snapshot"]["state"]["wechat"]["mailbox"]["id"] = "someone"
            elif key == "os":
                info["layout"]["os"] = "xp"
            else:
                info["snapshot"]["machine"] = "xyz"
            with self.assertRaises(ValueError):
                lib.save_point(lib.cast, scene, "invalid")
        self.assertEqual(lib.points, [])
        with self.assertRaises(ValueError):
            read_scene(self.seed)

    def test_atomic_json_failure_keeps_previous_file(self):
        pristine = self.seed.read_bytes()
        with self.assertRaises(ValueError):
            save_json(self.seed, {"x": float("nan")})
        self.assertEqual(pristine, self.seed.read_bytes())
        self.assertFalse(list(self.root.glob("*.tmp")))


if __name__ == "__main__":
    unittest.main()
