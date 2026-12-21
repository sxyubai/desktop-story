import copy
import hashlib
import unittest
from pathlib import Path

from studio_cast import device_path, normalize_cast, studio_configs, validate_snapshot


def new_cast():
    return {
        "version": 2,
        "roles": {"alice": {"name": "Alice"}},
        "computers": {
            "home": {"role": "alice", "os": "w11", "name": "Home"},
            "work": {"role": "alice", "os": "w11", "name": "Work"},
        },
    }


def old_cast():
    return {
        "alice": {"user": "Alice", "os": "w11", "theme": "light"},
        "bob": {"user": "Bob", "os": "xp"},
    }


def home_config():
    return studio_configs(normalize_cast(new_cast()))["home"]


def valid_snapshot():
    return {
        "version": 1,
        "machine": "home",
        "os": "w11",
        "disk": {"machineId": "home"},
        "state": {"personalization": {"id": "alice", "user": "Alice", "device": "home"}},
    }


class CastIdentityContractTests(unittest.TestCase):
    def test_normalize_old_preserves_input_and_maps_ids(self):
        payload = old_cast()
        before = copy.deepcopy(payload)
        result = normalize_cast(payload)
        self.assertEqual(payload, before)
        self.assertEqual(result["version"], 2)
        self.assertEqual(set(result["roles"]), {"alice", "bob"})
        self.assertEqual(set(result["computers"]), {"alice", "bob"})
        self.assertEqual(result["roles"]["alice"]["name"], "Alice")
        self.assertEqual(result["computers"]["alice"]["role"], "alice")
        self.assertEqual(result["computers"]["alice"]["os"], "w11")
        self.assertEqual(result["computers"]["alice"]["user"], "Alice")
        self.assertEqual(
            (result["computers"]["bob"]["role"], result["computers"]["bob"]["os"]),
            ("bob", "xp"),
        )

    def test_normalize_new_multidevice_accepts_same_role_and_os(self):
        payload = new_cast()
        before = copy.deepcopy(payload)
        result = normalize_cast(payload)
        self.assertEqual(payload, before)
        self.assertEqual(set(result["computers"]), {"home", "work"})
        for computer in result["computers"].values():
            self.assertEqual((computer["role"], computer["os"]), ("alice", "w11"))
        self.assertEqual(result["roles"]["alice"]["name"], "Alice")

    def test_normalize_rejects_invalid_payloads(self):
        cases = {}
        p = new_cast()
        p["computers"]["home"]["os"] = "plan9"
        cases["unknown os"] = p
        p = new_cast()
        p["computers"]["home"]["role"] = "ghost"
        cases["missing role"] = p
        p = new_cast()
        p["computers"]["home"]["machineId"] = "dup"
        p["computers"]["work"]["machineId"] = "dup"
        cases["duplicate machineId"] = p
        p = new_cast()
        p["computers"]["home/2"] = p["computers"].pop("home")
        cases["computer id slash"] = p
        p = new_cast()
        p["roles"]["alice/x"] = p["roles"].pop("alice")
        p["computers"]["home"]["role"] = p["computers"]["work"]["role"] = "alice/x"
        cases["role id slash"] = p
        p = new_cast()
        p["version"] = 3
        cases["future version"] = p
        for label, payload in cases.items():
            with self.subTest(label=label), self.assertRaises(ValueError):
                normalize_cast(payload)

    def test_studio_configs_fields_and_device_defaults(self):
        configs = studio_configs(normalize_cast(new_cast()))
        self.assertEqual(set(configs), {"home", "work"})
        for device, cfg in configs.items():
            self.assertEqual((cfg["role"], cfg["user"], cfg["os"]), ("alice", "Alice", "w11"))
            self.assertEqual((cfg["device"], cfg["machineId"]), (device, device))

    def test_device_path_legacy_role_uses_hash_name(self):
        config = studio_configs(normalize_cast(old_cast()))["alice"]
        path = device_path(Path("saves"), config)
        expected = Path("saves") / f"{hashlib.sha256(b'alice').hexdigest()[:32]}.json"
        self.assertIsInstance(path, Path)
        self.assertEqual(path, expected)

    def test_device_path_unique_per_device_and_order_stable(self):
        configs = studio_configs(normalize_cast(new_cast()))
        paths = {d: device_path(Path("saves"), cfg) for d, cfg in configs.items()}
        self.assertNotEqual(paths["home"], paths["work"])
        reordered = new_cast()
        reordered["computers"] = dict(reversed(list(reordered["computers"].items())))
        again = studio_configs(normalize_cast(reordered))
        for device, cfg in reversed(list(configs.items())):
            self.assertEqual(device_path(Path("saves"), cfg), paths[device])
            self.assertEqual(device_path(Path("saves"), again[device]), paths[device])

    def test_validate_snapshot_accepts_valid_snapshot(self):
        validate_snapshot(home_config(), valid_snapshot())

    def test_validate_snapshot_rejects_wrong_machine_or_disk(self):
        cases = {
            "machine": lambda s: s.update(machine="work"),
            "disk machineId": lambda s: s["disk"].update(machineId="work"),
            "device": lambda s: s["state"]["personalization"].update(device="work"),
        }
        config = home_config()
        for label, mutate in cases.items():
            snapshot = valid_snapshot()
            mutate(snapshot)
            with self.subTest(label=label), self.assertRaises(ValueError):
                validate_snapshot(config, snapshot)

    def test_validate_snapshot_rejects_wrong_os_user_or_role(self):
        cases = {
            "os": lambda s: s.update(os="xp"),
            "user": lambda s: s["state"]["personalization"].update(user="Bob"),
            "role": lambda s: s["state"]["personalization"].update(id="bob"),
        }
        config = home_config()
        for label, mutate in cases.items():
            snapshot = valid_snapshot()
            mutate(snapshot)
            with self.subTest(label=label), self.assertRaises(ValueError):
                validate_snapshot(config, snapshot)

    def test_validate_snapshot_accepts_legacy_snapshot_without_device(self):
        config = studio_configs(normalize_cast(old_cast()))["alice"]
        snapshot = {
            "version": 1,
            "machine": "alice",
            "os": "w11",
            "disk": {"machineId": "alice"},
            "state": {"personalization": {"id": "alice", "user": "Alice"}},
        }
        validate_snapshot(config, snapshot)


if __name__ == "__main__":
    unittest.main()
