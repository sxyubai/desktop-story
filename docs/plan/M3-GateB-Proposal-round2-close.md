# M3 Gate B round2 复核收口 close 稿

> 会话：查看视频链接 (6)；URL https://chatgpt.com/c/6b21e3b8-8a9c-83e9-b76-8440206274a3
> 发出稿：M3-GateB-Proposal-round2.md（19828 字符）；草案本体：M3-GateB-Proposal.md
> 复核对象：按 round1 十条修订重写的完整 Gate B round2 方案。
> 收口结论（GPT 原文末尾）：**round2 主体通过，按上述清单修订为 round2.1；本轮不授权编码，round2.1 复核通过后正式冻结 Gate B，再编写 Gate C 任务书。**

## GPT 复核原文（未改写）


M3 Gate B round2 架构复核结论
有条件通过，暂不正式冻结
这版相较 round1 已经有实质性进步。最重要的几项架构决策现在基本统一了：
- EngineState 采用单一聚合结构，不保留两套并行正式 Runtime。
- Host / Guest 复用同一套 WM、Desktop Runtime、App Runtime，但各自拥有独立上下文状态。
- AppRegistry 共享 Definition，App State 按上下文隔离。
- Remote Session 只保存关联引用，不持有 Guest 业务状态。
- Remote App 继续作为连接状态和缩放模式的权威来源。
- disconnect 保留 Guest 及其绑定关系。
- Guest 坐标变换采用纯函数派生，明确拒绝 fit 黑边点击。
- Story target 引入 M3 临时命名空间，M4 再正式升级事件作用域。
- M3.0–M3.5 的阶段顺序合理，先建立多上下文和生命周期，再完成鼠标、键盘路由。
我的判断是：主体架构已经成立，不需要推翻重写。 但目前还有四处必须修订的契约缺口，以及几项需要写清楚的边界。它们不是视觉或实现细节，而是会影响状态完整性、确定性回放和运行时行为的内容。因此本轮不建议直接冻结 Gate B，也不授权编码。

下面按关键问题展开。
一、必须修订的四个问题
1. Pointer Capture 声明了要序列化，却没有进入 EngineState
这是目前最明确的结构遗漏。

§8.4 定义了：
interface PointerCapture {
  kind: "host" | "guest";
  guestSystemId?: string;
  targetWindowId: string | null;
}


并且明确说捕获状态可序列化。但 §4.4 的 EngineState 没有 pointerCapture 字段。

这会导致一个问题：Input Router 虽然知道应该锁定输入空间，但 Runtime State 无法完整表达当前捕获状态。尤其在剧情回放、状态快照、seek 或状态序列化时，无法仅凭 EngineState 还原捕获期间的路由行为。

裁定：Pointer Capture 必须成为聚合 EngineState 的正式字段。

建议修订为：
interface PointerCapture {
  context: FocusSpace;
  target: {
    kind: "window" | "desktop" | "taskbar";
    id: string | null;
  };
}

interface EngineState {
  host: DesktopContext;
  guestSystems: Record<string, GuestSystemState>;
  remoteSessions: Record<string, RemoteSessionState>;
  focusSpace: FocusSpace;
  pointerCapture: PointerCapture | null;
}


这里有两个调整：
- 捕获空间使用完整的 FocusSpace，避免 kind 和 guestSystemId 两套字段表达同一概念。
- 捕获目标不能只有 targetWindowId。桌面空白区域、任务栏、桌面图标也可能成为按下和拖动的目标，需要能够区分。
另外，必须明确 Pointer Capture 的状态转移：
输入动作	捕获状态
Pointer Down，命中可捕获目标	建立捕获
Pointer Move，存在捕获	始终路由到捕获空间
Pointer Up，存在捕获	先路由，再释放
Pointer Cancel	取消当前捕获并释放
无捕获时 Pointer Move	正常命中判定
补充要求： Pointer Capture 的建立、释放必须发生在确定性 Runtime 归约中，不能只保存在 React useRef 或浏览器 DOM Pointer Capture 中。

浏览器原生 Pointer Capture 可以作为防止 DOM 丢失输入的辅助机制，但它不能代替 Runtime 的逻辑捕获状态。

同时增加 pointer-cancel 标准化动作，避免浏览器失焦、指针取消等情况造成捕获状态永久残留。
2. Remote Session 首次绑定 Guest 的确定性来源没有定义完整
§6.2 的描述是：
remote-session.connected → Engine Reducer → 检查 guestSystemId → Guest 不存在则创建，存在则恢复。

但 §4.3 中：
interface RemoteSessionState {
  id: string;
  remoteAppInstanceId: string;
  guestSystemId: string | null;
}


