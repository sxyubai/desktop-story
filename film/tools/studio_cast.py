"""Cast schema, device identities and compatible storage paths for Studio."""

import hashlib
import json
import re
import tempfile
from copy import deepcopy
from pathlib import Path

SYSTEM_NAMES = {"w11": "Win11", "xp": "XP"}
FORBIDDEN = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
ACCOUNT = re.compile(r"[A-Za-z0-9_-]{1,64}")


def save_json(path, value):
    """Replace only after a complete sibling file has been flushed and closed."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=path.parent, prefix=path.name + ".", suffix=".tmp", delete=False, mode="w", encoding="utf8"
    ) as f:
        tmp = Path(f.name)
        try:
            json.dump(value, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        except Exception:
            f.close()
            tmp.unlink(missing_ok=True)
            raise
    try:
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def title(value, label, limit=60):
    if (
        not isinstance(value, str)
        or not value.strip()
        or len(value) > limit
        or any(ord(c) < 32 for c in value)
    ):
        raise ValueError(f"{label}需要 1 到 {limit} 个可见字符")
    return value.strip()


def login(value):
    name = title(value, "电脑用户名", 80)
    if (
        FORBIDDEN.search(name)
        or name.endswith(".")
        or re.fullmatch(r"(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?", name, re.IGNORECASE)
    ):
        raise ValueError("电脑用户名含有 Windows 文件夹不支持的字符或名称")
    return name


def _key(value):
    if not isinstance(value, str) or not value.isidentifier() or len(value) > 50 or value == "__proto__":
        raise ValueError("角色和电脑编号须为不超过 50 个字符的标识符")
    return value


def normalize_cast(payload):
    """Convert the flat v1 profile map to v2. Never write to the user's cast file."""
    if not isinstance(payload, dict) or not payload:
        raise ValueError("角色表不能为空")
    data = deepcopy(payload)
    if "version" not in data or isinstance(data.get("version"), dict):
        roles, computers = {}, {}
        for key, original in data.items():
            _key(key)
            if not isinstance(original, dict) or (not original and key not in SYSTEM_NAMES):
                raise ValueError("旧角色表需要一组电脑配置")
            user = original.get("user", key)
            roles[key] = {"name": user}
            avatar = (original.get("wechat") or {}).get("avatar")
            if type(avatar) is int and 0 <= avatar < 9:
                roles[key]["avatar"] = avatar
            computers[key] = {**original, "role": key, "user": user, "os": original.get("os", key)}
        data = {"version": 2, "roles": roles, "computers": computers}
    if data.get("version") != 2:
        raise ValueError("无法识别的角色表版本")
    roles, computers = data.get("roles"), data.get("computers")
    if not isinstance(roles, dict) or not isinstance(computers, dict) or not roles or not computers:
        raise ValueError("请至少提供一个角色和一台电脑")
    for index, (key, actor) in enumerate(roles.items()):
        _key(key)
        if not isinstance(actor, dict) or "name" not in actor:
            raise ValueError("无效角色资料")
        actor["name"] = title(actor.get("name"), "角色名")
        avatar = actor.setdefault("avatar", index % 9)
        if type(avatar) is not int or not 0 <= avatar < 9:
            raise ValueError("头像编号无效")
    machines = set()
    accounts = {"wechat": set(), "qq": set()}
    for key, device in computers.items():
        _key(key)
        if not isinstance(device, dict) or _key(device.get("role")) not in roles:
            raise ValueError("电脑没有对应的角色")
        role = roles[device["role"]]
        system = device.get("os")
        if (
            not isinstance(system, str)
            or system not in SYSTEM_NAMES
            or (key in SYSTEM_NAMES and key != system)
        ):
            raise ValueError("电脑系统只能选择 Win11 或 XP")
        device["name"] = title(
            device.get("name", "主电脑" if key == device["role"] else key), "电脑名称"
        )
        device["user"] = login(device.get("user", role["name"]))
        mid = device["machineId"] = title(device.get("machineId", key), "机器编号", 120)
        if mid in machines:
            raise ValueError("机器编号重复")
        machines.add(mid)
        if device.get("theme", "dark") not in ("light", "dark"):
            raise ValueError("Win11 主题应为 light 或 dark")
        target = device.get("remoteTarget")
        if target is not None and (
            not isinstance(target, str) or target == key or target not in computers
        ):
            raise ValueError("远程目标需要是另一台已配置的电脑")
        for channel, used in accounts.items():
            profile = device.get(channel)
            if profile is None:
                continue
            account = profile.get("id") if isinstance(profile, dict) else None
            if (
                not isinstance(account, str)
                or not ACCOUNT.fullmatch(account)
                or account == "__proto__"
                or account in used
            ):
                raise ValueError(f"{channel} 账号无效或已在其他电脑上使用")
            used.add(account)
    return data


