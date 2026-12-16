M3 Gate B round2.2 架构复核结论
主体通过，暂不冻结
暂不授权编码

我的结论：round2.2 已经基本解决 round2.1 的六项必改问题，整体架构方向正确，状态所有权、Session 生命周期、双层坐标系和命名空间设计均已达到可以进入最终收口的程度。

但我不建议现在直接冻结 Gate B。完整方案中仍存在几处契约没有完全闭合的问题，其中部分是章节之间的表述冲突，部分会直接影响 Gate C 的实现正确性。

本轮不需要重新设计 M3，也不需要推翻已经通过的部分。建议只做一轮 round2.3 小范围修订，解决下面五项问题，再进行最终冻结复核。
一、round2.1 六项必改复核
原必改项	round2.2 落实情况	结论
1. 增加 desktop-icon 捕获目标	§4.1 已增加并定义语义	通过
2. Guest 初始化与 Session 生命周期	§6.2–§6.7 已补齐	通过
3. Host 逻辑坐标与 Runtime 几何派生	§8.1–§8.3、§9.5 已补齐	有一处冲突
4. Cancel、双击、右键语义	§8.5、§8.6 已补充	仍需闭合
5. 桌面级命名空间与兼容性	§7.1–§7.3 已落实	缺少一个保留规则
6. 数值边界与 N–S 测试	§9.4、§13.1、§13.2 已补齐	通过
六项原始修改总体达标。下面的问题不是要求重新完成六项修改，而是对修订后完整方案进行一致性检查时发现的剩余缺口。
二、必须修订的五项问题
1. §6.5：连接成功的原子归约还缺少明确的执行顺序
必须修改
这是我认为最重要的一项。

方案目前同时规定：
- Remote App State 是连接状态唯一权威。
- 保留 M2 既有连接命令和状态语义。
- Engine 聚合归约层协调 Guest 创建和 Session 绑定。
- Remote App connected、Guest 创建/恢复、Session 绑定必须原子成功或原子失败。
这些原则本身没有问题，但执行顺序还不够明确。

例如：
1. Remote App 收到 connect-succeeded。
2. Remote App Reducer 将状态修改为 connected。
3. Engine 聚合层发现 Guest 初始化配置非法。
4. Guest 创建失败。
此时就会出现 Remote App 已 connected，但 Guest 不存在、Session 未绑定的半完成状态，恰好违反 §6.5。

建议明确采用事务式聚合归约：
function reduceConnectSucceeded(
  state: EngineState,
  event: ConnectSucceededEvent
): EngineState {
  // 1. 检查 Session 是否存在
  // 2. 检查 Remote App 是否存在
  // 3. 检查 Remote App 与 Session 的关联
  // 4. 检查 Guest ID 和初始化配置
  // 5. 检查当前 Remote App 状态是否允许 succeeded
  // 6. 计算 Remote App 新状态
  // 7. 计算 Guest 创建或恢复结果
  // 8. 计算 Session 绑定结果

  // 所有检查与计算成功后，统一提交新 EngineState。
  // 任一环节失败，返回原 EngineState。
}


这里的代码只是表达契约，不要求照抄实现。

需要明确三个细节：
- 不能先提交 Remote App 的 connected 状态，再执行 Guest 创建。
- 所有前置检查必须针对原始 State 完成，不能在中途留下可观察的部分修改。
- 失败诊断可以由归约调用方或独立诊断机制提供，但不能为了记录错误而破坏原子性。
另外，M2 的 Remote App Reducer 和 M3 的聚合归约层之间必须有一个明确的组合关系：可以复用原 Reducer 的纯逻辑，但最终提交必须由聚合归约层统一完成。

这样既不改变 M2.2.0 的四态状态机语义，也能保证 M3 的原子性。
2. §8.3 / §8.2 / §9.1：Remote Viewport 几何的所有权表述不一致
必须修改
§8.2 已经明确：
- Remote Window 几何来自 Host WM。
- Toolbar 和 Viewport 尺寸由确定性布局规则派生。
- Runtime 不读取 DOM。
- CSS 必须与 Runtime 的确定性布局规则一致。
这部分正确。

但 §8.3 又写：
RemoteSessionView：提供 Remote 工具栏、视口等布局几何。

这句话容易被理解为：RemoteSessionView 计算或提供实际布局尺寸，然后 Runtime 使用这些尺寸进行路由。

