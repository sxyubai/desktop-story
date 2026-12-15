# Desktop Story Studio 总体架构（双 OS 嵌套）

> 状态：架构方向决策，供 M2 起各阶段遵守；本文的类型为**演进示意**，不要求现在直接改源码。
> 上位约束见 `ROADMAP.md`。已验收的 M1 运行时不废弃，作为 Guest 与未来 Host 复用基础。

## 一、三层运行模型

```
┌─ Host OS（Windows 11，完整可交互桌面）──────────────────────┐
│  桌面 / 任务栏 / 现代窗口 / 浏览器 / AI 客户端 / 文件管理器  │
│  ┌─ Remote Control App（远程控制软件，Host 上的普通窗口）──┐ │
│  │  连接状态 / 设备 ID·名称 / 工具栏 / 缩放 / 全屏·窗口化  │ │
│  │  ┌─ Remote Session（远程会话画面区）─────────────────┐ │ │
│  │  │  ┌─ Guest OS（Windows XP，独立桌面系统）────────┐ │ │ │
│  │  │  │  XP 桌面 / 任务栏 / 窗口 / QQ / 记事本 / 浏览器 │ │ │ │
│  │  │  └───────────────────────────────────────────────┘ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │
│  └────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────┘
```

- **Host Runtime**：管理现代桌面状态、现代窗口与应用。
- **Remote Session**：负责连接关系、远程画面视口、缩放/全屏、输入转发与连接异常语义。
- **Guest Runtime**：管理过去电脑的独立桌面、窗口、应用状态。
- **Story Runtime**：统一按帧调度三类事件，保证确定性。

## 二、状态结构演进示意

> 现有 M1 的 `EngineState { desktop, apps, candidate, mouse }` 是单桌面模型；未来扩展为多系统聚合。字段名为示意，落地时以 Schema 评审为准。

```ts
interface EngineState {
  host: HostDesktopState;
  remoteSessions: Record<SessionId, RemoteSessionState>;
  guestSystems: Record<GuestId, GuestSystemState>;
  candidate: CandidateState;
  mouse: MouseState;
}

interface HostDesktopState {
  desktop: DesktopState; // 复用现有 WM + 图标聚合
}

interface GuestSystemState {
  osType: "windows-xp";
  desktop: DesktopState; // 独立 WM 状态实例
}

type SessionStatus = "disconnected" | "connecting" | "connected";

interface RemoteSessionState {
  id: string;
  status: SessionStatus;
  guestSystemId: string;
  deviceName: string;
  deviceId: string;
  viewport: {
    width: number;
    height: number;
    scaleMode: "fit" | "fill" | "actual";
  };
}
```

## 三、复用与隔离原则（硬约束）

1. **复用代码、独立实例**：Host 与 Guest 复用同一套 Window Manager / Desktop Runtime / App Runtime 实现，但各自持有独立 `WindowManagerState`、独立 App 状态表、独立注册表上下文。
2. **不复制两套窗口管理**：禁止为 Win11 另写一套互不兼容的 WM；差异通过主题 Token 与控件层表达。
3. **Guest 隔离**：XP 内打开/拖动/关闭窗口、点击 Guest 任务栏，只改 Guest 的 WM 与 App 状态，不向外冒泡到 Host。
4. **Host 隔离**：Host 窗口操作不触碰 Guest 状态。
5. **会话层只做连接与转发**：Remote Session 不持有 Guest 业务状态，只记录连接关系、视口与输入路由。
6. **确定性**：所有系统状态由剧情事件按整数帧归约；不引入真实时间/随机数。

## 四、输入路由与坐标转换

### 4.1 路由判定

- 指针/键盘事件先命中当前所在空间：
  - 落在 Remote 会话画面区内 → 路由到 Guest；
  - 落在 Remote 工具栏/窗外、Host 桌面或 Host 应用 → 留在 Host。
- 键盘快捷键（如 Alt+F4）按当前焦点空间路由，不得跨空间触发。

### 4.2 坐标换算（Guest 画面被等比缩放居中显示时）

设 Host 远程窗口内坐标 `(xh, yh)`，远程画面显示偏移 `(ox, oy)`，缩放比例 `s`，Guest 桌面分辨率 `(Wg, Hg)`：

```
xg = (xh - ox) / s
yg = (yh - oy) / s
```

- `xg, yg` 再夹取到 Guest 桌面边界后，交给 Guest 的 WM/应用。
- 鼠标移动、点击、拖拽、双击、右键、键盘输入都走同一套路由与换算。

### 4.3 必须防止的串扰

- 在 XP 内拖窗口 → 不移动外层远程窗口。
- XP 内 Alt+F4 → 不关闭整个 Electron/Host 窗口。
- Guest 任务栏点击 → 不影响 Host 任务栏。
- Host 鼠标位置与 Guest 鼠标位置不混为一谈（两套光标各自独立）。

> 输入转发、双实例隔离、远程分辨率/缩放属 **M3** 范围；M2 只做视觉与嵌套构图，不实现转发逻辑。

## 五、现有 M1 代码映射

| 现有能力 | 未来归属 |
| --- | --- |
| Window Manager 纯函数状态机 | Guest 与 Host 共用，各持实例 |
| Desktop Runtime 聚合（图标 + WM） | 各系统独立一份 |
| App Runtime / AppRegistry | Guest 先复用；Host 现代应用后续按同契约扩展 |
| Story Runtime 帧归约 | 扩展为聚合 host/remoteSessions/guestSystems |
| theme-runtime 主题 Token | 扩展为多主题：windows-xp（Guest）、windows-11（Host） |
| Studio Stage/WindowShell | 演进为支持嵌套层级的渲染层（Host 窗 → 会话画面 → Guest 窗） |

## 六、视觉空间与剧情原则

- 所有剧情保留三个视觉空间：**现代主机空间**（主角、现代 AI、现代应用）、**远程连接空间**（连接状态、设备信息、远程操作）、**过去电脑空间**（过去人物、应用、聊天、系统事件）。
- 交互本身即剧情：切 Host 调 AI、切回远程桌面、在 Guest 内交流。
- 素材与商标：QQ/XP 商标皮肤头像表情音效不随工程分发；自创品牌 + AI 生成/自制替代。

## 七、阶段边界（避免越界）

- **M2**：只做三套视觉与嵌套构图，不改造双实例 Runtime，不做输入转发，不做完整 QQ 功能。
- **M3**：双实例隔离、输入转发、坐标换算、远程分辨率/缩放、Guest 内应用交互。
- **M4**：双系统剧情 Schema 与三类事件编排。
- **M5**：嵌套确定性渲染与 MP4 导出。

## 八、待评审/待验证

- Host 与 Guest 是否共用同一 Stage 渲染骨架，还是分层组件（HostStage / RemoteSessionView / GuestStage）——M2.1 设计时定。
- 多远程会话是否首期支持（当前示意支持 `remoteSessions` 字典，M2 先单会话演示）。
- 主题 Token 如何同时表达 Win11 与 XP 两套视觉规范，不互相污染。
