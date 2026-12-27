"""Build the XP chat webfont from the accompanying WenQuanYi 16px BDF (GPL-2.0 with font exception)."""
import gzip
import re
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parents[1] / "site/assets/xp/fonts/wqy"
PIXEL = 64


def build():
    lines = iter(gzip.decompress((ROOT/"wenquanyi_12pt.bdf.gz").read_bytes()).decode("latin1").splitlines())
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    metrics = {".notdef": (1024, 0)}
    cmap = {}
    for line in lines:
        if line.startswith("ENCODING "):
            code = int(line.split()[1])
        elif line.startswith("DWIDTH "):
            advance = int(line.split()[1])
        elif line.startswith("BBX "):
            width, height, left, bottom = map(int, line.split()[1:])
        elif line.rstrip() == "BITMAP":
            rows = [next(lines) for _ in range(height)]
            if not 32 <= code <= 0x10ffff or 0xd800 <= code <= 0xdfff:
                continue
            name = f"u{code:04X}"
            pen = TTGlyphPen(None)
            bearing = advance
            for i, row in enumerate(rows):
                pixels = bin(int(row, 16))[2:].zfill(len(row)*4)[:width]
                y = (bottom+height-1-i)*PIXEL
                for run in re.finditer("1+", pixels):
                    x = (left+run.start())*PIXEL
                    right = (left+run.end())*PIXEL
                    bearing = min(bearing, left+run.start())
                    pen.moveTo((x, y))
                    pen.lineTo((x, y+PIXEL))
                    pen.lineTo((right, y+PIXEL))
                    pen.lineTo((right, y))
                    pen.closePath()
            cmap[code] = name
            glyphs[name] = pen.glyph()
            metrics[name] = (advance*PIXEL, bearing*PIXEL if glyphs[name].numberOfContours else 0)
    assert len(cmap) > 41000 and all(ord(ch) in cmap for ch in "许满爸爸陨星之茫聊天记录"), len(cmap)
    fb = FontBuilder(16*PIXEL, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=14*PIXEL, descent=-4*PIXEL)
    fb.setupNameTable({"familyName":"XP Chat Bitmap", "styleName":"Regular",
                       "fullName":"XP Chat Bitmap Regular", "psName":"XPChatBitmap-Regular",
                       "copyright":"WenQuanYi Project Board of Trustees and Qianqian Fang, 2004-2010. Converted from WenQuanYi Bitmap Song 12pt.",
                       "licenseDescription":"GPL version 2 with font embedding exception"})
    fb.setupOS2(sTypoAscender=14*PIXEL, sTypoDescender=-4*PIXEL, usWinAscent=15*PIXEL, usWinDescent=4*PIXEL)
    fb.setupPost(keepGlyphNames=False)
    fb.font["head"].created = fb.font["head"].modified = 3880742400
    fb.font.recalcTimestamp = False
    fb.font.flavor = "woff2"
    fb.save(ROOT/"xp-chat.woff2")
    print("WenQuanYi 16px:", len(cmap), "characters")


if __name__ == "__main__":
    build()