这与 §8.2 的 Runtime 自主派生规则存在冲突。

建议修改为：
模块	职责
HostStage	提供 Host 逻辑画布输入入口
Host WM Hit Test	判断 Host 顶层窗口
RemoteSessionView	根据确定性布局函数的结果渲染 Toolbar 和 Viewport
Input Router	使用同一纯逻辑布局函数派生的几何执行输入路由
GuestStage	只负责 Guest 状态展示，不独立建立第二套输入路由
Runtime Reducer	执行确定性归约
进一步明确：

布局几何只有一个逻辑来源：确定性纯函数。

同一函数的计算结果分别用于：
1. Runtime 的命中测试和坐标转换。
2. Renderer 的 CSS 布局参数。
不能由 Runtime 算一套，再由 CSS 独立写一套近似尺寸。

这也是测试 R 应该真正验证的内容，而不只是比较两个手工指定的数值。
3. §8.5 / §8.6：Pointer Cancel 与双击语义仍然缺少完整契约
必须修改
这里有两个问题。

问题 A：Pointer Cancel 要清理的临时状态没有明确归属。

§8.5 规定 Cancel 要清理：
- 窗口拖动；
- 图标拖动；
- 任务栏交互；
- Pointer Capture。
但 §4.1 的 PointerCapture 只有：
interface PointerCapture {
  context: FocusSpace;
  target: CaptureTarget;
}


它没有描述拖动过程中的临时状态，例如：
- 当前交互是否已经进入拖动状态；
- 是否有待完成的任务栏交互；
- 取消时是否需要恢复原始位置。
如果 WM 的现有拖动逻辑完全不保存这些状态，那么 Cancel 的职责就应该明确为释放捕获、停止后续输入，不应声称清理一个并不存在的 Runtime 状态。

如果确实存在临时交互状态，就要明确它归 Runtime 哪个对象管理，不能放在 Studio 的 React useRef 中成为第二份权威。

建议：

M3 不增加复杂的通用手势系统，但需要明确 Pointer Cancel 的最小行为契约：
1. 清除 Runtime Pointer Capture。
2. 终止捕获目标对应的未完成交互。
3. 不触发 Pointer Up 的正常完成操作。
4. 不修改另一 Context。
5. 不自动改变 focusSpace。
6. 是否恢复拖动前位置，明确沿用 WM 已有行为；若 WM 没有回滚语义，就不承诺回滚。
问题 B：双击的普通点击与双击业务动作仍有潜在重复。

当前输入类型同时存在：
pointer-down
pointer-up
pointer-double-click


但是方案没有完全说明：一次真实双击产生的两个 Down/Up 序列，是否会提前触发普通点击业务动作。

例如桌面图标：
- 普通单击：选中图标。
- 双击：启动应用。
这两种语义应当分开。

建议明确以下规则：
动作	允许触发的业务行为
Pointer Down	按下状态
Pointer Move	拖动
Pointer Up	释放、普通点击确认或选中
Pointer Double Click	启动应用等双击专属业务行为
其中，Pointer Up 不能提前执行与双击相同的启动业务。

适配层必须确保一次物理双击最多产生一次双击专属业务动作；Story 回放则直接消费确定性的双击语义事件，不通过 Runtime 时间间隔重新判断。

这样不需要设计复杂的操作系统双击模拟，也不会让 Reducer 依赖系统时间。

右键目前的设计基本正确，但还应补一句：
pointer-down 的 secondary 按钮不得触发上下文菜单；上下文菜单只由 pointer-context-menu 触发。

否则，虽然方案说右键走唯一语义路径，输入类型仍然允许 secondary down，后续实现者容易各自理解。
4. §7.1 / §7.3：desktop 作为特殊目标需要保留
必须修改
当前命名空间：
ai1
host:ai1
guest:xp-01:notepad-1
host:desktop
guest:xp-01:desktop


设计方向正确。

但是这里有一个容易遗漏的歧义：

host:desktop 已经表示 Host 桌面级目标。

那么未来如果某个应用实例 ID 恰好叫 desktop，应该如何寻址？

同样，Guest 内也可能出现 ID 为 desktop 的应用实例。

目前 §7.3 只禁止冒号和保留 host: / guest: 前缀，没有禁止实例 ID 使用 desktop。

