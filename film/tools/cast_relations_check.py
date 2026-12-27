"""Exercise the account UI, native mailboxes and saved role data with two fictional characters."""

from pathlib import Path
from tempfile import TemporaryDirectory

from cast_library import CastLibrary
from cast_manager import DesktopSession
from cast_manager_check import OUT, Driver
from studio import sync_playwright
from studio_cast import save_json
from test_cast_relations import fixture

SIZE = {"width": 1280, "height": 720}


def chat(frame, channel, verb, **params):
    return frame.evaluate(
        "([c,v,p])=>desktop.apps.send(c,v,p)", [channel, verb, params]
    )


def thread(frame, channel, key):
    dialogs = chat(frame, channel, "state")["dialogs"]
    return next((d for d in dialogs if d["id"] == key), None)


def wait_for(frame, channel, key, text):
    frame.wait_for_function(
        """([c,id,text])=>desktop.apps.send(c,'state').dialogs
    .find(d=>d.id===id)?.messages.some(m=>m.text===text)""",
        arg=[channel, key, text],
        timeout=6500,
    )


def choose(driver, key):
    driver.click("role-b" if key == "old" else "role-a")
    driver.click("device-" + key)


def edit(driver, key, channel, peers, create=True):
    choose(driver, key)
    driver.click("account-" + channel)
    if create:
        driver.p.locator('[name="accountId"]').fill("id_" + key)
    for option in driver.p.locator('[name="peer"]').all():
        option.set_checked(option.input_value() in peers)
    if key == "old" and channel == "wechat":
        driver.shot("relations")
    driver.fill(nickname={"home": "岚", "office": "岚的工作号", "old": "舟"}[key])
    assert not driver.p.locator("dialog[open]").count()


def group(driver, peers, gid=None):
    choose(driver, "home")
    driver.click("account-wechat")
    driver.click("group-" + gid if gid else "newGroup")
    for option in driver.p.locator('[name="member"]:enabled').all():
        option.set_checked(option.input_value() in peers)
    driver.p.locator('[name="groupName"]').fill("周末讨论" if gid else "共同计划")
    driver.shot("group-edit")
    driver.send("confirm")
    assert not driver.p.locator("dialog[open]").count()


def check(browser, root):
    source = root / "seed.json"
    save_json(source, fixture())
    lib = CastLibrary(root / "library", source)
    errors = []

    def open_stage():
        return DesktopSession(
            browser,
            lib,
            lambda _s, key, msg="": errors.append(msg) if key == "error" else None,
            viewport=SIZE,
        )

    lib.choose(["home"])
    initial = open_stage()
    h = initial.studio.current()
    h.evaluate("desktop.files.write('D:/memo.txt','home')")
    chat(h, "wechat", "draft", text="本地草稿")
    chat(h, "qq", "draft", text="本地消息")
    initial.flush()
    initial.close()
    lib.choose(["home", "office", "old"])
    driver = Driver(browser, lib)
    for app in ("wechat", "qq"):
        edit(driver, "home", app, [])
        edit(driver, "office", app, ["home"])
        edit(driver, "old", app, ["home", "office"])
    choose(driver, "home")
    driver.click("account-wechat")
    driver.shot("account-existing")
    driver.click("cancel")
    group(driver, ["old", "office"])
    gid = lib.summary()["accounts"]["wechat"]["home"]["groups"][0]["id"]
    print(
        "PASS manager configures two channels, three computers and a group", flush=True
    )

    live = open_stage()
    a, b, c = (live.studio.frames[n] for n in ("home", "office", "old"))
    assert a.evaluate("""()=>{
      const s=desktop.session.save().state
      return s.demoAccounts.wechat.session.mailbox.dialogs.some(d=>d.draft==='本地草稿')
        &&s.demoAccounts.qq.session.mailbox.dialogs.some(d=>d.draft==='本地消息')
        &&s.qq.mailbox.id==='id_home'&&s.wechat.mailbox.id==='id_home'&&desktop.files.exists('D:/memo.txt')
    }""")
    assert not c.evaluate("desktop.files.exists('D:/memo.txt')")
    for app in ("wechat", "qq"):
        chat(a, app, "open", id="id_old")
        chat(a, app, "send", text="私聊-" + app)
        wait_for(c, app, "id_home", "私聊-" + app)
        chat(a, app, "draft", text="私聊草稿-" + app)
        assert len(thread(c, app, "id_home")["messages"]) == 1
    chat(c, "wechat", "open", id=gid)
    chat(c, "wechat", "send", text="旧群公告")
    for frame in (a, b):
        wait_for(frame, "wechat", gid, "旧群公告")
        assert thread(frame, "qq", gid) is None
    chat(c, "wechat", "draft", text="群内暂存")
    live.studio.network("old", {"online": False})
    chat(a, "wechat", "open", id="id_old")
    chat(a, "wechat", "send", text="恢复联系后可见")
    chat(a, "wechat", "draft", text="私聊草稿-wechat")
    live.page.wait_for_function("studio.transit.list().length===1")
    live.flush()
    live.close()
    print("PASS demo isolation and actual QQ/private/group routing", flush=True)

    edit(driver, "home", "wechat", ["office"], create=False)
    group(driver, ["office"], gid)
    live = open_stage()
    a, b, c = (live.studio.frames[n] for n in ("home", "office", "old"))
    assert (
        thread(c, "wechat", "id_home") is None and thread(a, "wechat", "id_old") is None
    )
    assert thread(a, "qq", "id_old")["draft"] == "私聊草稿-qq"
    assert thread(c, "wechat", gid) is None
    assert thread(a, "wechat", gid)["name"] == "周末讨论"
    assert len(thread(b, "wechat", gid)["members"]) == 2
    live.studio.network("old", {"online": True})
    (blocked,) = live.summary()["transfers"]
    assert blocked["reason"] == "等待恢复联系人或群关系"
    chat(a, "wechat", "open", id=gid)
    chat(a, "wechat", "send", text="两人可见")
    wait_for(b, "wechat", gid, "两人可见")
    live.flush()
    live.close()
    print("PASS hidden private and group threads do not receive new mail", flush=True)

    edit(driver, "home", "wechat", ["office", "old"], create=False)
    group(driver, ["office", "old"], gid)
    driver.m.close()
    lib = CastLibrary(root / "library", source)
    live = open_stage()
    a, c = (live.studio.frames[n] for n in ("home", "old"))
    wait_for(c, "wechat", "id_home", "恢复联系后可见")
    assert (
        sum(
            m["text"] == "恢复联系后可见"
            for m in thread(c, "wechat", "id_home")["messages"]
        )
        == 1
    )
    assert thread(a, "wechat", "id_old")["draft"] == "私聊草稿-wechat"
    old = thread(c, "wechat", gid)
    assert old["draft"] == "群内暂存" and [m["text"] for m in old["messages"]] == [
        "旧群公告"
    ]
    assert len(old["members"]) == 3
    assert (
        a.evaluate("new TextDecoder().decode(desktop.files.read('D:/memo.txt'))")
        == "home"
    )
    chat(c, "wechat", "open", id="id_home")
    chat(c, "wechat", "send", text="重新连接")
    wait_for(a, "wechat", "id_old", "重新连接")
    live.close()
    assert not errors, errors
    print(
        "PASS reopening restores drafts, messages, file and reciprocal routing",
        flush=True,
    )


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        try:
            check(browser, Path(tmp))
        finally:
            browser.close()
