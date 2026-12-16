# M3 Gate B round2.1 复核收口 close 稿

> 会话：查看视频链接 (6)；URL https://chatgpt.com/c/6b21e3b8-8a9c-83e9-b76-8440206274a3
> 发出稿：M3-GateB-Proposal-round2.1.md（22697 字符）；草案本体：M3-GateB-Proposal.md
> 复核对象：按 round2 十二项必改清单修订的 Gate B round2.1 方案。
> 收口结论（GPT 原文末尾）：**round2.1 有条件通过，等待 round2.2 修订；本轮不授权编码；round2.2 复核通过后正式冻结 Gate B，再编写 Gate C 分阶段任务书。**

## GPT 复核原文（未改写）


# **M3 Gate B round2.1 架构复核结论**

有条件通过，暂不冻结

不授权编码

这版比 round2 明显完整。十二项必改基本都有对应落点，而且几个关键架构边界已经收敛：

- `EngineState` 统一聚合 Host、Guest、Session、焦点空间和指针捕获状态。
- Guest 的唯一 ID 由 `guestSystems` Record key 承担。
- Remote App 是连接状态权威，Session 只保存关联引用。
- Guest 生命周期交给 Engine 聚合归约层。
- Input Router 放在 Runtime，DOM 适配放在 Studio。
- 坐标变换是派生纯函数，不把缩放和偏移写入持久状态。
- Preview 与 Engine 使用相同形状的聚合状态，但相互隔离。

**整体架构方向正确，我没有发现需要推翻重做的设计。**

但我不建议现在直接冻结 Gate B。还有几处契约没有真正闭环，尤其是输入路由的坐标输入、桌面图标捕获、输入手势语义，以及 Guest 初始化配置来源。这些问题如果带入 Gate C，执行体很容易自行补充规则，最后形成架构文档与代码不一致。

下面分项裁定。

## **一、状态结构：主体通过，有一处捕获目标缺失**

### **1.1 FocusSpace / PointerCapture 的归属正确**

目前：

```
interface EngineState {
  host: DesktopContext;
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;
  pointerCapture: PointerCapture | null;
}
```

我认可这个结构。

几个权威关系清楚：

| 状态          | 权威来源                         | 结论 |
| ----------- | ---------------------------- | -- |
| 桌面活动窗口      | 对应 Context 的 WM `activeId`   | 正确 |
| 键盘输入空间      | EngineState `focusSpace`     | 正确 |
| 当前指针捕获      | EngineState `pointerCapture` | 正确 |
| Guest 唯一 ID | `guestSystems` Record key    | 正确 |
| Guest 分辨率   | GuestSystemState             | 正确 |
| Remote 连接状态 | Remote App State             | 正确 |
| Remote 缩放模式 | Remote App State             | 正确 |
| Guest 业务状态  | Guest DesktopContext         | 正确 |

尤其赞同没有在 `DesktopContext` 里重复增加 `keyboardFocus`。

### **1.2 CaptureTarget 缺少桌面图标目标**

目前定义：

```
type CaptureTarget =
  | { kind: "window"; id: string }
  | { kind: "desktop"; id: null }
  | { kind: "taskbar"; id: string | null };
```

但 §13.1 案例 J 明确要求：

> Guest 桌面图标拖动不依赖窗口 ID。

现有 `desktop` 目标只能表示整个桌面，无法区分：

- 桌面空白区域；
- 某个桌面图标；
- 桌面图标正在被拖动。

这会导致捕获状态无法明确表达正在交互的对象。

**建议补充桌面图标目标：**

```
type CaptureTarget =
  | { kind: "window"; id: string }
  | { kind: "desktop"; id: null }
  | { kind: "desktop-icon"; id: string }
  | { kind: "taskbar"; id: string | null };
```

同时明确：

- `desktop`：桌面空白区域。
- `desktop-icon`：具体图标。
- `taskbar`：任务栏或具体任务栏项目，具体项目由 `id` 标识。
- `window`：具体窗口。

这里不需要提前设计复杂的通用 Pointer Capture 框架，只要能够确定性恢复当前交互目标即可。

裁定：补充后通过

## **二、生命周期与所有权：主体通过，但初始化配置来源不完整**

### **2.1 Guest 创建、绑定和 Remote 状态原子归约正确**

我认可 §6 的核心设计：

