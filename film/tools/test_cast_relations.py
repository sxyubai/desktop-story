"""Account directory changes must be bidirectional, channel-specific and non-destructive."""

import unittest
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory

from cast_library import CastLibrary
from studio_cast import read_json, save_json, studio_configs


def fixture():
    return {
        "version": 2,
        "roles": {"a": {"name": "小岚"}, "b": {"name": "小舟"}},
        "computers": {
            "home": {"role": "a", "name": "家用机", "os": "w11"},
            "office": {
                "role": "a",
                "name": "工作机",
                "os": "w11",
                "theme": "light",
                "linkPeers": True,
            },
            "old": {"role": "b", "name": "旧电脑", "os": "xp"},
        },
    }


class AccountTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.seed = self.root / "seed.json"
        save_json(self.seed, fixture())
        self.lib = CastLibrary(self.root / "library", self.seed)
        for channel in ("qq", "wechat"):
            self.account("home", [], channel)
            self.account("office", ["home"], channel)
            self.account("old", ["home", "office"], channel)

    def account(self, key, peers, channel="wechat", **changes):
        request = {
            "channel": channel,
            "device": key,
            "accountId": "id_" + key,
            "name": "用户" + key,
            "contacts": peers,
        }
        self.lib.change("editAccount", {**request, **changes})

    def group(self, members, group=None, key="home", name="讨论组"):
        self.lib.change(
            "editGroup",
            {
                "channel": "wechat",
                "device": key,
                "name": name,
                "members": members,
                "group": group,
            },
        )

    def test_reciprocal_changes_override_automatic_contacts(self):
        self.account("home", ["old"], name="新昵称")
        accounts = self.lib.summary()["accounts"]
        self.assertNotIn("id_home", accounts["wechat"]["office"]["contacts"])
        self.assertNotIn("id_office", accounts["wechat"]["home"]["contacts"])
        self.assertIn("id_home", accounts["qq"]["office"]["contacts"])
        self.assertIn("id_home", accounts["wechat"]["old"]["contacts"])
        cfg = studio_configs(self.lib.cast)
        self.assertEqual(cfg["home"]["user"], "小岚")
        self.assertEqual(cfg["home"]["roleName"], "小岚")
        self.assertEqual(cfg["home"]["wechat"]["name"], "新昵称")
        self.assertEqual(cfg["home"]["qq"]["name"], "用户home")
        self.account("home", ["office"])
        names = {
            item["id"]: item["name"]
            for item in studio_configs(self.lib.cast)["office"]["wechat"]["contacts"]
        }
        self.assertEqual(names["id_home"], "用户home（家用机）")
        self.assertEqual(accounts["qq"]["home"]["id"], accounts["wechat"]["home"]["id"])

    def test_invalid_changes_cannot_partially_write(self):
        before = deepcopy(self.lib.cast)
        for op in (
            lambda: self.account("home", ["home"]),
            lambda: self.account("home", ["office", "office"]),
            lambda: self.account("home", ["unknown"]),
            lambda: self.account("home", [], accountId="id_old"),
            lambda: self.group(["home"]),
            lambda: self.group(["office", "old"]),
            lambda: self.group(["home", "old"], "missing"),
            lambda: self.group(["home", "old"], name=" "),
        ):
            with self.assertRaises(ValueError):
                op()
            self.assertEqual(self.lib.cast, before)
            self.assertEqual(read_json(self.lib.cast_file), before)

    def test_duplicate_or_reserved_id(self):
        tmp = CastLibrary(self.root / "other", self.seed)
        tmp.change(
            "editAccount",
            {
                "channel": "qq",
                "device": "home",
                "accountId": "existing",
                "name": "甲",
                "contacts": [],
            },
        )
        for invalid in (
            "local",
            "self",
            "helper",
            "__proto__",
            "existing",
            "invalid!",
            "a" * 65,
            "",
        ):
            with self.assertRaises(ValueError):
                tmp.change(
                    "editAccount",
                    {
                        "channel": "qq",
                        "device": "office",
                        "accountId": invalid,
                        "name": "乙",
                        "contacts": [],
                    },
                )
        self.assertNotIn("qq", tmp.cast["computers"]["office"])

    def test_roster_and_group_changes_reopen(self):
        self.group(["home", "office", "old"])
        account = self.lib.summary()["accounts"]["wechat"]
        group = account["old"]["groups"][0]
        self.group(["home", "office"], group["id"], name="新组名")
        other = CastLibrary(self.root / "library", self.seed)
        accounts = other.summary()["accounts"]
        self.assertEqual(accounts["wechat"]["old"]["groups"], [])
        self.assertEqual(accounts["qq"]["home"]["groups"], [])
        saved = accounts["wechat"]["office"]["groups"][0]
        self.assertEqual(saved["name"], "新组名")
        self.assertEqual(saved["members"], ["id_home", "id_office"])
        with self.assertRaises(ValueError):
            self.group(["old", "home"], group["id"], key="old")
        self.group(["old", "home"], group["id"])
        self.lib.choose(["home", "office"])
        self.assertEqual(set(self.lib.lineup()["computers"]), {"home", "office"})
        self.assertEqual(
            self.lib.summary()["accounts"]["wechat"]["old"]["groups"][0]["id"],
            group["id"],
        )
        self.assertEqual(read_json(self.seed), fixture())

    def test_summary_does_not_expose_content(self):
        profile = self.lib.cast["computers"]["home"]["wechat"]
        profile["contacts"][0]["messages"] = [{"text": "private-synthetic"}]
        self.group(["home", "old"])
        self.assertNotIn("private-synthetic", str(self.lib.summary()))
        self.assertNotIn("messages", str(self.lib.summary()["accounts"]))


if __name__ == "__main__":
    unittest.main()
