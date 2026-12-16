M3 Gate B round2.4 最终评审结论
架构主体通过
六项缺口已闭合
补一条兼容语义约束

结论：round2.4 已达到 Gate B 冻结条件。 状态结构、Session/Guest 所有权、连接成功原子性、输入链路、坐标契约、命名空间和阶段拆分均可以冻结，不需要再提交一轮完整架构修订。

我只建议把 §7.1.1 中旧版 candidate / cursor 的“全局语义”再明确一句，作为 Gate C 的实现约束。这不是要求重新设计架构，而是防止 M1 单桌面语义迁移到双上下文时出现歧义。
一、旧版 target 兼容规则：基本闭合
这轮最重要的修订已经正确解决了 round2.3 的问题：
- 显式 host: / guest: 命名空间优先解析。
- 旧版无前缀 App Instance ID 仍然指向 Host。
- candidate、cursor 不再被误判为 App Instance ID。
- desktop 经源码核对没有旧版特殊语义，可以作为 M3 新增保留字。
- 未知 target、格式错误 target、无效 Guest ID 均明确拒绝。
- 不使用 focusSpace 猜测目标上下文。
- Gate C 会重新扫描源码、Schema、Story 样例和实例 ID。
这些规则能够保护 M1 的旧事件含义，不会因为引入 Guest 命名空间而让原有 Host Story 被重新解释。
唯一建议补充：旧版全局目标迁移到 Host 上下文
这里存在一个需要写清楚的细节：

M1 只有一个桌面，因此 candidate、cursor 所谓的“全局状态”，在 M3 聚合结构中应当有明确的落点。现在已经有：
interface DesktopContext {
  desktop: DesktopState;
  apps: Record<string, AppInstanceState>;
  mouse: MouseState;
  candidate: CandidateState;
}


我建议在 §7.1.1 增加以下约束：
旧版无命名空间特殊 target 的兼容落点： M1 的 candidate、cursor 等旧版全局特殊 target，在 M3 中继续保持旧版 Host Story 的业务语义，统一映射到 EngineState.host 对应的全局状态处理逻辑，不得因为当前 focusSpace 为 Guest 而改写其目标上下文，也不得将其解释为 Guest 特殊 target。Guest 上下文中的鼠标与候选状态由 Guest Runtime 的上下文输入链路独立维护，不与旧版 Host 全局 target 混用。

同时将测试 Z 明确扩充为：
1. candidate.show / candidate.update 仍然更新 Host 的 candidate 状态。
2. mouse.move 仍然更新 Host 的 mouse 状态。
3. 当 focusSpace 为 Guest 时，旧版无前缀 candidate / cursor 仍然按 Host 兼容规则处理。
4. Guest 鼠标状态独立，旧版 Host 特殊 target 不得污染 Guest 状态。
这条约束很重要：旧版的“全局”是相对于 M1 单桌面而言，不应在 M3 中被解释为跨 Host、Guest 的共享状态。

补充后，旧版 target 兼容规则就真正闭合了。
二、其余架构核对
审查项目	结论	判断
EngineState 聚合结构	通过	Host、Guest、Session 所有权清晰，Record key 唯一标识规则合理
同一套 Runtime	通过	共享 WM / Desktop / App Runtime，独立 Context 状态
Registry	通过	Definition 共享，AppInstanceState 隔离
Session 生命周期	通过	Session 只保存引用，不拥有 Guest 业务状态
连接成功原子性	通过	候选状态全部计算完成后统一提交，失败返回原 State
Guest 创建与恢复	通过	初始化配置明确，断开不销毁，重连不覆盖
Pointer Capture	通过	捕获状态进入 Runtime，可序列化，Cancel 有明确边界
输入路由	通过	HostStage 单一入口，GuestStage 只渲染
坐标转换	通过	两层转换职责明确，统一布局函数，半开区间与有效区域规则完整
双击与右键	通过	普通点击、双击专属动作、右键菜单路径分离
Preview 隔离	通过	聚合结构一致，但状态副本独立
M3.0–M3.5 拆分	通过	基础架构、生命周期、坐标、鼠标、键盘、集成演示逐层验收
我特别认可的三个设计
1. 连接成功采用聚合层原子归约。

没有让 Remote App Reducer 自己创建 Guest，也没有让 Renderer 在连接成功时偷偷创建 Guest。这保留了 M2.2.0 的状态机职责，同时让 M3 获得跨对象的一致性保证。

2. Remote 视口几何只有一个纯逻辑来源。

Runtime 和 CSS 使用同一套布局计算结果，而不是各自维护一组近似尺寸。这是避免“画面显示在这里、鼠标却点到那里”的关键设计。

3. GuestStage 只负责渲染。

没有让 GuestStage 变成第二个输入入口，也没有把 Session 变成 Guest Runtime 的父级。这保证双系统嵌套关系只是视觉与输入转发关系，不会破坏运行时边界。
三、M3.0 授权范围确认
我同意你提出的推进顺序：
M3.0 Multi-System Runtime Foundation
首个授权阶段

只实现聚合 EngineState、DesktopContext、GuestSystemState、Session 引用、统一 Registry、系统级 allowlist，以及确定性 Fixture 初始化。
M3.1 Remote Session Lifecycle

M3.0 验收通过后再授权。连接成功、失败、断开、重连与 Guest 状态恢复。

M3.2 Guest Viewport Transform

M3.1 验收通过后再授权。只做视口几何和第二层坐标转换。

M3.3 Pointer Routing

M3.2 验收通过后再授权。鼠标命中、拖动、双击、右键和 Pointer Capture。

M3.4 Keyboard Routing

M3.3 验收通过后再授权。焦点空间、快捷键和文本输入。

M3.5 Single Session Integrated Demo

M3.4 验收通过后再授权。完成单会话双系统交互闭环。


M3.0 特别禁止提前实现：
- 完整 Remote 连接生命周期。
- 完整 Guest 鼠标输入路由。
- 完整 Guest 键盘输入路由。
- 完整 GuestStage 交互。
- 断开重连的正式状态机。
M3.0 可以使用 Fixture 初始化一个已经存在的 Guest 和 Session 关联，但不能借此把 M3.1–M3.5 的工作提前塞进去。
四、最终冻结决定
Gate B：通过，允许冻结
冻结范围： M3 Gate B round2.4 架构方案。

Gate C 前置约束： 将旧版 candidate / cursor 无前缀 target 的 Host 上下文兼容落点，以及对应测试 Z 断言，写入 Gate C 任务书。

下一阶段授权： 仅 M3.0 Multi-System Runtime Foundation。

本轮不授权： 任何源码编码、依赖安装、完整双系统交互实现。

冻结后，round2.4 应作为 M3 的架构基线。Gate C 可以直接据此拆分 M3.0 实施任务，不必再进行一轮大规模架构征询。

另外，M3.0 的验收报告必须单独报告原有 244 项测试是否全部保留、新增测试数量、新增覆盖范围和最终总数，不能只报一个通过总数。

我的最终判断：这套方案已经具备进入实施阶段的架构完整度。现在最重要的不是继续扩展设计，而是严格守住 M3.0 的范围，先把多上下文 Runtime 的地基做扎实。