```
Remote App State
    │
    │ 连接状态唯一权威
    ▼
Engine 聚合归约层
    │
    ├── 创建或恢复 Guest
    ├── 绑定 RemoteSession
    └── 提交最终聚合状态
```

这比让 Remote App Reducer 自己创建 Guest 好得多。

特别是以下规则必须保留：

- connect 只进入 connecting，不创建 Guest。
- 首次 succeeded 显式提供 Guest ID。
- 首次 failed 不创建 Guest。
- disconnect 不销毁 Guest。
- 重连失败保留原 Guest 绑定。
- 重连成功恢复原 Guest，而不是重新初始化。
- 重复成功事件不能重复创建 Guest。
- 连接成功归约不能出现 Remote App 已 connected、Session 未绑定的半完成状态。

### **2.2 首次连接成功还缺少 Guest 初始化配置来源**

目前 §6.2 只明确了 Guest ID 来源：

> Guest ID 由 Story 预编排或确定性初始化数据提供。

但是 §6.5 的初始化函数是：

```
createInitialGuestSystem(
  osType,
  resolution
): GuestSystemState
```

这里的 `osType` 和 `resolution` 从哪里来？

Guest ID 并不等于 Guest 初始化配置。

例如：

```
guestSystemId = xp-01
osType = windows-xp
resolution = 1280 × 720
```

首次连接成功时，Runtime 必须能确定这三个值。

不能让 Renderer 临时决定，也不能在 Reducer 内部根据当前窗口尺寸推断 Guest 分辨率。

**建议明确以下规则：**

1. Guest ID、OS 类型、初始逻辑分辨率都必须来自确定性初始化配置。
2. 首期可以使用 M3 固定默认配置，或者由 Story/测试 Fixture 显式提供。
3. 如果使用固定默认配置，必须把它作为明确的常量配置，而不是散落在不同 Reducer 中。
4. Guest 已存在时，重连不得重新应用初始配置覆盖原状态。
5. Remote 视口尺寸不得改变 Guest 逻辑分辨率。

我更倾向于首期采用固定默认 XP 配置，减少 M3 的配置复杂度。后续再由 Project 配置管理不同 Guest。

### **2.3 Session 创建时机需要明确**

`RemoteSessionState` 现在只有：

```
interface RemoteSessionState {
  id: string;
  remoteAppInstanceId: string;
  guestSystemId: string | null;
}
```

这本身没有问题。

但 §6.4 的初始状态已经出现了：

```
Session：disconnected，无绑定
Guest：不存在
```

那么这个 Session 是什么时候创建的？

建议明确：

- M3.0：Fixture 可以确定性初始化 Session 和 Remote App 关联。
- M3.1：正式运行时使用预先建立的 Session 关联，不在连接成功事件中临时猜测 Session。
- Session ID、Remote App instance ID 均由初始化数据或事件提供。
- 同一个 Remote App instance ID 首期只能关联一个 Session。
- Session 引用的 Remote App 必须存在于 Host Context。

这不是要求新增复杂的 Session 管理系统，而是让首次连接成功时的关联对象有确定来源。

### **2.4 生命周期表述有一处需要统一**

§4.4 说 Session 不保存连接状态。

但 §6.4 的表格写：

| 阶段         | Session          |
| ---------- | ---------------- |
| connect    | connecting       |
| succeeded  | connected        |
| failed     | connection-error |
| disconnect | disconnected     |

容易被理解为 Session 自身有一份状态。

建议在 §6.4 表格前加一句：

> 表格中的 Session 状态均指关联 Remote App State 投影出的连接状态，RemoteSessionState 本身不存储该字段。

这样就不会破坏单一权威原则。

裁定：补齐初始化配置和 Session 创建时机后通过

## **三、输入路由：架构正确，但当前还没有完全闭环**

这是本轮最需要认真修订的部分。

### **3.1 三层结构划分正确**

我认可：

```
Studio
  DOM / Renderer Input Adapter
          │
          ▼
Runtime
  Input Router
          │
          ▼
Runtime
  Context Reducer
          │
          ▼
  Host / Guest DesktopContext
```

Studio 负责接收浏览器输入，Runtime 负责判断输入空间和状态归约。

特别是：

**Studio 不应该再维护一份独立的 Pointer Capture 状态。**

浏览器原生 Pointer Capture 可以辅助接收输入，但不能作为程序唯一的捕获状态来源。

### **3.2 PointerCapture 记录捕获目标是正确的**

