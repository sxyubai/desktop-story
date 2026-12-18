# -*- coding: utf-8 -*-
"""XP Bliss 底图：从参考帧克隆修补（字幕 / 日期条 / 多余图标），并裁出中文开始按钮。"""
import cv2, numpy as np, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src_path = os.path.join(ROOT, 'references', 'ref_frames', 'extracted', 't025.png')


def imread_u(path):
    return cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)


def imwrite_u(path, arr):
    ok, buf = cv2.imencode('.png', arr)
    buf.tofile(path)


def feather_mask(h, w, f):
    m = np.ones((h, w), np.float32)
    for i in range(f):
        v = i / f
        m[i, :] *= v
        m[h - 1 - i, :] *= v
        m[:, i] *= v
        m[:, w - 1 - i] *= v
    return m[:, :, None]


img = imread_u(src_path)
orig = img.copy()

# 1) 字幕区：用同一高度、右侧的草地区域（正 + 镜像拼成 730 宽）覆盖
y0, y1, x0, x1 = 920, 1042, 615, 1345
L = orig[y0:y1, 250:615].copy()              # 365 x 122，左侧同一高度带的纯草地（无字幕、无日期条）
patch = np.concatenate([L, L[:, ::-1]], axis=1)  # 730 x 122
m = feather_mask(y1 - y0, x1 - x0, 12)
img[y0:y1, x0:x1] = (patch * m + img[y0:y1, x0:x1] * (1 - m)).astype(np.uint8)

# 2) 右下角日期条：取同一 x、上方 120px 的草地，做亮度匹配 + 羽化
tx0, ty0, tx1, ty1 = 1575, 976, 1908, 1036
src = orig[ty0 - 120:ty1 - 120, tx0:tx1].astype(np.float32)
# 目标区外圈（上/左/右）的均值 vs 源边界均值，做简单亮度对齐
ring_t = np.concatenate([img[ty0 - 8:ty0, tx0:tx1].reshape(-1, 3), img[ty1:ty1 + 8, tx0:tx1].reshape(-1, 3)]).mean(axis=0)
ring_s = np.concatenate([src[:6].reshape(-1, 3), src[-6:].reshape(-1, 3)]).mean(axis=0)
src = np.clip(src + (ring_t - ring_s) * 0.8, 0, 255).astype(np.uint8)
m = feather_mask(ty1 - ty0, tx1 - tx0, 14)
img[ty0:ty1, tx0:tx1] = (src * m + img[ty0:ty1, tx0:tx1] * (1 - m)).astype(np.uint8)

# 3) 多余图标：寻人启事（col2 row3）往右 155 克隆；小满标签（col2 row4 的文字）往右 125 克隆
for (x0, y0, x1, y1), dx in [((132, 255, 260, 382), 155), ((138, 454, 234, 510), 125)]:
    p = orig[y0:y1, x0 + dx:x1 + dx].copy()
    m = feather_mask(y1 - y0, x1 - x0, 14)
    img[y0:y1, x0:x1] = (p * m + img[y0:y1, x0:x1] * (1 - m)).astype(np.uint8)

imwrite_u(os.path.join(ROOT, 'film', 'site', 'assets', 'xp_bliss.png'), img)

# 4) 中文「开始」按钮：从参考帧底部任务栏裁 (0..112, 1040..1080)
imwrite_u(os.path.join(ROOT, 'film', 'site', 'assets', 'xp_start.png'), orig[1040:1080, 0:112])
print('ok')
