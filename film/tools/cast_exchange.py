"""Preview and exchange whole virtual mailboxes without moving either computer's disk."""

from copy import deepcopy
from uuid import uuid4

from cast_relations import CHANNELS
from studio_cast import (
    device_path,
    normalize_cast,
    read_json,
    save_json,
    studio_configs,
    validate_snapshot,
)


def recover(root):
    """An interrupted exchange is rolled back before the manager reads either desktop."""
    journal = root / "account-exchange.pending.json"
    if not journal.is_file():
        return
    original = read_json(journal)
    cast = normalize_cast(original["cast"])
    profiles = studio_configs(cast)
    backups = original["desktops"]
    if original.get("version") != 1 or len(backups) != 2:
        raise ValueError("账号换机备份不完整")
    for key, saved in backups.items():
        if saved is not None:
            validate_snapshot(profiles[key], saved)
    for key, saved in backups.items():
        path = device_path(root / "desktops", profiles[key])
        if saved is None:
            path.unlink(missing_ok=True)
        else:
            save_json(path, saved)
    save_json(root / "cast.json", cast)
    journal.unlink()


def _notices(saved, channel):
    return [n for n in saved["state"]["notices"]["records"] if n.get("app") == channel]


def _current(saved, profile, channel):
    if not saved:
        return False
    value = saved["state"][channel]["mailbox"]["id"]
    if value == profile["id"]:
        return True
    if profile.get("fromDemo") and value == {"qq": "local", "wechat": "self"}[channel]:
        return False
    raise ValueError("账号与当前电脑存档不一致，已取消换机")


def _stats(saved, profile, channel):
    if _current(saved, profile, channel):
        state = saved["state"][channel]
        chats = state["mailbox"]["dialogs"]
        return {
            "messages": sum(len(d["messages"]) for d in chats),
            "drafts": sum(bool(d["draft"]) for d in chats),
            "attachments": len(state.get("media") or []),
            "notices": len(_notices(saved, channel)),
            "queued": len(state["mailbox"]["queue"]),
        }
    chats = profile.get("contacts", []) + profile.get("groups", [])
    count = sum(
        1 for d in chats for m in d.get("messages", []) if (m.get("at") or 0) <= 0
    )
    return {"messages": count, "drafts": 0, "attachments": 0, "notices": 0, "queued": 0}


def _portable(session, machine):
    # Keep each disk's file identity, never a path that might select a namesake on the new PC.
    for entry in session.get("media") or []:
        ref = entry.pop("ref", None)
        if not ref:
            continue
        if ref.get("machine") != machine or entry["status"] not in ("sent", "saved"):
            raise ValueError("附件的本地文件不属于原电脑")
        links = entry["deviceRefs"] = entry.get("deviceRefs") or []
        links[:] = [link for link in links if link["machine"] != machine]
        links.append({**ref, "status": entry["status"]})
        entry["status"] = "pending"
    return session


def _version(paths):
    stamps = [p.stat() if p.is_file() else None for p in paths]
    return tuple((s.st_mtime_ns, s.st_size) if s else None for s in stamps)


class Exchange:
    """The one-use preview belongs to one manager and exactly two closed desktops."""

    def __init__(self, library, fields):
        channel = self.channel = fields.get("channel")
        keys = self.keys = (fields.get("device"), fields.get("target"))
        self.undo = bool(fields.get("undo"))
        if channel not in CHANNELS or keys[0] == keys[1]:
            raise ValueError("请选择两台不同的电脑")
        pcs = library.cast["computers"]
        if any(k not in pcs or not pcs[k].get(channel) for k in keys):
            raise ValueError("请先配置两台电脑的虚拟账号")
        if self.undo and set(library.cast.get("exchanges", {}).get(channel, [])) != set(
            keys
        ):
            raise ValueError("最近一次换机记录已变更，请重新选择")
        profiles = studio_configs(library.cast)
        self.paths = [library.cast_file] + [
            device_path(library.devices, profiles[k]) for k in keys
        ]
        self.revision = _version(self.paths)
        if normalize_cast(read_json(library.cast_file)) != library.cast:
            raise ValueError("角色库已被修改，请重新打开管理器")
        self.token = uuid4().hex
        self.preview = {
            "token": self.token,
            "channel": channel,
            "undo": self.undo,
            "device": keys[0],
            "target": keys[1],
            "counts": {
                k: _stats(
                    library._device(k, profiles[k])[2], profiles[k][channel], channel
                )
                for k in keys
            },
        }
        self._check()

    def _check(self):
        if self.revision != _version(self.paths):
            raise ValueError("预览后电脑或账号有变化，请重新预览")

    def commit(self, library, token, initialize):
        if not self.token or token != self.token:
            raise ValueError("请先预览换机影响")
        self.token = None
        self._check()
        channel, keys = self.channel, self.keys
        cast = deepcopy(library.cast)
        profiles = studio_configs(cast)
        pcs = cast["computers"]
        before = {k: library._device(k, profiles[k])[2] for k in keys}
        output = deepcopy(before)
        # A brand new desktop has no disk yet. Let the actual OS create its initial state.
        if any(before.values()):
            missing = [
                k
                for k in keys
                if not _current(before[k], profiles[k][channel], channel)
            ]
            if missing:
                fresh = initialize(
                    {k: profiles[k] for k in missing}, {k: before[k] for k in missing}
                )
                for k in missing:
                    validate_snapshot(profiles[k], fresh[k])
                    if not _current(fresh[k], profiles[k][channel], channel):
                        raise ValueError("新账号尚未完成初始化")
                    output[k] = fresh[k]
            a, b = (output[k] for k in keys)
            one, two = a["state"], b["state"]
            one[channel], two[channel] = (
                _portable(two[channel], b["machine"]),
                _portable(one[channel], a["machine"]),
            )
            notices = [_notices(s, channel) for s in (b, a)]
            for state, added in zip((one, two), notices):
                records = state["notices"]["records"]
                records[:] = added + [n for n in records if n.get("app") != channel]

        first, second = (pcs[k] for k in keys)
        for pc in (first, second):
            pc[channel].setdefault("linkPeers", bool(pc.get("linkPeers")))
        first[channel], second[channel] = second[channel], first[channel]
        exchanges = cast.setdefault("exchanges", {})
        if self.undo:
            exchanges.pop(channel)
        else:
            exchanges[channel] = list(keys)
        after = studio_configs(cast)
        for k, saved in output.items():
            if saved:
                validate_snapshot(after[k], saved)
                if not _current(saved, after[k][channel], channel):
                    raise ValueError("换机后的账号与存档不匹配")

        self._check()
        journal = library.root / "account-exchange.pending.json"
        if journal.exists():
            raise ValueError("尚有中断的换机操作，请重开管理器")
        save_json(journal, {"version": 1, "cast": library.cast, "desktops": before})
        try:
            self._check()
        except ValueError:
            journal.unlink()
            raise
        original = library.cast
        try:
            for key, path in zip(keys, self.paths[1:]):
                if output[key]:
                    save_json(path, output[key])
            library._commit(cast)
            journal.unlink()
        except Exception:
            recover(library.root)
            library.cast = original
            library._summaries.clear()
            raise
        return {"role": first["role"], "device": keys[0]}