当前设计：

```
interface PointerCapture {
  context: FocusSpace;
  target: CaptureTarget;
}
```

这是正确的基本形状。

它解决了一个非常重要的问题：

Guest 窗口从 Remote Viewport 内部开始拖动，拖到 Remote 窗口外面后，仍然属于 Guest 的拖动过程。

不能因为鼠标离开 Guest 画面，就把后续 Move 路由回 Host。

不过，需要进一步明确：

- Pointer Down 命中目标后建立捕获。
- Pointer Move 在捕获期间使用捕获上下文和目标。
- Pointer Up 先执行捕获目标的最终操作，再释放捕获。
- Pointer Cancel 取消当前手势，释放捕获，并清理对应交互状态。
- 没有捕获时才重新执行普通命中判断。

这几个动作必须由 Runtime 归约，不允许 Studio 单独清空状态。

### **3.3 输入坐标空间没有定义清楚**

这是一个实际的架构缺口。

目前输入类型：

```
type PointerInput =
  | { type: "pointer-down"; button: "primary" | "secondary"; x: number; y: number }
  | { type: "pointer-move"; x: number; y: number }
  | { type: "pointer-up"; x: number; y: number }
```

问题是：`x/y` 究竟是什么坐标？

可能有三种理解：

1. 浏览器 DOM 的物理屏幕坐标。
2. Host 1920×1080 逻辑画布坐标。
3. Remote Viewport 内部局部坐标。

这三种坐标不能混用。

§9.5 已经写了两层转换顺序，但 §8.5 的标准化输入没有规定输入采用哪一种坐标。

**我的建议：统一规定 Runtime 收到的普通指针动作坐标为 Host 逻辑画布坐标。**

完整流程固定为：

```
DOM clientX / clientY
        │
        ▼
Studio 第一层坐标转换
        │
        ▼
Host 逻辑坐标
        │
        ▼
Runtime Input Router
        │
        ├── Host WM 命中
        │
        └── Remote Window 命中
                 │
                 ▼
          Remote Viewport 局部坐标
                 │
                 ▼
          Guest Viewport Transform
                 │
                 ▼
          Guest 逻辑坐标
```

同时需要补充一个关键问题：

**Runtime 如何获得 Remote Viewport 的几何信息？**

不能只写 RemoteSessionView 提供布局几何，因为 Runtime 的 Input Router 是纯逻辑模块，不应该依赖 React 组件或 DOM 查询。

建议明确：

- Remote Window 几何从 Host WM 状态读取。
- Remote Toolbar 和 Viewport 的布局尺寸由确定性的布局规则派生。
- Remote Viewport 的局部边界由纯逻辑函数计算。
- CSS 实际布局必须与该规则一致。
- Runtime 不读取 DOM，也不直接读取浏览器布局对象。

这样才能保证同一输入动作在 Story 回放时仍然有相同的路由结果。

### **3.4 双击语义仍有重复触发风险**

目前写道：

> 普通按下/释放负责基础指针交互；双击语义由适配层识别并转换成唯一双击动作。

方向正确，但还差一个细节。

浏览器原生双击通常会产生两次按下/释放序列，之后才产生 `dblclick`。

如果 Studio 把这些动作全部发送给 Runtime，那么 Runtime 可能先执行两次普通点击，再执行一次双击。

这就违背了唯一语义。

建议明确：

**适配层必须保证同一次双击不会同时产生重复的普通点击语义和双击语义。**

可以保留按下、移动、释放所需的底层指针交互，但需要规定普通单击动作何时确认、何时抑制，以及双击如何覆盖对应的单击语义。

更简单的首期实现是：

- Pointer Down/Move/Up 负责按下、拖动和释放。
- 双击专门作为语义动作。
- 双击触发的窗口打开等操作只能执行一次。
- Runtime 不通过时间间隔自行判断双击。
- Story 回放直接使用确定性双击事件。

这里不需要设计完整的操作系统双击模拟，只要保证一次物理双击不会重复执行窗口打开、图标启动等业务动作。

### **3.5 右键也需要选择唯一规范化路径**

当前同时存在：

```
{ type: "pointer-down", button: "secondary" }
```

和：

```
{ type: "pointer-context-menu" }
```

但没有规定最终由哪一种进入 Runtime。

建议二选一，避免重复。

我推荐：

