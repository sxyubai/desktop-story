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

### 壁纸（P1-1）

| 入库文件路径 | 来源仓库内原路径 | 原文件名 | 规格 | 取用日期 | 备注 |
|---|---|---|---|---|---|
| `apps/studio/src/assets/wallpapers/win11-dark.jpg` | `public/img/wallpaper/dark/` | `img0.jpg` | 3840×2400，JPEG，311625 字节 | 2026-12-16 | Win11 深色模式默认丝带壁纸，本轮 P1-1 首选；cover 居中铺 1920×1080，下层保留 CSS 兜底渐变 |

### 应用 / 系统图标（P1-2）

> 入库目录 `apps/studio/src/assets/icons/`。64×64 源用于桌面 48 / 任务栏 28 / 菜单 20 显示尺寸，不放大；256×256 为系统占位图标。图标按我方应用 id 映射，三处（桌面 / 任务栏 / 开始菜单）复用同一套。

| 入库文件路径 | 来源仓库内原路径 | 原文件名 | 规格 | 取用日期 | 映射 id |
|---|---|---|---|---|---|
| `apps/studio/src/assets/icons/edge.png` | `public/img/icon/` | `edge.png` | 64×64 PNG | 2026-12-16 | `browser` |
| `apps/studio/src/assets/icons/explorer.png` | `public/img/icon/` | `explorer.png` | 64×64 PNG | 2026-12-16 | `file-explorer` |
| `apps/studio/src/assets/icons/notepad.png` | `public/img/icon/` | `notepad.png` | 64×64 PNG | 2026-12-16 | `notepad` |
| `apps/studio/src/assets/icons/people.png` | `public/img/icon/` | `people.png` | 64×64 PNG | 2026-12-16 | `chat` |
| `apps/studio/src/assets/icons/cortana.png` | `public/img/icon/` | `cortana.png` | 96×96 PNG | 2026-12-16 | `aiclient` |
| `apps/studio/src/assets/icons/terminal.png` | `public/img/icon/` | `terminal.png` | 64×64 PNG | 2026-12-16 | `remote-control` |
| `apps/studio/src/assets/icons/docs.png` | `public/img/icon/win/` | `docs.png` | 256×256 PNG | 2026-12-16 | `logtable` |
| `apps/studio/src/assets/icons/thispc.png` | `public/img/icon/win/` | `thispc.png` | 256×256 PNG | 2026-12-16 | `thispc` |
| `apps/studio/src/assets/icons/network.png` | `public/img/icon/win/` | `net.png` | 256×256 PNG | 2026-12-16 | `network` |
| `apps/studio/src/assets/icons/recycle.png` | `public/img/icon/win/` | `bin.png` | 256×256 PNG | 2026-12-16 | `recycle` |
| `apps/studio/src/assets/icons/document.png` | `public/img/icon/win/` | `docs.png` | 256×256 PNG | 2026-12-16 | `document` |
| `apps/studio/src/assets/icons/default.png` | `public/img/icon/` | `home.png` | 64×64 PNG | 2026-12-16 | 未知 id 回退 |

## 待白名单取用（尚未入库）

- 其余应用品牌图标：`public/img/icon/*.png`（本轮未登记的 60+ 品牌 PNG，后续按清单取舍）
- 托盘 / 控件图标：`public/img/icon/ui/*.png`、`public/img/icon/win/*.png`
- 菜单卡片背景：`public/img/background_2.png`
- 开始按钮 logo：`public/img/windows11.png`
- 浅色备选壁纸：`public/img/wallpaper/default/img0.jpg`（P2 浅色模式，本轮不入库）

## 不入库清单

- 复刻项目的 Redux、Firebase / 网络服务、Tailwind / 大型 UI 库与源码。
- 未被 Host 实际使用的品牌图标、主题包、演示图片。
- 根目录历史原型大图（`assets/*.png`）为前序原型遗留，不在本轮白名单内。