def studio_configs(cast):
    """Keep the OS login (a disk path), role name, chat identity and device key separate."""
    cast = normalize_cast(cast)
    result = {}
    for key, pc in cast["computers"].items():
        actor = cast["roles"][pc["role"]]
        label = pc.get("label") or " · ".join((actor["name"], pc["name"], SYSTEM_NAMES[pc["os"]]))
        result[key] = dict(
            pc, device=key, label=label, roleName=actor["name"], roleAvatar=actor["avatar"]
        )
    for channel in ("qq", "wechat"):
        profiles = [pc for pc in result.values() if pc.get(channel)]
        for pc in profiles:
            pc[channel].setdefault("name", pc["roleName"])
        names = {pc[channel]["id"]: pc[channel]["name"] for pc in profiles}
        for pc in profiles:
            account = pc[channel]
            hidden = set(account.get("hiddenPeers", []))
            contacts = account["contacts"] = [c for c in account.get("contacts", []) if c["id"] not in hidden]
            if "groups" in account:
                groups = account["groups"]
                account["hiddenGroups"] = [g["id"] for g in groups if g.get("castHidden")]
                account["groups"] = [g for g in groups if not g.get("castHidden")]
                for group in account["groups"]:
                    if group.get("castGroup"):
                        for member in group["members"]:
                            if member["id"] in names:
                                member["name"] = names[member["id"]]
            for peer in profiles:
                if peer is pc or peer[channel]["id"] in hidden:
                    continue
                other = peer[channel]
                prior = next((c for c in contacts if c["id"] == other["id"]), None)
                if prior and not prior.get("castPeer"):
                    continue
                if not prior and not (account.get("linkPeers", pc.get("linkPeers")) or
                                      other.get("linkPeers", peer.get("linkPeers"))):
                    continue
                if any(g["id"] == other["id"] for g in account.get("groups", [])):
                    raise ValueError("账号编号和已有群聊冲突")
                name = other["name"]
                if peer["role"] == pc["role"]:
                    name += "（" + peer["name"] + "）"
                if prior:
                    prior.update(name=prior.get("alias") or name, avatar=other.get("avatar"))
                else:
                    contacts.append(
                        {"id": other["id"], "name": name, "avatar": other.get("avatar"), "castPeer": True}
                    )
            if not contacts and not account.get("groups") and (hidden or account.get("hiddenGroups")):
                contacts.append({"id":"helper", "name":"文件助手" if channel=="qq" else "文件传输助手",
                                 "avatar":"helper", "castPeer":True})
            if account.get("selected") in hidden.union(account.get("hiddenGroups", [])):
                del account["selected"]
    return result


def device_path(directory, profile):
    role = profile.get("role")
    if not role:
        raise ValueError("临时电脑没有角色存档")
    device = profile.get("device") or role
    # Old casts always keyed the sole PC by the role id. Keep that exact filename.
    key = role if role == device else role + "\0" + device
    return Path(directory) / (hashlib.sha256(key.encode("utf8")).hexdigest()[:32] + ".json")


def validate_snapshot(profile, snapshot):
    """Refuse accidental cross-device/role reads and writes before touching a live disk."""
    try:
        meta = snapshot["state"]["personalization"]
        device = profile.get("device", profile["role"])
        valid = (
            snapshot["version"] == 1
            and snapshot["os"] == profile["os"]
            and snapshot["machine"] == profile["machineId"] == snapshot["disk"]["machineId"]
            and meta["id"] == profile["role"]
            and meta["user"] == profile["user"]
            and meta.get("device", profile["role"]) == device
        )
    except (KeyError, TypeError, AttributeError):
        valid = False
    if not valid:
        raise ValueError("存档的系统、角色、电脑或用户目录不匹配")
