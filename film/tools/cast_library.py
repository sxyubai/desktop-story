"""Editable cast library and immutable, whole-scene shooting saves."""

import base64
import re
from copy import deepcopy
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from asset_bridge import MAX_IMPORT
from studio_paths import XP_WALLPAPERS
import cast_relations
import cast_exchange
from studio_cast import (
    device_path,
    login,
    normalize_cast,
    read_json,
    save_json,
    studio_configs,
    title,
    validate_snapshot,
)


def uid(prefix):
    return prefix + "_" + uuid4().hex[:16]


def image_bytes(content):
    if not isinstance(content, str) or len(content) > (MAX_IMPORT + 2) // 3 * 4:
        raise ValueError("壁纸超过本机素材导入上限")
    raw = base64.b64decode(content, validate=True)
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return raw, "image/png"
    if raw.startswith(b"\xff\xd8\xff"):
        return raw, "image/jpeg"
    if raw.startswith(b"RIFF") and raw[8:12] == b"WEBP":
        return raw, "image/webp"
    raise ValueError("请选择有效的 PNG、JPEG 或 WebP 图片")


def _photo(device, fields):
    if device.get("wallpaper") == "photo":
        if fields.get("photo"):
            image_bytes(fields["photo"])
            device["photo"] = fields["photo"]
        if not device.get("photo"):
            raise ValueError("请先选择一张壁纸图片")
    else:
        device.pop("photo", None)


def _appearance(fields, current=None):
    base = current or {}
    theme = fields.get("theme", base.get("theme", "dark"))
    wallpaper = fields.get("wallpaper", base.get("wallpaper", "system"))
    edition = fields.get("qqVersion", base.get("qqVersion", "auto"))
    if edition not in ("auto", "2006", "2008"):
        raise ValueError("请选择自动、经典版或 QQ 2008")
    if theme not in ("dark", "light"):
        raise ValueError("请选择深色或浅色主题")
    if (
        wallpaper not in ("dark", "light", "system", "bliss", "photo")
        and wallpaper not in XP_WALLPAPERS
        and not re.fullmatch("#[0-9a-fA-F]{6}", wallpaper)
        and wallpaper != base.get("wallpaper")
    ):
        raise ValueError("请在桌面中选择这张图片，或使用内置壁纸")
    return {
        "theme": theme,
        "wallpaper": wallpaper,
        "qqVersion": edition,
        "quiet": bool(fields.get("quiet", base.get("quiet"))),
    }


def _new_device(key, actor, owner, fields):
    system = fields.get("os", "w11")
    device = dict(
        role=owner,
        os=system,
        name=title(fields.get("name"), "电脑名称"),
        user=login(fields.get("user") or actor["name"]),
        linkPeers=True,
        **_appearance(fields),
    )
    _photo(device, fields)
    for channel, label in (("qq", "文件助手"), ("wechat", "文件传输助手")):
        account = fields.get(channel + "Id") or (("wx_" if channel == "wechat" else "qq_") + key[-8:])
        if account == "helper":
            raise ValueError("请换用其他账号编号")
        device[channel] = {
            "id": account,
            "name": actor["name"],
            "avatar": actor["avatar"],
            "contacts": [{"id": "helper", "name": label, "avatar": "helper"}],
        }
    return device


def validate_scene(cast, data):
    configs = studio_configs(cast)
    if (
        not isinstance(data, dict)
        or data.get("version") != 1
        or data.get("active") not in configs
        or data.get("root") not in configs
        or set(data.get("computers", {})) != set(configs)
    ):
        raise ValueError("场景和电脑列表不匹配")
    for key, profile in configs.items():
        info = data["computers"][key]
        validate_snapshot(profile, info.get("snapshot"))
        if info.get("layout", {}).get("os") != profile["os"]:
            raise ValueError("窗口布局与系统不匹配")
        for channel in ("qq", "wechat"):
            account = profile.get(channel)
            if account and info["snapshot"]["state"][channel]["mailbox"]["id"] != account["id"]:
                raise ValueError("聊天账号与拍摄存档不匹配")
    return configs


