"""Verify the recording's actual PCM properties across a virtual machine transfer."""
from studio import Studio, SYSTEMS, sync_playwright, run_actions
from playwright.sync_api import Error

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge")
    page = browser.new_page(locale="zh-CN", color_scheme="dark", service_workers="block")
    errors = []
    page.on("pageerror", lambda error: errors.append(error.stack))
    studio = Studio(page, SYSTEMS, shoot=True)
    run_actions(page, [
        {"app":"remote"}, {"remote":"xp"},
        {"file":"link","args":["D:/录音.wav","dad2008"]},
        {"transfer":{"source":"xp","path":"D:/录音.wav","destination":"D:/收到.wav"}},
        {"remote":"host"},
        {"app":"gpt","verb":"inspectAudio","data":{"path":"D:/收到.wav"},
         "expect":{"path":r"D:\收到.wav","channels":1,"bits":16,"sampleRate":48000,"frames":336000,"seconds":7}}
    ],studio=studio)
    host = studio.frames["w11"]
    result = host.evaluate("desktop.story.snapshot().answer")
    assert all(k in result for k in ["收到.wav","7 秒","48000 Hz","单声道"]), result
    assert host.evaluate("desktop.snapshot().windows[0].id")=="gpt"
    measured=host.evaluate("desktop.apps.send('gpt','compareRanges',{ranges:[[3.5,4],[4,4.5]]})")
    assert [v["db"] for v in measured]==[-1.6,-25.3],measured
    try:
        host.evaluate("desktop.apps.send('gpt','compareRanges',{ranges:[[0,1],[7,8]]})")
    except Error as error:
        assert "越界" in str(error)
    else:
        raise AssertionError("Accepted invalid range")
    host.evaluate("desktop.files.write('D:/坏.wav','bad')")
    try:
        host.evaluate("desktop.apps.send('gpt','inspectAudio',{path:'D:/坏.wav'})")
    except Error as error:
        assert "无法识别" in str(error)
    else:
        raise AssertionError("Accepted invalid WAV")
    assert not errors,errors
    print("PASS",result)
    browser.close()
