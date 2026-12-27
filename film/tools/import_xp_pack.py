"""Prepare local reference assets only. Never execute the upstream demo or its login script."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
import wave
from urllib.request import urlopen
from zipfile import ZipFile

FILM = Path(__file__).resolve().parents[1]
SOURCE = FILM.parent / "references/xp-materials"
ART = FILM / "site/assets/xp/local"
SOUND = FILM / "assets_audio_src/xp/local"
QQ_REV = "2dce4e47beb9b55494c492a6cf6e2c01eb77dbe3"
QQ_SHA = "29061be7d955bdd99ef6b1f55c22d98902feb0ea47d9e147bcc5631fe132c6d4"
MANIFEST = FILM.parent / "research/desktop-selection/xp-assets.json"


def verify_sources(download=False):
    """Check the local pack. An explicit --download only fills missing files."""
    sources=json.loads(MANIFEST.read_text(encoding="utf8"))
    for name,item in sources.items():
        path=(SOURCE/name).resolve()
        if not path.is_relative_to(SOURCE.resolve()):
            raise ValueError(name)
        if path.exists():
            data=path.read_bytes()
        elif download:
            url=item["url"]
            if not url.startswith(("https://codeload.github.com/mengkunsoft/QQ2006/",
                                   "https://raw.githubusercontent.com/bartekl1/windows-ui-assets/",
                                   "https://raw.githubusercontent.com/cheeryeee/millennium-desktop-video/",
                                   "https://image.woshipm.com/wp-files/2014/04/",
                                   "https://i0.sinaimg.cn/IT/","https://i1.sinaimg.cn/IT/",
                                   "https://i2.sinaimg.cn/IT/","https://i3.sinaimg.cn/IT/")):
                raise ValueError(url)
            with urlopen(url,timeout=30) as stream:
                data=stream.read(8*1024*1024)
        else:
            raise FileNotFoundError(f"Missing {name}. See film/engine/XP_MATERIALS.md")
        if hashlib.sha256(data).hexdigest()!=item["sha256"]:
            raise ValueError("Source differs from pinned reference: "+name)
        if not path.exists():
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open("xb") as out:
                out.write(data)
    print("Verified",len(sources),"input files")


def import_qq():
    # https://github.com/mengkunsoft/QQ2006 — local study only, art © Tencent.
    # Archive obtained from https://codeload.github.com/mengkunsoft/QQ2006/zip/<QQ_REV>
    raw = (SOURCE/"QQ2006/source.zip").read_bytes()
    if hashlib.sha256(raw).hexdigest() != QQ_SHA:
        raise ValueError("Unexpected QQ2006 archive")
    target = ART / "qq2006"
    target.mkdir(parents=True, exist_ok=True)
    with ZipFile(BytesIO(raw)) as archive:
        prefix = f"QQ2006-{QQ_REV}/"
        if not (SOURCE/"QQ2006/preview.png").exists():
            (SOURCE/"QQ2006/preview.png").write_bytes(archive.read(prefix+"preview.png"))
        source = archive.read(prefix+"index.html").decode("utf-8")
        for path in archive.namelist():
            name = path.removeprefix(prefix)
            if not re.fullmatch(r"img/[\w./ -]+\.(?:png|gif|jpe?g|bmp|ico)|README.md",name):
                continue
            dest = (target/name).resolve()
            if not dest.is_relative_to(target.resolve()):
                raise ValueError(name)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(archive.read(path))
        (SOUND/"qq2006").mkdir(parents=True, exist_ok=True)
        (SOUND/"qq2006/msg.mp3").write_bytes(archive.read(prefix+"sound/msg.mp3"))
    css = source.split("<style>",1)[1].split("</style>",1)[0]
    css = re.sub(r"html, body\s*\{.*?\}\s*body\s*\{.*?\}", "", css, flags=re.S)
    css = "/* mengkunsoft/QQ2006 · "+QQ_REV+" */\n@scope (.qq-vintage) {\n"+css+"\n}\n"
    # Only small static UI details are shown from these screenshots. Keep all
    # contact data, app controls and text in the engine's own DOM.
    for key,source_name in [("about","Sina-QQ2008/2"),("show","Sina-QQ2008/beta11"),
                            ("login","Sina-QQ2008/beta2"),("status","Sina-QQ2008/beta3"),
                            ("panel","Sina-QQ2008/4"),("portraits","QQ2008/woshipm-2008")]:
        name=key+"2008.jpg"
        (target/name).write_bytes((SOURCE/(source_name+".jpg")).read_bytes())
        css+='.qq-vintage[data-edition="2008"]{--ref-'+key+':url("/story/site/assets/xp/local/qq2006/'+name+'")}\n'
    html = source.split("<body>",1)[1].split("<script>",1)[0]
    html = re.sub(r' (?:onclick|href|target)="[^"]*"', '', html)
    html = re.sub(r'(<ul [^>]*id="chat-list">).*?</ul>', r'\1</ul>', html, flags=re.S)
    html = re.sub(r'(<div class="qq-friend-list">).*?(<button class="qq-btn">手机好友)',r'\1</div>\n\2',html,flags=re.S)
    html = re.sub(r'<textarea .*?</textarea>', '<div class="qq-im-chat-send"></div>', html)
    # Both fields are just painted text. No editable control or password manager interaction.
    html = re.sub(r'<input type="(?:text|password)" id="([^"]+)" placeholder="([^"]*)">',
                  r'<span aria-readonly="true" class="qq-field" id="\1">\2</span>',html)
    html = html.replace('img/', '/story/site/assets/xp/local/qq2006/img/')
    if re.search(r'<script| on\w+=|https?:|<form|type="password"|<textarea',html,re.I):
        raise ValueError("Unexpected active content in QQ template")
    (target/"skin.css").write_text(css,encoding="utf8")
    (target/"windows.html").write_text('<!-- adapted from mengkunsoft/QQ2006 -->\n'+html,encoding="utf8")
    print("QQ2006:",len(list((target/"img").rglob("*"))),"local entries")


def import_audio():
    import numpy as np
    from studio_paths import FFMPEG
    import xp_audio as audio
    audio.ROOT.mkdir(parents=True,exist_ok=True)
    def read(file):
        data=subprocess.check_output([str(FFMPEG),"-v","error","-i",str(file),"-vn",
                                      "-ar","48000","-ac","1","-f","f32le","-"])
        return np.frombuffer(data,dtype="<f4").copy()

    def write(name, signal, peak=.7):
        signal=signal.copy()
        signal*=peak/max(np.abs(signal).max(),.001)
        if name!="fan":
            ramp=np.linspace(0,1,min(144,len(signal)//2))
            signal[:len(ramp)]*=ramp
            signal[-len(ramp):]*=ramp[::-1]
        with wave.open(str(audio.path(name)),"wb") as out:
            out.setparams((1,2,48000,0,"NONE","NONE"))
            out.writeframes((signal*32767).astype("<i2").tobytes())

    for name,source in audio.SYSTEM.items():
        write(name,read(SOURCE/"windows-ui-assets/Sounds"/f"Windows XP {source}.wav"))
    write("message",read(SOUND/"qq2006/msg.mp3"))
    bank=SOURCE/"millennium-desktop-video"
    write("fan",read(bank/"fan.wav"))
    # Times are the paired down/up transients of the pinned source recordings.
    clicks=read(bank/"mouse.wav")
    for n,(start,end) in enumerate([(535,755),(7875,8060),(8965,9230)]):
        write("click"+str(n),clicks[start*48:end*48])
    keys=read(bank/"typing.wav")
    for n,at in enumerate([750,1280,1440,1690,2430,2780]):
        write("key"+str(n),keys[(at-16)*48:(at+74)*48],.56)
    write("heavy",read(bank/"key.wav")[40*48:])
    print("XP sound:",len(audio.NAMES),"samples, mono 48 kHz")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download",action="store_true",help="Fetch missing study materials specified in xp-assets.json")
    parser.add_argument("--check",action="store_true",help="Verify inputs only")
    args=parser.parse_args()
    verify_sources(args.download)
    if args.check:
        raise SystemExit(0)
    from build_xp_cursors import build as build_cursors
    import_qq()
    build_cursors(SOURCE/"windows-ui-assets/Cursors",ART/"cursors.json")
    import_audio()