- 普通左键：`pointer-down` / `pointer-move` / `pointer-up`。
- 右键菜单：由适配层识别为 `pointer-context-menu` 语义动作。
- Runtime 不再将同一次右键同时处理为普通 secondary down 和 context-menu。
- 如果确实需要 secondary down 参与底层交互，必须规定它不能再次触发菜单语义。

同样，双击与右键都应该有明确的语义入口。

### **3.6 Pointer Cancel 还要明确清理谁的状态**

目前写了：

> 取消当前捕获并释放，清理相关临时交互状态。

建议明确清理范围：

- 取消对应 Context 中正在进行的窗口拖动、图标拖动或任务栏交互。
- 不改变另一 Context 的 WM 状态。
- 不自动改变 focusSpace。
- 不触发 Pointer Up 的正常完成语义。
- 清空 EngineState.pointerCapture。

是否需要恢复被拖动对象的位置，应根据现有 WM 拖动状态机的语义确定，不建议在 M3 另造一套回滚规则。

裁定：需要补充坐标契约和手势唯一语义后通过

## **四、事件寻址：应用实例寻址通过，桌面级寻址尚未闭环**

### **4.1 应用实例 target 命名空间基本正确**

我认可：

```
ai1
host:ai1
guest:xp-01:notepad-1
```

其中：

- 旧格式默认 Host。
- `host:` 显式指定 Host。
- `guest:` 必须提供 Guest ID 和 App Instance ID。
- 不存在的 Guest 或实例必须拒绝。
- 不允许根据当前 focusSpace 猜测目标。

这是 M4 正式升级事件作用域 Schema 前可接受的过渡方案。

### **4.2 保留前缀与旧 Host 兼容需要一个验证条件**

你规定 ID 不允许包含 `:`，并把 `guest:` 设为保留前缀。

但还需要确认 M1/M2 现有实例 ID 是否已经满足这个规则。

因为：

```
guest:xp-01:notepad-1
```

如果原来存在某个合法 Host 实例 ID 恰好以 `guest:` 开头，就会产生旧格式与新格式冲突。

建议 Gate C 增加一个前置检查：

1. 扫描现有 Story 样例和所有现有 App Instance ID。
2. 确认现有 Host target 不包含保留命名空间前缀。
3. 确认现有 ID 不含冒号。
4. 如果发现冲突，必须在迁移方案中显式处理，不能静默改变旧 target 的解释方式。

另外，`host:` 本身也应该作为保留前缀。

### **4.3 桌面级事件缺少明确寻址语法**

这是一个比表面更重要的问题。

§7.2 说：

> 桌面级事件由 M3 聚合 Runtime 根据事件类型和明确上下文处理。

但当前 §7.1 只定义了应用实例 target：

```
ai1
host:ai1
guest:xp-01:notepad-1
```

如果以后出现：

- Guest 桌面图标操作；
- Guest 任务栏操作；
- Guest 桌面级事件；

当前方案没有规定如何指定目标 Context。

M3 不需要马上增加 M4 的正式作用域 Schema，但必须有一个临时确定性寻址办法。

建议二选一：

**方案 A：扩展 M3 临时命名空间**

```
host:desktop
guest:xp-01:desktop
```

桌面级事件和应用实例事件使用不同目标类别，由 Runtime 解析。

**方案 B：明确 M3 不允许通过 StoryEvent 驱动 Guest 桌面级事件**

所有桌面级交互只通过标准化输入动作进入 Runtime，StoryEvent 暂时只支持应用实例。

我更倾向于方案 A，因为它与未来 M4 作用域升级的方向更容易衔接。

但不管选哪一种，都不能留下“根据事件类型自己推断 Context”的模糊空间。

裁定：补充桌面级寻址规则后通过

## **五、坐标变换：数学设计通过，建议补充数值边界**

### **5.1 fit / fill / actual 公式正确**

当前公式没有问题：

\\[ s\_{\text{fit}}=\min(V_w/G_w,V_h/G_h) \\]

\\[ s\_{\text{fill}}=\max(V_w/G_w,V_h/G_h) \\]

\\[ s\_{\text{actual}}=1 \\]

居中偏移：

\\[ o_x=(V_w-G_ws)/2 \\]

\\[ o_y=(V_h-G_hs)/2 \\]

反向转换：

\\[ x_g=(x_v-o_x)/s \\]

\\[ y_g=(y_v-o_y)/s \\]

三种模式的含义也正确：

