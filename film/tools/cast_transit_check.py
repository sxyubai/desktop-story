"""Offline delivery, real attachment bytes and independent scenes on disposable PCs."""

from pathlib import Path
from tempfile import TemporaryDirectory

from cast_library import CastLibrary
from cast_manager import DesktopSession
from cast_relations_check import SIZE, chat, thread, wait_for
from studio import sync_playwright
from studio_cast import read_json, save_json
from test_cast_relations import fixture


def setup(root):
    seed = root / "seed.json"
    save_json(seed, fixture())
    lib = CastLibrary(root / "library", seed)
    # Identical account IDs in different apps must never share a mailbox.
    for channel in ("qq", "wechat"):
        peers = []
        for key in ("home", "office", "old"):
            lib.change(
                "editAccount",
                {
                    "channel": channel,
                    "device": key,
                    "accountId": "id_" + key,
                    "name": key,
                    "contacts": peers,
                },
            )
            peers.append(key)
    lib.change(
        "editGroup",
        {
            "channel": "wechat",
            "device": "home",
            "name": "讨论组",
            "members": ["home", "office", "old"],
        },
    )
    return lib


def check(browser, root):
    lib = setup(root)
    group = lib.cast["computers"]["home"]["wechat"]["groups"][0]["id"]
    errors = []

    def stage(keys=None, point=None):
        if keys:
            lib.choose(keys)
        reopened = CastLibrary(lib.root, root / "seed.json")
        return DesktopSession(
            browser,
            reopened,
            lambda s, k, msg="": errors.append(msg) if k == "error" else None,
            point=point,
            viewport=SIZE,
        )

    def finish(live):
        live.flush()
        live.close()
        assert not errors, errors

    def texts(f, channel, peer):
        return [m["text"] for m in thread(f, channel, peer)["messages"]]

    live = stage(["home"])
    a = live.studio.frames["home"]
    a.evaluate("desktop.files.write('D:/note.txt','原件')")
    offers = {}
    for channel in ("qq", "wechat"):
        chat(a, channel, "open", id="id_old")
        chat(a, channel, "send", text=channel + " 第一条")
        offers[channel] = chat(a, channel, "sendFile", path="D:/note.txt")
        chat(a, channel, "send", text=channel + " 第三条")
    a.evaluate("desktop.files.delete('D:/note.txt')")
    chat(a, "wechat", "open", id=group)
    chat(a, "wechat", "send", text="到齐后回复")
    finish(live)
    store = lib.root / "transfers.json"
    assert len(read_json(store)["messages"]) == 8
    assert len(list(lib.devices.glob("*.json"))) == 1
    print("PASS unmounted contacts and group queued by account", flush=True)

    # Only the receiving XP computer is now present.
    live = stage(["old"])
    c = live.studio.frames["old"]
    for channel in ("qq", "wechat"):
        wait_for(c, channel, "id_home", channel + " 第三条")
        assert texts(c, channel, "id_home") == [
            channel + " 第一条",
            "[文件] note.txt",
            channel + " 第三条",
        ]
        path = "D:/" + channel + ".txt"
        chat(c, channel, "accept", id=offers[channel]["id"], path=path)
        assert (
            c.evaluate("p=>new TextDecoder().decode(desktop.files.read(p))", path)
            == "原件"
        )
    assert texts(c, "wechat", group) == ["到齐后回复"]
    live.studio.network("old", {"online": False})
    chat(c, "qq", "open", id="id_home")
    chat(c, "qq", "send", text="断网时发出")
    finish(live)
    assert len(read_json(store)["messages"]) == 2
    print(
        "PASS receiver-only startup, order, saved bytes, channel isolation", flush=True
    )

    live = stage(["home", "office"])
    a, b = live.studio.frames.values()
    wait_for(b, "wechat", group, "到齐后回复")
    assert "断网时发出" not in texts(a, "qq", "id_old")
    finish(live)
    assert len(read_json(store)["messages"]) == 1

    live = stage(["home", "old"])
    a, c = live.studio.frames.values()
    assert not c.evaluate("desktop.network.online")
    assert texts(c, "wechat", group) == ["到齐后回复"]
    assert len(texts(c, "qq", "id_home")) == 4
    live.studio.network("old", {"online": True})
    wait_for(a, "qq", "id_old", "断网时发出")
    assert texts(a, "qq", "id_old").count("断网时发出") == 1
    chat(c, "machine", "shutdown", duration=50)
    live.page.wait_for_function("studio.phases.get('old')==='off'")
    chat(a, "wechat", "open", id="id_old")
    chat(a, "wechat", "send", text="关机时收到")
    live.flush()
    base = live.save("收件人关机")
    assert len(live.library.load(base["id"])[1]["transfers"]) == 1
    original = store.read_bytes()
    live.close()
    print("PASS sender offline, network settings and group fan-out", flush=True)

    live = stage(point=base["id"])
    a, c = live.studio.frames.values()
    assert c.evaluate("desktop.machine.state().phase") == "off"
    assert "关机时收到" not in texts(c, "wechat", "id_home")
    chat(c, "machine", "boot", duration=65, autoLogin=True)
    wait_for(c, "wechat", "id_home", "关机时收到")
    assert texts(c, "wechat", "id_home").count("关机时收到") == 1
    finish(live)
    assert store.read_bytes() == original

    live = stage(["home", "old"])
    a, c = live.studio.frames.values()
    wait_for(c, "wechat", "id_home", "关机时收到")
    assert texts(c, "wechat", "id_home").count("关机时收到") == 1
    live.studio.network("home", {"latency": 1350})
    chat(a, "qq", "open", id="id_old")
    chat(a, "qq", "send", text="延迟传输")
    live.page.wait_for_timeout(250)
    finish(live)
    records = read_json(store)["messages"]
    assert len(records) == 1 and 0 < records[0]["remaining"] < 1250, records
    print(
        "PASS off checkpoint restored, isolated copy and remaining latency", flush=True
    )

    live = stage(["home", "old"])
    c = live.studio.frames["old"]
    wait_for(c, "qq", "id_home", "延迟传输")
    assert texts(c, "qq", "id_home").count("延迟传输") == 1
    finish(live)
    assert not read_json(store)["messages"]
    print("PASS delayed delivery after reopen, no duplicates", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw, TemporaryDirectory() as folder:
        browser = pw.chromium.launch(channel="msedge")
        check(browser, Path(folder))
        browser.close()