初始时 guestSystemId 为 null。

这里缺少一个关键问题：

第一次连接成功时，Engine Reducer 从哪里得到应该创建哪个 Guest？

如果靠当前 Remote App 状态、Renderer 临时变量或某种隐式默认值推断，就会破坏确定性。

建议明确规定：
- 首次连接成功事件必须显式携带 guestSystemId。
- 已绑定 Session 重连时，必须使用原有 guestSystemId。
- 不允许重连事件随意更换 Guest ID。
- Guest ID 由 Story 预编排或确定性初始化数据提供，Reducer 不生成 ID。
- Guest 不存在时，按确定性初始化函数创建；已存在时恢复原状态。
- 首次连接失败不创建 Guest。
- 已绑定 Session 在重连失败时保留原绑定关系。
例如：
interface RemoteSessionConnectedPayload {
  sessionId: string;
  guestSystemId: string;
}


这只是说明所需信息，不代表必须采用这个最终类型名称。

还要注意：RemoteSessionState 不保存 status，所以 §6.1 表中的 connected / connecting / disconnected 应明确注明是由关联 Remote App State 投影出的状态，不是 Session 自己持有的状态。
3. Remote App 连接状态与 Engine 生命周期事件之间需要一个明确的原子归约契约
这是第二个与生命周期有关的问题。

M2.2.0 已冻结 Remote App 的连接状态机和命令语义。现在 M3 又增加了 Engine 层 Guest 创建、Session 绑定。

必须明确两者的关系，不能让它们各自维护一份连接状态。

我建议采用以下权威关系：
Remote App State
连接状态唯一权威
disconnected / connecting / connected / connection-error

Engine 聚合归约层

监听明确的连接成功归约结果，执行 Guest 创建或恢复、Session 绑定。

RemoteSessionState

只记录 Remote App 与 Guest 的关联引用，不独立保存连接状态。

但方案还必须补充两个细节：
1. Guest 创建、Session 绑定与 Remote App 进入 connected，必须是一个逻辑上的原子归约结果。不能出现 Remote App 已 connected，但 Guest 创建失败、Session 却已经绑定的半完成状态。
2. 如果连接成功事件缺少 Guest ID、Session 不存在、Remote App 不存在或关联不匹配，必须明确拒绝整个归约，不能留下部分状态变化。
建议把 remote-session.connected 的职责定义为 Engine 层协调事件，或者定义为现有 Remote App 成功事件在聚合归约层的确定性后续处理。二者选一种，不要同时建立两套成功事件来源。

我倾向于：保留 M2 Remote App 既有连接命令与状态语义，由 M3 聚合归约层统一协调成功后的 Guest 绑定。 这样对 M2 冻结契约的扰动最小。
4. 标准化输入动作还没有定义完整的点击语义
§8.5 已经区分了双击和右键，这是正确方向。但现在还存在三个边界问题。

第一，双击动作与普通 Pointer Down / Up 的关系不清楚。

浏览器双击一般包含两次按下、两次释放，以及双击语义。如果适配层既提交普通点击动作，又额外提交 pointer-double-click，可能出现双重触发。

建议明确：
- 普通按下和释放负责基础指针交互。
- 双击语义由适配层根据浏览器事件序列识别，并转换成唯一的双击动作。
- 双击动作不得再次模拟第二次普通点击。
- Story 回放直接记录确定性的双击语义事件。
- 同一输入序列只允许产生一次对应的双击语义。
第二，右键动作需要唯一规范。

当前允许：
{ type: "pointer-down", button: "secondary" }


以及：
{ type: "pointer-context-menu" }


两者可能表达同一次用户操作。

建议规定：pointer-down secondary 是底层物理输入；pointer-context-menu 是经过适配后的语义动作。Runtime 只处理明确的一条规范化路径，不允许同一次右键同时触发两次菜单逻辑。

第三，缺少捕获取消动作。

建议加入：
{ type: "pointer-cancel" }


当浏览器取消指针操作或输入适配层明确中止当前手势时，Runtime 释放捕获并清理相关临时交互状态。

这三项与第 1 条的 Pointer Capture 状态共同修订。
二、还需要补充的架构契约
这些问题没有前面四项严重，但如果不写清楚，Gate C 执行时容易出现不同理解。
5. target 命名空间需要正式定义解析语法和冲突规则
目前方案定义：
host:<instanceId>
guest:<guestSystemId>:<instanceId>


方向正确，但还没有定义 ID 本身能否包含冒号，以及旧 Host target 与新 host: 前缀如何区分。