建议补充：
- desktop 是桌面级目标保留字。
- 首期 Host 和 Guest 的 App Instance ID 均禁止使用 desktop。
- host:desktop 和 guest:<guestSystemId>:desktop 只表示桌面级目标。
- 不允许将这两种形式解释为应用实例 ID。
- 如果未来需要名为 desktop 的应用实例，必须通过 M4 正式事件作用域设计解决，不能在 M3 临时解析器里引入模糊规则。
这样桌面级寻址才真正没有歧义。

此外，§4.4 中：
interface RemoteSessionState {
  id: string;
  remoteAppInstanceId: string;
  guestSystemId: string | null;
}


而 §4.5 又将 Session 放入：
remoteSessions: Record<string, RemoteSessionState>;


这里的 id 与 Record key 也存在双权威问题。

GuestSystemState 已经采用 Record key 唯一承担 ID 的方式，我建议 RemoteSession 也采用相同原则：
- 要么删除 RemoteSessionState.id，以 Record key 为唯一 ID；
- 要么明确强制 RemoteSessionState.id === Record key，并在初始化和 Schema 校验中验证。
我更倾向第一种，避免不必要的重复字段。
5. §8.3 / §10.1：GuestStage 不应出现第二个输入入口
必须澄清
§8.3 写道：
GuestStage：展示 Guest 状态、提交 Guest 输入动作。

但整个方案又明确：
- Studio 是 DOM 输入适配层。
- Runtime Input Router 负责空间判定和上下文分发。
- Pointer Capture 只由 Runtime 保存。
- Studio 不允许另存一份捕获状态。
如果 GuestStage 自己接收鼠标并直接提交 Guest 输入，就可能绕过 Host → Remote Viewport → Guest 的完整路由链。

尤其是嵌套结构中，RemoteSessionView 和 GuestStage 都可能拥有 DOM 事件监听器，出现重复处理或直接把 Guest 事件送入 Guest Runtime 的风险。

建议明确：
- HostStage 是整个双系统的统一指针输入入口。
- RemoteSessionView 负责呈现 Remote Viewport，并允许 HostStage 的事件适配器识别其区域。
- GuestStage 只负责渲染 Guest 状态。
- GuestStage 不独立维护 Pointer Capture。
- GuestStage 不绕过 Input Router 直接提交 Guest Pointer Input。
- 所有 Guest 输入必须经过 Runtime Input Router 的 Host 命中、Remote Viewport 几何判定和 Guest 坐标转换。
键盘也遵循同一原则：由统一输入适配层接收，再由 Runtime 按 focusSpace 分发。

这不会妨碍 GuestStage 自己的视觉组件复用，只是明确输入链路只有一条。
三、其余核心架构检查
以下部分我认为已经足够成熟，不建议在 round2.3 里继续扩展或重新讨论。
1. 状态结构与所有权
通过
当前结构：
EngineState
├── host: DesktopContext
├── guestSystems: Record<GuestId, GuestSystemState>
├── remoteSessions: Record<SessionId, RemoteSessionState>
├── focusSpace
└── pointerCapture


整体自洽。

特别认可：
- Host / Guest 使用同形状的 DesktopContext。
- Guest ID 由 Record key 唯一承担。
- RemoteSession 只持有关联引用。
- Remote App State 是连接状态唯一权威。
- focusSpace 负责键盘输入空间，不再额外保存 keyboardFocus。
- PointerCapture 负责跨视口拖动时锁定输入上下文。
单份 Registry + 多份 App State 表也是正确选择。没有必要为 Guest 再复制一套 App Runtime。
2. Session 生命周期
主体通过
disconnect 保留 Guest、重连恢复原状态、Remote 窗口关闭不销毁 Guest，这些决定是正确的。

特别是 §6.2 对初始化配置的约束：
- Guest 分辨率由固定配置决定。
- 不从 Remote Viewport 推断。
- 已存在 Guest 不重新初始化。
- 首次连接失败不创建 Guest。
这几条是后续避免状态丢失和视口改变分辨率的关键约束。

唯一需要补强的是上面提到的 §6.5 原子归约执行顺序。
3. 双层坐标变换
通过
当前顺序：
DOM clientX/clientY
        ↓
Studio 第一层转换
        ↓
Host 逻辑坐标
        ↓
Host WM 命中
        ↓
