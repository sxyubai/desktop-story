# -*- coding: utf-8 -*-
"""从参考视频帧裁剪并抠出桌面图标（仅作复刻素材使用）。"""
import os, sys
import numpy as np
import cv2
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
INSPECT = os.path.join(ROOT, 'references', 'ref_frames', 'extracted')
OUT_W11 = os.path.join(ROOT, 'film', 'site', 'assets', 'w11')
OUT_XP = os.path.join(ROOT, 'film', 'site', 'assets', 'xp')
os.makedirs(OUT_W11, exist_ok=True)
os.makedirs(OUT_XP, exist_ok=True)


def cutout(img, box, thresh=18.0, soft=14.0, fill=True):
    """img: PIL.Image; box: (x0,y0,x1,y1) in source pixels.
    以边缘像素中位色为背景估计，按色差生成 alpha，并填内部空洞。"""
    x0, y0, x1, y1 = box
    crop = img.crop(box).convert('RGB')
    a = np.asarray(crop).astype(np.float32)
    h, w = a.shape[:2]
    border = np.concatenate([a[0, :, :], a[-1, :, :], a[:, 0, :], a[:, -1, :]], axis=0)
    bg = np.median(border, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(axis=2))
    alpha = np.clip((dist - thresh) / soft, 0.0, 1.0)
    if fill:
        m = (alpha > 0.35).astype(np.uint8)
        # 闭运算 + 填洞
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k, iterations=2)
        ff = m.copy()
        hh, ww = ff.shape
        mask2 = np.zeros((hh + 2, ww + 2), np.uint8)
        inv = (1 - ff).astype(np.uint8)
        cv2.floodFill(inv, mask2, (0, 0), 0)
        ff = ff | inv
        # 软边：对 mask 做高斯模糊后取 0..1
        sm = cv2.GaussianBlur(ff.astype(np.float32), (3, 3), 0.8)
        alpha = np.maximum(alpha, sm * 0.9)
        alpha = np.clip(alpha, 0, 1)
    rgba = np.dstack([np.asarray(crop), (alpha * 255).astype(np.uint8)])
    out = Image.fromarray(rgba, 'RGBA')
    # 裁掉透明边
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    return out


def run(src, outdir, prefix, specs, thresh=18.0):
    img = Image.open(src)
    for name, box in specs.items():
        im = cutout(img, box, thresh=thresh)
        p = os.path.join(outdir, f'{prefix}_{name}.png')
        im.save(p)
        print(name, im.size, '->', os.path.relpath(p, ROOT))


w11 = os.path.join(INSPECT, 't010.png')
run(w11, OUT_W11, 'w11', {
    'pc':     (10, 8, 90, 76),
    'recycle':(10, 142, 88, 200),
    'edge':   (6, 268, 94, 340),
    'folder': (16, 400, 86, 460),
    'gpt':    (14, 786, 88, 862),
}, thresh=16.0)

# XP 图标不在此处抠图：见 build_xp_wall.py（保留原位背景块，与 xp_bliss 底图融合）

# 测试合成：把所有图标贴到浅色/草地背景上检查
sheet = Image.new('RGB', (1400, 420), (232, 240, 250))
x = 10
for f in sorted(os.listdir(OUT_W11)):
    im = Image.open(os.path.join(OUT_W11, f))
    sheet.paste(im, (x, 20), im); x += im.size[0] + 30
x = 10
green = Image.new('RGB', (1400, 200), (120, 175, 70))
sheet.paste(green, (0, 200))
for f in sorted(os.listdir(OUT_XP)):
    im = Image.open(os.path.join(OUT_XP, f))
    sheet.paste(im, (x, 250), im); x += im.size[0] + 30
os.makedirs(os.path.join(ROOT, 'film', 'out', 'shots'), exist_ok=True)
sheet.save(os.path.join(ROOT, 'film', 'out', 'shots', 'icons_sheet_test.png'))
print('ok')
