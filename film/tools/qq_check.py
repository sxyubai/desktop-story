"""Use real keypresses on both skins and verify private messages across the guest boundary."""
import json
from studio import Studio, SYSTEMS, FILM, sync_playwright, run_actions

profiles=json.loads((FILM/"stories/studio/studio-qq.json").read_text(encoding="utf-8-sig"))[1]["qqAccounts"]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge")
    page=browser.new_page(locale="zh-CN",color_scheme="dark",service_workers="block")
    page.set_default_timeout(8000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e.stack))
    s=Studio(page,SYSTEMS,shoot=True,qq_accounts=profiles)
    def run(*steps):
        run_actions(page,list(steps),studio=s)
    def qq(os,verb,**data):
        return s.frames[os].evaluate("([v,d])=>desktop.apps.send('qq',v,d)",[verb,data])
    def enter(os,text):
        story=s.frames[os].child_frames
        frame=next(f for f in story if f.name=="story")
        editor=frame.locator('[data-control="qq.input"]')
        editor.click()
        page.keyboard.insert_text(text)
        page.keyboard.press("Enter")
    def chats(os):
        return qq(os,"state")["dialogs"]
    qq("w11","open",id="mom")
    qq("w11","draft",text="给妈妈的草稿")
    qq("w11","open",id="dad")
    qq("xp","online",value=False)
    enter("w11","第一条")
    s.frames["xp"].wait_for_function("desktop.apps.send('qq','state').pending===1")
    assert not chats("xp")[0]["messages"]
    qq("xp","online",value=True)
    assert chats("xp")[0]["unread"]==1
    run({"app":"remote"},{"wait":550},{"remote":"xp"},{"app":"qq"})
    assert not chats("xp")[0]["unread"]
    enter("xp","第二条")
    run({"qqWait":{"id":"dad","count":2}})
    assert chats("w11")[0]["unread"]==1
    for os in SYSTEMS:
        ms=chats(os)[0]["messages"]
        assert [m["text"] for m in ms]==["第一条","第二条"],ms
        assert [m["mine"] for m in ms]==[os=="w11",os=="xp"]
    assert chats("w11")[1]["draft"]=="给妈妈的草稿"
    for expected in [True,False]:
        assert qq("w11","incoming",**{"from":"mom","text":"来电","uid":"retry"}) is expected
    assert chats("w11")[1]["unread"]==1
    qq("w11","open",id="mom")
    assert chats("w11")[1]["unread"]==0
    assert not errors,errors
    print("PASS: bidirectional Enter, remote XP, offline queue, unread, drafts, deduplication")
    browser.close()