| 模式     | 行为                 |
| ------ | ------------------ |
| fit    | 完整显示 Guest，保留黑边    |
| fill   | 铺满视口，允许裁剪          |
| actual | 1:1 显示，左上对齐，超出部分裁剪 |

### **5.2 有效区域判断正确**

使用 Guest 图像矩形与 Viewport 矩形的交集是正确做法。

尤其是：

- fit 黑边拒绝。
- fill 被裁掉的 Guest 区域不允许点击。
- actual 图像以外区域拒绝。
- 普通 Pointer Down 不得把黑边点击夹取到 Guest 边缘。
- 捕获期间允许坐标超界，不能中断拖动。

这些规则应该保留。

### **5.3 建议增加三个数值约束**

目前只检查输入尺寸正数且有限。

建议增加：

1. Guest 分辨率必须为正整数，且在安全整数范围内。
2. 计算得到的 `scale` 必须为正数且有限。
3. `offsetX/offsetY` 必须为有限数值；如果计算结果溢出，拒绝变换。

另外，`viewportWidth/Height` 可以允许有限正小数，因为它们可能来自逻辑布局尺寸，不必强制整数。

### **5.4 明确 Guest 坐标是否允许小数**

坐标转换后可能得到：

```
x = 126.42
y = 315.87
```

需要规定：

- 是将小数坐标直接交给 WM Hit Test；
- 还是统一取整后再交给 WM。

我建议首期保留浮点坐标，命中判断使用统一的半开区间，不要在不同组件中各自 `Math.round()`。

如果未来需要整数像素定位，再统一定义转换规则。

裁定：主体通过，补充数值边界即可

## **六、PreviewState：通过**

§10.4 的设计我认可。

尤其是：

- Preview 和 Engine 使用相同的聚合状态形状。
- 两者拥有独立的 `focusSpace`。
- 两者拥有独立的 `pointerCapture`。
- Host 与 Guest 的状态表独立。
- 两个 Guest 之间也不共享可变引用。
- Definition 可以共享。
- AppInstanceState 不共享。
- Preview 与 Engine 最终调用相同的纯逻辑 Reducer。

这一点非常重要。

之前 M2.2 的通用 Preview Command 已经建立了本地预览状态归约链路，M3 不应该重新发明一套 Preview 交互架构。

需要强调：**同一套 Reducer 不代表同一个 State 对象。**

这一点方案已经写清楚，无需再改。

## **七、子阶段与测试：划分合理，验收标准需要稍微收紧**

### **7.1 M3.0–M3.5 的阶段划分通过**

1. **M3.0 — Multi-System Runtime Foundation**

   聚合状态、Context、Registry、Guest Fixture、target 解析。
2. **M3.1 — Remote Session Lifecycle**

   连接成功、失败、断开、重连、Guest 保留恢复。
3. **M3.2 — Guest Viewport Transform**

   第二层坐标变换、有效区域与边界。
4. **M3.3 — Pointer Routing**

   鼠标命中、焦点、拖动、捕获、双击、右键。
5. **M3.4 — Keyboard Routing**

   键盘焦点、快捷键、文本输入。
6. **M3.5 — Single Session Integrated Demo**

   单会话端到端运行与隔离验收。

这个顺序合理。

特别是把 Pointer 和 Keyboard 分开验收，我赞成。鼠标路由有坐标、命中和捕获三个复杂因素，键盘路由主要依赖 focusSpace，不应该混在一个阶段里难以定位问题。

### **7.2 测试覆盖已经比较充分**

目前 A–M 和测试分组覆盖了绝大多数关键风险。

我建议再增加以下测试：

| 新增测试 | 需要验证的内容                                         |
| ---- | ----------------------------------------------- |
| N    | Desktop Icon 捕获目标能正确建立、移动、释放                    |
| O    | 一次双击不会执行两次普通启动逻辑                                |
| P    | 一次右键不会同时触发 secondary down 和 context-menu 两套菜单逻辑 |
| Q    | 非法 Guest 初始化配置不能产生部分 Guest 或部分 Session 绑定       |
| R    | Remote Viewport 布局尺寸变化后，Runtime 派生几何与渲染布局一致     |
| S    | 旧 Host target 与保留命名空间前缀之间不存在歧义                  |

其中 R 特别值得重视：纯函数坐标测试全部通过，并不代表 React 实际布局与 Runtime 计算的 Viewport 一致。