def read_scene(path):
    item = read_json(path)
    if item.get("version") != 1 or "cast" not in item or "scene" not in item:
        raise ValueError("请选择角色管理器创建的拍摄存档")
    cast = normalize_cast(item["cast"])
    validate_scene(cast, item["scene"])
    return cast, item["scene"]


class CastLibrary:
    def __init__(self, root, seed, legacy=None):
        self.root = Path(root).resolve()
        cast_exchange.recover(self.root)
        self.devices = self.root / "desktops"
        self._summaries = {}
        self.cast_file = self.root / "cast.json"
        self.points_file = self.root / "timeline.json"
        self.selection_file = self.root / "lineup.json"
        if self.cast_file.exists():
            self.cast = normalize_cast(read_json(self.cast_file))
        else:
            initial = normalize_cast(read_json(seed))
            for cfg in studio_configs(initial).values():
                if legacy is None:
                    continue
                old = device_path(legacy, cfg)
                new = device_path(self.devices, cfg)
                if old.is_file() and not new.exists():
                    snapshot = read_json(old)
                    validate_snapshot(cfg, snapshot)
                    save_json(new, snapshot)
            self._commit(initial)
        self.points = read_json(self.points_file) if self.points_file.exists() else []
        self.excluded = set(read_json(self.selection_file)) if self.selection_file.is_file() else set()

    def choose(self, keys):
        chosen = set(keys)
        if not chosen or not chosen.issubset(self.cast["computers"]):
            raise ValueError("本场需要至少一台有效电脑")
        excluded = set(self.cast["computers"]) - chosen
        save_json(self.selection_file, sorted(excluded))
        self.excluded = excluded

    def lineup(self):
        cast = deepcopy(self.cast)
        pcs = cast["computers"]
        # The contact directory exists even when only one machine is on set.
        # Keep only routing information for absent PCs, never their history or disk.
        full = studio_configs(self.cast)
        away = {}
        for key in self.excluded:
            pcs.pop(key, None)
            if key not in full:
                continue
            away[key] = {}
            for channel in ("qq", "wechat"):
                profile = full[key].get(channel)
                if profile:
                    away[key][channel] = {
                        "id": profile["id"], "name": profile["name"],
                        "contacts": [{"id": c["id"], "name": c["name"]} for c in profile["contacts"]],
                        "groups": [{"id": g["id"], "name": g["name"], "members": [
                            {"id": m["id"], "name": m["name"]} for m in g["members"]
                        ]} for g in profile.get("groups", [])],
                    }
        if away:
            cast["away"] = away
        for key, pc in pcs.items():
            for channel in ("qq", "wechat"):
                if channel in pc and away:
                    pc[channel]["contacts"] = full[key][channel]["contacts"]
            if pc.get("remoteTarget") not in pcs:
                pc.pop("remoteTarget", None)
        active = {pc["role"] for pc in pcs.values()}
        cast["roles"] = {k: role for k, role in cast["roles"].items() if k in active}
        return normalize_cast(cast)

    def _commit(self, cast):
        cast = normalize_cast(cast)
        studio_configs(cast)
        save_json(self.cast_file, cast)
        self.cast = cast
        self._summaries.clear()

    def _device(self, key, cfg=None):
        cfg = cfg or studio_configs(self.cast)[key]
        path = device_path(self.devices, cfg)
        saved = None
        fields = {
            "theme": cfg.get("theme", "dark"),
            "wallpaper": cfg.get("wallpaper", "system"),
            "qqVersion": cfg.get("qqVersion", "auto"),
            "hidden": cfg.get("hidden", []),
            "icons": cfg.get("icons", {}),
            "quiet": bool(cfg.get("quiet")),
        }
        if path.is_file():
            saved = read_json(path)
            validate_snapshot(cfg, saved)
            state = saved["state"]
            personal = state["personalization"]
            fields.update(
                theme=state.get("theme", fields["theme"]),
                quiet=state["notices"]["quiet"],
                wallpaper=personal["wallpaper"],
                qqVersion=personal.get("qqVersion", fields["qqVersion"]),
                hidden=personal["hidden"],
                icons=state["icons"],
            )
        return cfg, path, saved, fields

    def wallpaper(self, key):
        cfg, _, saved, fields = self._device(key)
        value = fields["wallpaper"]
        if value in XP_WALLPAPERS:
            return XP_WALLPAPERS[value][0].read_bytes(), "image/jpeg"
        if value == "photo":
            return image_bytes(cfg["photo"])
        if saved and value[1:2] == ":":
            path = "/" + value[0] + value[2:].replace("\\", "/")
            for item in saved["disk"]["entries"]:
                if not item.get("dir") and item["path"].casefold() == path.casefold():
                    return image_bytes(item.get("content"))
        raise ValueError("无可用壁纸")

    def summary(self):
        # Keep virtual files, dialogs, and the contents of old takes out of the authoring UI.
        result = {}
        for key, c in studio_configs(self.cast).items():
            path = device_path(self.devices, c)
            stamp = path.stat().st_mtime_ns if path.is_file() else 0
            cached = self._summaries.get(key)
            if cached and cached[0] == stamp:
                result[key] = cached[1]
                continue
            _, _, saved, ui = self._device(key, c)
            result[key] = {
                "id": key,
                "name": c["name"],
                "role": c["role"],
                "user": c["user"],
                "os": c["os"],
                "saved": saved is not None,
                "theme": ui["theme"],
                "wallpaper": ui["wallpaper"],
                "qqVersion": ui["qqVersion"],
                "quiet": ui["quiet"],
                "hidden": len(ui["hidden"]),
                "remoteTarget": c.get("remoteTarget", ""),
                "qqId": c.get("qq", {}).get("id"),
                "wechatId": c.get("wechat", {}).get("id"),
            }
            self._summaries[key] = (stamp, result[key])
        return {
            "roles": self.cast["roles"],
            "xpWalls": {k: label for k, (_, label) in XP_WALLPAPERS.items()},
            "computers": result,
            "accounts": cast_relations.directory(self.cast),
            "exchanges": self.cast.get("exchanges", {}),
            "points": self.points,
            "excluded": sorted(self.excluded),
        }

    def change(self, op, fields):
        cast = deepcopy(self.cast)
        roles, computers = cast["roles"], cast["computers"]
        owner, key = fields.get("role"), fields.get("device")
        if op in ("createRole", "duplicateRole", "editRole"):
            actor = {"name": title(fields.get("name"), "角色名"), "avatar": fields.get("avatar", 0)}
            if op == "editRole":
                old = roles[owner]
                roles[owner] = {**old, **actor}
                for pc in computers.values():
                    if pc["role"] != owner:
                        continue
                    for channel in ("qq", "wechat"):
                        account = pc.get(channel)
                        if account and account.get("name") == old["name"]:
                            account.update(actor)
            else:
                source = owner
                owner = uid("role")
                roles[owner] = actor
                if op == "createRole":
                    key = uid("pc")
                    computers[key] = _new_device(key, actor, owner, fields["computer"])
                else:
                    keys = [k for k, c in computers.items() if c["role"] == source]
                    if not keys:
                        raise ValueError("选中的角色没有电脑")
                    copies = {k: uid("pc") for k in keys}
                    for original, new in copies.items():
                        cfg, _, saved, ui = self._device(original)
                        if ui["wallpaper"] not in ("dark", "light", "bliss", "system", *XP_WALLPAPERS) and not ui[
                            "wallpaper"
                        ].startswith("#"):
                            ui["wallpaper"] = "system"
                        pc = _new_device(new, actor, owner, dict(name=cfg["name"], os=cfg["os"], **ui))
                        pc["hidden"] = ui["hidden"]
                        icons = deepcopy(ui["icons"])
                        icons["positions"] = [
                            v for v in icons.get("positions", []) if v[0].startswith("desktop.")
                        ]
                        pc["icons"] = icons
                        if cfg.get("remoteTarget"):
                            pc["remoteTarget"] = copies.get(cfg["remoteTarget"], cfg["remoteTarget"])
                        if saved and "notepadBounds" in saved["state"]:
                            pc["notepadBounds"] = saved["state"]["notepadBounds"]
                        computers[new] = pc
                    key = copies[keys[0]]
        elif op in ("editAccount", "editGroup"):
            owner, key = cast_relations.change(cast, op, fields)
        elif op == "addDevice":
            key = uid("pc")
            computers[key] = _new_device(key, roles[owner], owner, fields)
        elif op == "editDevice":
            pc = computers[key]
            owner = pc["role"]
            _, path, saved, current = self._device(key)
            pc["name"] = title(fields.get("name"), "电脑名称")
            pc.pop("label", None)
            if "remoteTarget" in fields:
                pc.pop("remoteTarget", None)
                if fields["remoteTarget"]:
                    pc["remoteTarget"] = fields["remoteTarget"]
            ui = _appearance(fields, current)
            pc.update(ui)
            _photo(pc, fields)
            self._check_names(cast, key)
            normalize_cast(cast)
            if saved:
                state = saved["state"]
                state["personalization"]["wallpaper"] = ui["wallpaper"]
                if pc["os"] == "xp":
                    state["personalization"]["qqVersion"] = ui["qqVersion"]
                state["notices"]["quiet"] = ui["quiet"]
                if pc["os"] == "w11":
                    state["theme"] = ui["theme"]
                save_json(path, saved)
        else:
            raise ValueError("未知的角色操作")
        if op == "addDevice":
            self._check_names(cast, key)
        self._commit(cast)
        return {"role": owner, "device": key}

    @staticmethod
    def _check_names(cast, key):
        pc = cast["computers"][key]
        if any(
            k != key and other["role"] == pc["role"] and other["name"] == pc["name"]
            for k, other in cast["computers"].items()
        ):
            raise ValueError("这个角色已经有同名电脑，请改用其他名称")

    def point(self, key):
        for point in self.points:
            if point["id"] == key:
                return point
        raise ValueError("找不到拍摄存档")

    def path(self, key):
        self.point(key)
        if not re.fullmatch("take_[a-f0-9]{16}", key):
            raise ValueError("拍摄存档编号无效")
        return self.root / "takes" / (key + ".json")

    def load(self, key):
        return read_scene(self.path(key))

    def save_point(self, cast, scene, label, parent=None, *, fork=False, reason="manual"):
        """Always append. Branches embed their original cast, independent of later edits."""
        configs = validate_scene(cast, scene)
        label = title(label, "存档名称")
        key = uid("take")
        previous = self.point(parent) if parent else None
        if fork and not previous:
            raise ValueError("请选择要分支的存档")
        base = previous["base"] if previous else key
        branch = key if fork or not previous else previous["branch"]
        group = label if fork else previous["group"] if previous else "主线"
        if fork and any(p["base"] == base and p["group"] == group for p in self.points):
            raise ValueError("这个起点已有同名分支，请换一个名称")
        point = {
            "id": key,
            "parent": parent,
            "base": base,
            "branch": branch,
            "group": group,
            "label": label,
            "kind": "base" if not previous else "fork" if fork else "progress",
            "reason": reason,
            "time": datetime.now().astimezone().strftime("%Y-%m-%dT%H:%M:%S"),
            "active": scene["active"],
            "computer": configs[scene["active"]]["label"],
            "count": len(configs),
        }
        path = self.root / "takes" / (key + ".json")
        if path.exists():
            raise ValueError("存档编号冲突")
        save_json(path, {"version": 1, "info": point, "cast": cast, "scene": scene})
        save_json(self.points_file, [*self.points, point])
        self.points.append(point)
        return point