Remote Window 内部坐标
        ↓
扣除 Toolbar / Viewport 偏移
        ↓
Viewport 局部坐标
        ↓
Guest Viewport Transform
        ↓
Guest 逻辑坐标


这是正确的坐标分层。

fit / fill / actual 的数学定义也没有发现原则性错误。

尤其正确的地方：
- fit 黑边拒绝输入。
- fill 只接受图像覆盖区域。
- actual 左上角对齐。
- Guest 分辨率不随 Host 窗口变化。
- Guest 坐标保留小数。
- 统一采用半开区间。
- 拖拽捕获期间允许越界，但不夹取坐标。
不建议在这里再引入其他坐标系统或复杂变换框架。
4. M3 子阶段划分
通过
M3.0–M3.5 的实施顺序合理：
子阶段	评价
M3.0 Multi-System Runtime Foundation	先建立聚合状态和上下文隔离，正确
M3.1 Remote Session Lifecycle	先解决连接和 Guest 绑定，正确
M3.2 Guest Viewport Transform	独立验证第二层坐标，正确
M3.3 Pointer Routing	处理复杂鼠标输入，正确
M3.4 Keyboard Routing	在焦点空间稳定后实现，正确
M3.5 Single Session Integrated Demo	最终整合验证，正确
我特别支持不在 M3.0 就一次性实现所有鼠标、键盘和 GuestStage 功能。

这能避免状态聚合、Session 生命周期、坐标转换和交互路由同时出问题，导致无法定位故障来源。
四、测试与验收标准
当前 244 passed 基线应继续冻结保留。

round2.2 的 N–S 六项新增测试已经覆盖 round2.1 的主要遗漏，没有必要再无目的地堆叠测试数量。

但 round2.3 应将以下几项补入测试要求：
新增验证	具体要求
T：连接成功原子性	Guest 初始化失败时，Remote App 不得提前进入 connected
U：Session ID 一致性	Session Record key 与其唯一 ID 规则保持一致
V：desktop 保留字	Host / Guest 应用实例不得与桌面级 target 冲突
W：双击业务语义	双击不会执行两次启动逻辑，普通点击不提前执行双击专属行为
X：单一输入入口	GuestStage 不得绕过 Runtime Input Router 直接归约输入
Y：Cancel 状态清理	Cancel 后不存在残留 Pointer Capture 或未完成交互
另外，现有案例 A–S 中有一个细节值得加强：

案例 R 不能只验证布局函数的返回值。应该让 Runtime 和 Renderer 使用同一套确定性布局结果，并验证窗口尺寸变化后，两者仍然一致。
五、最终裁定
M3 Gate B round2.2
架构主体
通过

round2.1 六项修改
基本完成

完整方案一致性
尚有六处待闭合

Gate B 冻结
暂缓

Gate C 编码授权
未授权

下一步：形成 round2.3 最终修订稿。

请执行体只做以下修改：
1. §6.5：明确连接成功的事务式聚合归约顺序。
2. §8.2 / §8.3 / §9.1：统一 Remote Viewport 几何的唯一来源。
3. §8.5 / §8.6：补齐 Pointer Cancel、双击、右键的完整语义。
4. §7.1 / §7.3：保留 desktop 特殊目标，消除命名歧义。
5. §4.4 / §4.5：明确 RemoteSession ID 与 Record key 的唯一性。
6. §8.3 / §10.1：统一 GuestStage 输入入口，禁止绕过 Input Router。
不需要：
- 重设计 EngineState。
- 重做 DesktopContext。
- 修改 M2 Remote 四态状态机。
- 提前改造 M4 Story Event Schema。
- 提前实现 M2.3 XP Theme。
- 增加 M3.6。
- 修改 M1/M2.2.0 冻结契约。
- 重新讨论已经通过的 M3.0–M3.5 阶段划分。
round2.3 如果把上述问题全部解决，并且没有引入新的状态所有权冲突，我就可以正式冻结 Gate B，然后编写 Gate C 分阶段实施任务书。

届时建议先只授权 M3.0 Multi-System Runtime Foundation，完成并验收后，再逐步授权 M3.1–M3.5。

**评审说明：**本轮依据你提供的 round2.2 完整方案文字进行架构评审，没有独立读取或运行工程源码；244 passed 是方案提供的现有基线，不代表本轮重新执行了测试。