建议增加以下规则：
输入形式	解析规则
ai1	旧格式，解析为 Host 实例
host:ai1	显式 Host 实例
guest:xp-01:notepad-1	Guest xp-01 中的实例
格式错误的 guest:	拒绝
Guest 不存在	拒绝
实例不存在	拒绝
并增加：
- M3 命名空间中的 ID 禁止包含 :，或者定义明确的转义规则。首期我建议直接禁止。
- guest: 是保留前缀。
- 不允许用当前 focusSpace 补全缺失的 Guest ID。
- 旧 Host target 必须保持原来的解析行为。
- 不存在目标时，Runtime 必须产生明确的拒绝结果或诊断信息，不能默默把事件应用到 Host。
还有一个边界：方案需要明确 target 命名空间适用于哪些事件。建议明确区分：
- 应用实例事件：按 Host / Guest 命名空间解析。
- 桌面级事件：由 M3 聚合 Runtime 根据事件类型和明确上下文处理。
- M4 正式事件作用域 Schema 改造之前，不允许把缺失的上下文信息交给 focusSpace 猜测。
6. Guest 坐标变换的公式正确，但偏移定义需要统一
你给出的 fit / fill / actual 公式是正确的。

不过 ViewportTransform.offsetX / offsetY 尚未明确是相对于 Remote Viewport，还是相对于 Remote Window。

建议统一：
- ViewportBounds.x/y：Remote Window 内 Guest Viewport 左上角位置。
- viewportToGuest() 的输入：相对于 Guest Viewport 左上角的局部坐标。
- ViewportTransform.offsetX/offsetY：Guest 图像左上角相对于 Guest Viewport 左上角的偏移。
- viewportToGuest() 不再接收 Remote Window 的坐标。
这样可以避免工具栏偏移被重复扣除。

建议写清楚几何公式：
\[
s_{\mathrm{fit}}=\min(V_w/G_w,\ V_h/G_h)
\]

\[
s_{\mathrm{fill}}=\max(V_w/G_w,\ V_h/G_h)
\]

对于 fit 和 fill，图像居中：
\[
o_x=(V_w-G_ws)/2
\]

\[
o_y=(V_h-G_hs)/2
\]

actual 模式：
\[
s=1,\quad o_x=0,\quad o_y=0
\]

其中 fill 可能产生负偏移，表示图像超出视口并被裁剪。

有效区域判断应以变换后的 Guest 图像矩形与 Viewport 矩形的交集为准。
- fit：留边点击拒绝。
- fill：视口内被图像覆盖的区域有效，超出 Guest 图像的区域拒绝。
- actual：Guest 图像以左上角对齐，图像以外的空白区域拒绝。
- 所有判断采用半开区间。
- Pointer Capture 期间允许坐标超出有效区域，但不能把超界坐标错误夹取成边缘点击。
这样 fit / fill / actual 三种模式的边界语义就完全一致了。
7. Pointer Capture 需要明确锁定的是“输入空间”，而不只是窗口
当前方案已经提出空间锁定，但捕获对象的语义还不够完整。

例如：
- Guest 窗口拖动。
- Guest 桌面图标拖动。
- Guest 桌面空白区域按下。
- Guest 任务栏操作。
这些都可能需要在按下期间保持原空间。

建议明确：

Pointer Capture 锁定的是输入上下文及交互目标，不是只锁定某个 WM 窗口。

另外要规定：Pointer Down 命中 Remote 工具栏时，捕获属于 Host；命中 Remote Viewport 内有效 Guest 图像时，捕获属于 Guest。

这样就不会出现拖动过程中因为鼠标跨过工具栏边界而改变输入空间的问题。
8. PreviewState 和 EngineState 的隔离，还需要补上捕获状态和 Registry 依赖
§10.4 的深拷贝原则是正确的，但建议补充：
- PreviewState 也必须具有独立的 focusSpace 和 pointerCapture。
- Preview 与 Engine 可以共享 AppRegistry 中的 Definition，但不能共享 AppInstanceState。
- Preview 的命令归约和 Engine 的 Story 事件归约必须最终进入相同的纯逻辑 Reducer。
- Preview 不能通过调用 Engine 的状态对象实现交互。
- Preview 的初始化、重置、Guest 创建均不得污染 Engine。
尤其注意：Definition 共享不等于实例上下文共享。