### **7.3 244 passed 基线必须继续保护**

这一点没有异议。

M3 每个子阶段都必须保证：

- 原有 244 passed 全部保留。
- 不删旧测试、不跳过旧测试、不降低旧断言。
- 新增测试单独统计。
- Gate D 同时验证 typecheck、lint、test、build。
- Electron 实跑不能只用 SSR 测试代替。

# **八、最终修订清单：round2.2**

我建议不再要求执行体大范围重写方案，只做以下针对性修订。

**必须修改的 6 项**

完成这些内容后再进行最终冻结复核。

**1. §4.1 CaptureTarget**

增加 `desktop-icon` 捕获类型，明确桌面空白、图标、窗口和任务栏的目标语义。

**2. §6.2 / §6.5 / §6.4**

补齐 Guest 的 `osType`、`resolution` 初始化配置来源；明确 Session 创建时机、关联数据来源；统一生命周期表中 Session 状态是 Remote App State 的派生投影。

**3. §8.1 / §8.2 / §8.5 / §9.5**

明确标准化指针动作的坐标一律为 Host 逻辑坐标；规定 Runtime 如何从 WM 几何和确定性布局规则派生 Remote Viewport 边界；Studio 不得将 DOM 布局对象传入 EngineState。

**4. §8.4 / §8.5**

补齐 Pointer Cancel 清理范围；明确一次双击不重复执行普通点击业务语义；明确右键只允许一条规范化菜单触发路径。

**5. §7.1 / §7.2**

明确桌面级 StoryEvent 的寻址方式，或明确 M3 首期不允许 StoryEvent 驱动桌面级操作；检查旧 Host ID 是否与保留前缀冲突。

**6. §9.4 / §13.1 / §13.2**

增加 Guest 分辨率整数校验、变换结果有限值校验、小数坐标策略，以及 N–S 六项新增测试。

## **九、哪些内容不需要再改**

为了避免架构评审不断扩散，我也明确列出本轮已经认可、无需反复讨论的内容：

| 项目                                | 裁定        |
| --------------------------------- | --------- |
| EngineState 聚合结构                  | 保留        |
| DesktopContext 同形状设计              | 保留        |
| GuestSystemState Record key 唯一 ID | 保留        |
| 单份 AppRegistry                    | 保留        |
| 系统级 App allowlist                 | 保留        |
| Remote App 连接状态单一权威               | 保留        |
| Session 仅保存关联引用                   | 保留        |
| disconnect 保留 Guest               | 保留        |
| Guest 创建归 Engine 聚合归约层            | 保留        |
| M3 target 临时命名空间                  | 保留        |
| Runtime Input Router              | 保留        |
| Runtime PointerCapture            | 保留        |
| 双层坐标变换                            | 保留        |
| HostStage / GuestStage 分离         | 保留        |
| Preview / Engine 深层隔离             | 保留        |
| M3.0–M3.5 阶段拆分                    | 保留        |
| M4 正式事件作用域 Schema 改造              | 继续留在 M4   |
| M2.3 XP 正式视觉 Token                | 继续留在 M2.3 |

## **十、最终裁定与后续流程**

# **架构主体通过**

**当前状态：round2.1 有条件通过，等待 round2.2 修订。**

- 不需要重新设计 M3。
- 不需要回退 M1 或 M2。
- 不需要重开 M2.2。
- 不需要增加 M3.6 等额外阶段。
- 不允许现在开始编码。
- 不改变现有 244 passed 测试基线。

后续建议严格按以下顺序执行：

1. 执行体根据上述六项清单形成完整的 **M3 Gate B round2.2 方案**。
2. 我复核 round2.2，只检查本轮六项修订是否落地，以及有没有引入新的结构冲突。
3. 通过后，正式冻结 Gate B。
4. 再编写 M3 Gate C 分阶段实施任务书，先 M3.0，逐阶段授权、逐阶段验收。
5. 不允许执行体因为方案通过，就一次性实现 M3.0–M3.5。

**我认为目前最值得守住的原则是：M3 要把双系统从视觉嵌套推进到真正的运行时隔离，但不能为了实现隔离而复制第二套桌面运行时。** 现在这份方案已经抓住了正确方向，round2.2 只需要把最后几个输入与生命周期契约补严即可。

本轮评审依据你提供的完整方案文本进行，没有独立运行源码或检查实际文件。
