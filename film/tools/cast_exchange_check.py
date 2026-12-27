"""Verify virtual account exchange and reversal on disposable Windows 11 and XP sessions."""

from pathlib import Path
from tempfile import TemporaryDirectory

from cast_library import CastLibrary
from cast_manager import DesktopSession
from cast_manager_check import OUT, Driver
from cast_relations_check import SIZE, chat, choose, thread, wait_for
from studio import sync_playwright
from studio_cast import save_json
from test_cast_relations import fixture


def check(browser, root):
    source = root / "seed.json"
    save_json(source, fixture())
    lib = CastLibrary(root / "library", source)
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
    errors = []

    def stage():
        return DesktopSession(
            browser,
            lib,
            lambda s, k, msg="": errors.append(msg) if k == "error" else None,
            viewport=SIZE,
        )

    def exchange(target, undo=False):
        d = Driver(browser, lib)
        choose(d, "home")
        d.click("account-wechat")
        if undo:
            d.send("exchangeBack")
        else:
            d.click("exchange")
            d.fill(target=target)
        d.shot("exchange-" + target + ("-back" if undo else ""))
        assert (
            d.m.exchange.preview["counts"]["home" if not undo else target][
                "attachments"
            ]
            == 1
        )
        d.send("confirm")
        d.m.close()
        assert lib.cast["computers"]["home"]["wechat"]["id"] == (
            "id_home" if undo else "id_" + target
        )

    lib.choose(["home", "old"])
    live = stage()
    a, c = (live.studio.frames[k] for k in ("home", "old"))
    a.evaluate("desktop.files.write('D:/memo.txt','home')")
    chat(a, "wechat", "open", id="id_old")
    offer = chat(a, "wechat", "sendFile", path="D:/memo.txt")
    wait_for(c, "wechat", "id_home", "[文件] memo.txt")
    chat(a, "wechat", "draft", text="未发送")
    chat(a, "qq", "draft", text="本机QQ")
    live.studio.network("home", {"online": False})
    chat(c, "wechat", "open", id="id_home")
    chat(c, "wechat", "send", text="换机前排队")
    live.page.wait_for_function("studio.transit.list().length===1")
    live.flush()
    point = live.save("换机前")
    live.close()
    lib.choose(["home", "office", "old"])
    exchange("office")
    print("PASS new PC initialization and preview", flush=True)
    lib = CastLibrary(root / "library", source)
    live = stage()
    a, b, c = (live.studio.frames[k] for k in ("home", "office", "old"))
    wait_for(b, "wechat", "id_old", "换机前排队")
    assert not a.evaluate("desktop.network.online")
    live.studio.network("home", {"online": True})
    assert not any(
        m["text"] == "换机前排队"
        for dialog in chat(a, "wechat", "state")["dialogs"]
        for m in dialog["messages"]
    )
    print(
        "PASS pending message follows account, connectivity stays on the PC", flush=True
    )
    assert chat(a, "qq", "state")["dialogs"][0]["draft"] == "本机QQ"
    assert thread(b, "wechat", "id_old")["draft"] == "未发送"
    assert chat(b, "wechat", "media", id=offer["id"])["status"] == "pending"
    assert not b.evaluate("desktop.files.exists('D:/memo.txt')")
    chat(b, "wechat", "accept", id=offer["id"], path="D:/copy.txt")
    assert (
        b.evaluate("new TextDecoder().decode(desktop.files.read('D:/copy.txt'))")
        == "home"
    )
    chat(c, "wechat", "open", id="id_home")
    chat(c, "wechat", "send", text="换机后")
    wait_for(b, "wechat", "id_old", "换机后")
    live.flush()
    live.close()
    exchange("office", True)
    live = stage()
    a = live.studio.frames["home"]
    assert chat(a, "wechat", "media", id=offer["id"])["path"].endswith("memo.txt")
    assert thread(a, "wechat", "id_old")["messages"][-1]["text"] == "换机后"
    assert (
        sum(
            m["text"] == "换机前排队" for m in thread(a, "wechat", "id_old")["messages"]
        )
        == 1
    )
    live.close()
    print("PASS original file resolution and new messages on reversal", flush=True)
    exchange("old")
    live = stage()
    assert chat(live.studio.frames["old"], "wechat", "state")["id"] == "id_home"
    assert chat(live.studio.frames["home"], "wechat", "state")["id"] == "id_old"
    live.close()
    cast, scene = lib.load(point["id"])
    assert cast["computers"]["home"]["wechat"]["id"] == "id_home"
    assert (
        scene["computers"]["home"]["snapshot"]["state"]["wechat"]["mailbox"]["id"]
        == "id_home"
    )
    assert not errors, errors
    print("PASS cross-role XP exchange and isolated scene", flush=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        try:
            check(browser, Path(tmp))
        finally:
            browser.close()