这一点需要落实到测试，而不仅仅写在架构说明里。
三、逐项检查其余架构决策
检查项	结论	说明
DesktopContext 结构	通过	Host / Guest 同形状，WM activeId 是桌面活动窗口权威
GuestSystemState	通过	分辨率归 Guest，不归 Session
RemoteSessionState	通过	只保留关联引用，不重复保存连接状态
EngineState 聚合迁移	通过	不保留双正式 Runtime，入口适配旧结构
Registry	通过	单份 Definition 注册表，实例状态独立
Guest allowlist	通过	应用可用性由系统级策略控制
disconnect / reconnect	需补充	必须明确首次绑定 ID 来源及原子归约
Story target	需补充	需要命名空间语法、保留前缀和拒绝策略
Pointer Capture	必须修订	当前没有进入 EngineState
标准化输入	需补充	双击、右键、取消动作需要唯一语义
第二层坐标变换	通过	公式正确，需统一偏移坐标系
GuestStage 组件树	通过	视觉层与 Runtime 职责分离
Preview 深层隔离	通过	需把 focusSpace / pointerCapture 纳入
M3.0–M3.5 拆分	通过	顺序合理
M4 事件 Schema 边界	通过	M3 临时命名空间，M4 正式升级
对 M3 子阶段的额外建议
我认可 M3.0–M3.5 的六阶段拆分，不建议再拆得更碎。

不过 M3.0 和 M3.1 的验收标准需要进一步区分：
- M3.0：允许通过测试 Fixture 确定性创建 Guest，重点验证多上下文聚合、同一 Registry、命名空间解析和隔离。
- M3.1：正式接入 Remote App 连接状态与 Session 生命周期，验证首次创建、失败、断开、重连和恢复。
这样 M3.0 不会因为尚未接入完整 Remote 生命周期而被迫提前实现 M3.1 的职责。
四、测试验收还需要增加的内容
当前测试计划方向正确，244 passed 基线也应继续完整保留。但我建议在现有 §13.1、§13.2 基础上增加以下测试。
1. 聚合状态与所有权测试
- GuestSystemState.id 与 guestSystems Record key 不一致时拒绝。
- Session 引用不存在的 Remote App 时拒绝。
- Session 引用不存在的 Guest 时拒绝，除非正在执行明确的首次创建流程。
- 同一个 Remote App 不得被意外绑定到两个 Session。
- Guest 创建失败时，不得留下半完成的 Session 绑定。
- Remote App 进入 connected 与 Guest 绑定必须原子成功或原子失败。
特别指出一个小问题：目前 GuestSystemState 同时有 id 字段和 Record key。两者如果都能独立修改，就不是真正的单一权威。

建议二选一：
- 去掉 id，以 Record key 为唯一 ID；
- 或者保留 id，但强制校验其始终与 Record key 一致，禁止单独修改。
我更倾向第一种。
2. 生命周期测试
新增：
- 首次连接成功，显式提供 Guest ID，创建 Guest。
- 首次连接失败，不创建 Guest。
- 已绑定 Guest 的重连失败，原绑定不丢失。
- 已绑定 Guest 的重连成功，恢复原状态而不是重新初始化。
- 连接成功事件重复提交，不重复创建 Guest。
- 已连接状态下非法再次成功，不改变原状态。
- Remote App 与 Session 关联不匹配时，拒绝连接成功归约。
3. 坐标变换测试
必须覆盖：
模式	测试
fit	居中留边、四边边界、黑边拒绝
fill	负偏移、裁剪区域、有效区域边界
actual	左上对齐、超出视口裁剪、Guest 图像外拒绝
全部模式	Guest 坐标往返、零尺寸或非法尺寸拒绝、尺寸变化后 Guest 分辨率不变
特别补充：viewportWidth、viewportHeight、Guest resolution 必须有正数和有限数值校验，避免零尺寸、负数、NaN 或 Infinity 进入坐标变换。
4. 输入路由测试
在原来的 A–F 六个案例基础上增加：
- Pointer Capture 建立后，Host 窗口几何变化不会导致输入空间错误切换。
- Pointer Up 在 Remote Viewport 外发生，仍释放原 Guest 捕获。
- Pointer Cancel 能清理捕获。
- Guest 桌面图标拖动不依赖窗口 ID。
- Guest 任务栏点击不触发 Host 任务栏。
- 双击不重复执行普通点击语义。
- 右键只触发一次上下文菜单语义。
- 无效 Guest 目标不回退到 Host。
- 捕获状态 JSON 序列化后能够完整恢复。
5. 命名空间测试
新增：
- 旧 Host target 解析不变。
- host: 显式格式正确解析。
- Guest ID 与 App Instance ID 分别正确解析。
- 格式错误的 Guest target 拒绝。
- 冒号等保留字符的处理符合明确语法。
- Host 与 Guest 存在同名 App Instance ID 时不会串扰。
- focusSpace 切换不影响 Story target 解析结果。
五、文件落点需要做一处调整
§11 对文件落点的划分基本正确，但 Input Router 的位置需要明确，否则后面容易把纯逻辑放进 React 项目。

