# 素材来源登记（M2.5 路线 A 白名单）

> 口径：本项目软件仅供个人使用，产出视频个人使用，不对外分发、不商用；版权 / 商标风险由产品负责人自行承担。
> 本表仅做来源备查追溯，不代表素材权利已获许可；执行体不做授权合规研判。
> 复刻标杆目录 `_reference/` 已排除出版本库，仅按白名单把实际使用的静态素材拷入 `apps/studio/src/assets/`，运行时不拉网络。

## 来源仓库

- 原始仓库：https://github.com/blueedgetechno/win11React
- 本地克隆镜像：https://gitee.com/inwinter04/win11React_CN （GitHub 直连被网络重置，改走镜像）
- 标杆 LICENSE：CC0 1.0
- 取用日期：2026-12-16

## 已入库素材

| 入库文件路径 | 来源仓库内原路径 | 原文件名 | 规格 | 取用日期 | 备注 |
|---|---|---|---|---|---|
| `apps/studio/src/assets/wallpapers/win11-dark.jpg` | `public/img/wallpaper/dark/` | `img0.jpg` | 3840×2400，JPEG，311625 字节 | 2026-12-16 | Win11 深色模式默认丝带壁纸，本轮 P1-1 首选；cover 居中铺 1920×1080，下层保留 CSS 兜底渐变 |

## 待白名单取用（尚未入库，P1-2 图标阶段核对清晰度与留白后再拷入）

- 应用图标：`public/img/icon/*.png`（60+ 品牌 PNG）
- 托盘 / 控件图标：`public/img/icon/ui/*.png`
- 菜单卡片背景：`public/img/background_2.png`
- 开始按钮 logo：`public/img/windows11.png`
- 浅色备选壁纸：`public/img/wallpaper/default/img0.jpg`（P2 浅色模式，本轮不入库）

## 不入库清单

- 复刻项目的 Redux、Firebase / 网络服务、Tailwind / 大型 UI 库与源码。
- 未被 Host 实际使用的品牌图标、主题包、演示图片。
- 根目录历史原型大图（`assets/*.png`）为前序原型遗留，不在本轮白名单内。
