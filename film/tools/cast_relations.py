"""Author virtual chat profiles and reciprocal relationships, without editing saved conversations."""

from copy import deepcopy
from uuid import uuid4

from studio_cast import ACCOUNT, studio_configs, title

CHANNELS = {"qq": "QQ", "wechat": "微信"}


def directory(cast):
    """Only expose routing metadata to the manager. Never return messages, drafts or media."""
    profiles = studio_configs(cast)
    result = {}
    for channel in CHANNELS:
        accounts = result[channel] = {}
        for key, pc in profiles.items():
            if not (profile := pc.get(channel)):
                continue
            accounts[key] = {
                "id": profile["id"],
                "name": profile["name"],
                "contacts": [c["id"] for c in profile.get("contacts", [])],
                "groups": [
                    {
                        "id": g["id"],
                        "name": g["name"],
                        "members": [m["id"] for m in g["members"]],
                        "managed": bool(g.get("castGroup")),
                    }
                    for g in profile.get("groups", [])
                ],
            }
    return result


def _display(cast, profile, peer, channel):
    account = peer[channel]
    name = account.get("name", cast["roles"][peer["role"]]["name"])
    if profile["role"] == peer["role"]:
        name += "（" + peer["name"] + "）"
    return {
        "id": account["id"],
        "name": name,
        "avatar": account.get("avatar", cast["roles"][peer["role"]]["avatar"]),
    }


def _link(cast, pc, peer, channel, enabled, previous_name=None):
    account = pc[channel]
    entry = _display(cast, pc, peer, channel)
    contacts = account.setdefault("contacts", [])
    prior = next((c for c in contacts if c["id"] == entry["id"]), None)
    if any(g["id"] == entry["id"] for g in account.get("groups", [])):
        raise ValueError("对方编号和已有群聊冲突")
    hidden = set(account.get("hiddenPeers", []))
    if enabled:
        hidden.discard(entry["id"])
        if prior is None:
            contacts.append({**entry, "castPeer": True})
        elif prior.get("castPeer") or prior.get("name") in (
            previous_name,
            entry["name"],
        ):
            prior.update(entry, castPeer=True)
        else:
            # Preset contact names can be intentional story-specific remarks.
            prior.update(alias=prior["name"], castPeer=True)
    else:
        hidden.add(entry["id"])
    account["hiddenPeers"] = sorted(hidden)


def _members(fields, field, accounts):
    values = fields.get(field)
    if not isinstance(values, list) or not all(
        isinstance(k, str) and k in accounts for k in values
    ):
        raise ValueError("请选择已配置该应用账号的电脑")
    if len(set(values)) != len(values):
        raise ValueError("不能重复选择同一账号")
    return set(values)


def _edit_account(cast, key, channel, fields):
    pcs = cast["computers"]
    pc = pcs[key]
    current = pc.get(channel)
    previous_name = current and current.get("name")
    nickname = title(fields.get("name"), "账号昵称")
    peers = {k: p for k, p in pcs.items() if k != key and p.get(channel)}
    chosen = _members(fields, "contacts", peers)
    if current:
        if fields.get("accountId", current["id"]) != current["id"]:
            raise ValueError("修改昵称或联系人不能更改账号编号")
        current["name"] = nickname
    else:
        account_id = fields.get("accountId")
        if (
            not isinstance(account_id, str)
            or not ACCOUNT.fullmatch(account_id)
            or account_id in ("helper", "self", "local", "__proto__")
        ):
            raise ValueError(
                "请填写 1 至 64 位字母、数字、下划线或短横线组成的账号编号"
            )
        for other in peers.values():
            profile = other[channel]
            if profile["id"] == account_id:
                raise ValueError("该账号已在另一台电脑上使用")
            if any(
                item["id"] == account_id
                for group in ("contacts", "groups")
                for item in profile.get(group, [])
            ):
                raise ValueError("账号编号与已有联系人或群聊冲突")
        pc[channel] = {
            "id": account_id,
            "name": nickname,
            "fromDemo": True,
            "avatar": cast["roles"][pc["role"]]["avatar"],
            "contacts": [
                {
                    "id": "helper",
                    "name": "文件助手" if channel == "qq" else "文件传输助手",
                    "avatar": "helper",
                }
            ],
        }
    for k, other in peers.items():
        _link(cast, pc, other, channel, k in chosen)
        _link(cast, other, pc, channel, k in chosen, previous_name)
    for other in pcs.values():
        for group in (other.get(channel) or {}).get("groups", []):
            if group.get("castGroup"):
                for member in group["members"]:
                    if member["id"] == pc[channel]["id"]:
                        member["name"] = nickname


def _edit_group(cast, key, channel, fields):
    pcs = {k: p for k, p in cast["computers"].items() if p.get(channel)}
    if key not in pcs:
        raise ValueError("请先配置当前电脑的账号")
    members = _members(fields, "members", pcs)
    if key not in members or len(members) < 2:
        raise ValueError("群聊至少需要当前账号和另一位成员")
    name = title(fields.get("name"), "群聊名称")
    gid = fields.get("group")
    if gid:
        entry = next(
            (g for g in pcs[key][channel].get("groups", []) if g["id"] == gid), None
        )
        if not entry or not entry.get("castGroup") or entry.get("castHidden"):
            raise ValueError("只能修改当前账号参与的角色库群聊")
    else:
        gid = "group_" + uuid4().hex[:16]
    roster = []
    for device, pc in pcs.items():
        if device in members:
            profile = pc[channel]
            actor = cast["roles"][pc["role"]]
            roster.append(
                {
                    "id": profile["id"],
                    "name": profile.get("name", actor["name"]),
                    "avatar": profile.get("avatar", actor["avatar"]),
                }
            )
    for device, pc in pcs.items():
        profile = pc[channel]
        groups = profile.setdefault("groups", [])
        prior = next((g for g in groups if g["id"] == gid), None)
        if prior and not prior.get("castGroup"):
            raise ValueError("群号与旧群聊冲突")
        if device not in members:
            if prior:
                prior["castHidden"] = True
            continue
        if prior is None:
            prior = {"id": gid, "castGroup": True}
            groups.append(prior)
        prior.pop("castHidden", None)
        prior.update(name=name, members=deepcopy(roster))
    return gid


def change(cast, op, fields):
    key, channel = fields.get("device"), fields.get("channel")
    if channel not in CHANNELS or key not in cast["computers"]:
        raise ValueError("请选择有效的电脑和聊天应用")
    if op == "editAccount":
        _edit_account(cast, key, channel, fields)
    elif op == "editGroup":
        _edit_group(cast, key, channel, fields)
    else:
        raise ValueError("未知的账号操作")
    return cast["computers"][key]["role"], key
