"""Real Studio frames, two group-only accounts, no private friendship."""
from studio import Studio, SYSTEMS, sync_playwright, run_actions

members = [{"id":"a","name":"甲"},{"id":"b","name":"乙"},{"id":"c","name":"丙"}]
group = {"id":"family","name":"家庭群","members":members}
profiles = {os:{**member,"groups":[group]} for os,member in zip(SYSTEMS,members)}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(locale="zh-CN", color_scheme="dark", service_workers="block")
    errors = []
    page.on("pageerror",lambda e:errors.append(e.stack))
    studio = Studio(page,SYSTEMS,shoot=True,qq_accounts=profiles)
    def qq(verb,**data):
        return {"app":"qq","verb":verb,"data":data}
    run_actions(page, [
        qq("open",id="family"),qq("send",text="到家了吗"),
        {"app":"remote"},{"remote":"xp"},{"qqWait":{"id":"family","count":1}},
        qq("open",id="family"),qq("send",text="刚到"),
        {"remote":"host"},{"qqWait":{"id":"family","count":2}},
        qq("open",id="family"),qq("incoming",groupId="family",**{"from":"c","text":"收到","uid":"1"})
    ],studio=studio)
    for os,frame in studio.frames.items():
        dialog=frame.evaluate("desktop.apps.send('qq','state').dialogs[0]")
        assert dialog["kind"]=="group"
        assert [m["from"] for m in dialog["messages"]]==(["a","b","c"] if os=="w11" else ["a","b"])
        story=next(f for f in frame.child_frames if f.name=="story")
        text=story.locator("#qq-proof").inner_text()
        assert "到家了吗" in text and "刚到" in text, text
    assert not errors,errors
    print("PASS: group-only profiles, remote round trip and named synthetic member")
    browser.close()
