"""The editable project and the native runtime share assets and saved scenes."""

import sys
from pathlib import Path

if getattr(sys, "frozen", False):
    # film/tools/bin/Xingmang/engine/engine.exe
    FILM = Path(sys.executable).resolve().parents[4]
else:
    FILM = Path(__file__).resolve().parents[1]

FFMPEG = FILM / "tools/bin/ffmpeg.exe"
BLISS = (
    FILM.parent
    / "references/clone/win32-run-clone/build/client/files/wallpapers/Bliss.jpg"
)

# Reuse the clean system backgrounds supplied by the existing win32.run build.
XP_WALLPAPERS = {
    'xp-' + name.lower(): (BLISS.with_name(name + '.jpg'), 'XP ' + label)
    for name, label in [
        ('Ascent', '登高'), ('Autumn', '秋日'), ('Azul', '碧海'), ('Follow', '追随'),
        ('Friend', '伙伴'), ('Moonflower', '月光花'), ('Radiance', '光芒'),
        ('Redmoondesert', '红月沙漠'), ('Tulips', '郁金香'), ('Wind', '风'),
    ] if BLISS.with_name(name + '.jpg').is_file()
}