建议正式确定为：
位置	职责
packages/story-runtime	EngineState 聚合、Context 路由、Pointer Capture 状态、生命周期协调、target 解析、纯输入归约
packages/desktop-runtime	现有 DesktopState 和桌面基础能力，必要时增加 Context 相关类型出口
packages/app-runtime	AppRegistry、Definition、系统级 allowlist
apps/studio/src	DOM 输入适配、坐标采集、HostStage / GuestStage、RemoteSessionView、输入事件提交
纯逻辑坐标模块	Guest Viewport Transform 与边界判定，建议放在 story-runtime 或明确的纯逻辑包内
这里最重要的是：

DOM 输入适配属于 Studio；输入空间判定、捕获状态归约和上下文分发属于 Runtime。

不要让 Studio 的 Input Router 自己保存一份捕获状态，再让 Runtime 保存另一份。两份状态迟早会出现不一致。
六、最终冻结前需要执行体修订的清单
我建议这次不再要求执行体重写整份方案。round2 的整体结构和主要章节已经足够完整，只需针对上述裁定进行一次小范围修订。
Gate B round2 → round2.1 必改项

以下项目全部落实后，再进行最终冻结确认。
修订核对

0/12

[ ] EngineState 增加 pointerCapture: PointerCapture | null
[ ] PointerCapture 支持 window / desktop / taskbar 等捕获目标
[ ] 标准化输入增加 pointer-cancel，并明确捕获建立、释放和取消语义
[ ] 明确首次连接成功时 guestSystemId 的确定性来源
[ ] 明确 Remote App 状态与 Guest 创建、Session 绑定的原子归约关系
[ ] 明确重连失败保留原 Guest 绑定，重复成功事件的处理规则
[ ] 明确 target 命名空间语法、保留前缀、旧 Host 兼容及拒绝策略
[ ] 统一 ViewportTransform 的偏移坐标系和 fit/fill/actual 有效区域
[ ] 明确双击与普通点击、右键与 context-menu 的唯一语义
[ ] PreviewState 纳入独立 focusSpace 和 pointerCapture
[ ] 明确 Input Router 纯逻辑位于 Runtime，DOM 适配位于 Studio
[ ] 补齐新增状态、生命周期、坐标和输入路由测试

七、最终技术裁定
架构方向认可
Gate B 尚未冻结
已经认可的部分
- 单 Engine、多 DesktopContext 的聚合架构。
- 同一套 WM / Desktop Runtime / App Runtime。
- 单份 Registry、独立 App State。
- Remote App 状态权威、Session 引用 Guest。
- disconnect 保留 Guest，重连恢复。
- 双层坐标变换。
- Host / Guest 输入空间隔离。
- M3 临时 target 命名空间。
- M3.0–M3.5 阶段拆分。
冻结前置条件
1. 修复 Pointer Capture 未进入 EngineState 的结构缺口。
2. 补全首次 Guest 绑定和连接成功的原子归约规则。
3. 固化输入动作的唯一语义和捕获取消规则。
4. 固化 target 解析、坐标边界和 Preview 隔离契约。

我对下一阶段的建议
round2.1 修订完成后，Gate B 就不需要再进行大规模架构讨论。只需逐项核对本轮必改项，并确认没有破坏 M1/M2 冻结契约，即可正式冻结。

之后进入 Gate C，我建议采取每个子阶段一份独立实施任务书、一次交付、一次验收的方式：
- M3.0 先只做多上下文 Runtime Foundation。
- M3.1 再接入 Remote Session 生命周期。
- 后续才开放坐标变换和真实输入路由。
不要让执行体在 M3.0 阶段顺手把 GuestStage、完整鼠标路由和键盘路由全部做进去，否则会失去阶段验收的意义。

最后一个重要提醒： M3 的目标是模拟两台电脑之间的远程交互，不是让 Remote Control App 变成 Guest 的容器。Host、Remote Session、Guest 三者必须一直保持现在定义的所有权关系。后续即使 M5 做确定性视频渲染，也应沿用这个边界。

本轮评审依据你提供的完整方案文字，属于架构契约评审，并非对工程源码的独立审计。当前测试基线仍以报告中的 15 文件 / 244 passed 为准。

最终结论：round2 主体通过，按上述清单修订为 round2.1；本轮不授权编码，round2.1 复核通过后正式冻结 Gate B，再编写 Gate C 任务书。
