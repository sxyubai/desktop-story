M3 Gate B round2.3 架构评审结论
架构主体通过
补充一项后冻结

我的结论：round2.3 已经解决 round2.2 遗留的六项一致性缺口，核心架构可以通过。但我建议暂缓正式冻结 Gate B，只补充一项兼容性契约：旧版 Story target 中非 App 实例目标的解析规则。

这不是要求重新设计 M3，也不是发现了新的状态所有权冲突，而是为了避免 M3 引入新解析器后，改变 M1 已有事件的含义。

目前不授权编码。补充完成后，可以直接冻结 Gate B，不需要再进行一轮大规模架构修订。
一、round2.2 六项必改：全部通过
必改项	评审结果	判断
连接成功事务式原子归约	通过	全部针对原始 State 检查和计算，最后统一提交
Remote Viewport 几何唯一来源	通过	纯函数同时供 Runtime 和 Renderer 使用
Cancel、双击、右键语义	通过	已明确最小行为契约和唯一业务路径
desktop 保留字	通过	与应用实例 ID 明确区分
Session Record key 唯一 ID	通过	删除重复 id 字段，消除双权威
GuestStage 单一输入入口	通过	HostStage 统一接收，GuestStage 纯渲染
1. 状态结构：自洽
这一版的核心结构已经比较稳定：
- guestSystems 的 Record key 是 Guest 唯一 ID。
- remoteSessions 的 Record key 是 Session 唯一 ID。
- Session 只保存 Remote App 和 Guest 的关联引用。
- Remote App State 是连接状态唯一权威。
- PointerCapture 是 Engine Runtime 的临时交互状态。
- Host、Guest 使用同形状的 DesktopContext，但各自拥有独立状态。
特别认可 §4.4 删除 RemoteSessionState.id。

这避免了类似下面的问题：
remoteSessions["session-01"].id !== "session-01"


Record key 和对象内部字段同时承担身份信息，是没有必要的双重权威。

当前设计没有发现 Session 持有 Guest 业务状态，或者 Remote App 成为 Guest Runtime 父级的问题。
2. 连接生命周期：原子性闭合
§6.5 是本轮最重要的修订。

之前最大的风险是：
Remote App → connected
        ↓
创建 Guest
        ↓
绑定 Session


如果 Guest 创建失败，就会出现连接状态已经成功、实际却没有可用 Guest 的半完成状态。

现在改成：
读取原始 EngineState
        ↓
检查 Session
        ↓
检查 Remote App
        ↓
检查关联关系
        ↓
检查 Guest 初始化配置
        ↓
计算 Remote App 新状态
        ↓
计算 Guest 创建或恢复结果
        ↓
计算 Session 绑定结果
        ↓
所有计算成功？
   ├── 否：返回原始 State
   └── 是：统一提交新 EngineState


这个设计符合纯函数状态归约的要求。

我还认可两个细节：
- 重连时恢复原 Guest，不重新初始化覆盖内容。
- M2 Remote Reducer 只负责计算纯逻辑结果，最终提交由 M3 聚合层统一负责。
这不需要修改 M2.2.0 冻结的 Remote 四态状态机。
3. 输入链路：已经形成单一闭环
round2.3 解决了此前容易出现的双重输入入口问题。

现在的职责关系是：
Studio DOM
    ↓
HostStage
    ↓
Runtime Input Router
    ↓
Host WM 命中
    ↓
Remote Viewport 几何判定
    ↓
Guest 坐标变换
    ↓
Guest Runtime Reducer
    ↓
GuestStage 渲染


GuestStage 不再自行维护 Capture，也不能绕过 Input Router 直接提交 Guest 输入。

这非常重要：否则很容易出现 HostStage 一套捕获状态、GuestStage 另一套捕获状态，拖动时出现状态不一致。

坐标契约也基本闭合：
- 输入动作使用 Host 逻辑画布坐标。
- Remote Window 几何来自 Host WM。
- Toolbar 和 Viewport 几何来自确定性布局函数。
- Guest 坐标由第二层纯函数转换。
- CSS 使用同一份布局结果，而不是另外手写一套尺寸。
这使得未来 M5 做逐帧回放时，Runtime 不需要依赖浏览器 DOM 的实际布局结果。
二、其余重点问题复核
复核项目	结论
Guest / Session 身份唯一性	通过
Capture 临时状态归属	通过
Guest 初始化失败原子性	通过
disconnect 保留 Guest	通过
reconnect 恢复 Guest	通过
Guest 分辨率独立于视口	通过
fit / fill / actual 变换	通过
黑边与裁剪区域拒绝输入	通过
小数坐标与半开区间	通过
Pointer Cancel 最小行为	通过
双击不重复触发启动	通过
右键菜单唯一触发路径	通过
Host / Guest 焦点隔离	通过
Preview / Engine 深层隔离	通过
HostStage 统一输入入口	通过
其中，§8.6 的双击语义处理是正确的：Pointer Up 负责普通点击确认，Pointer Double Click 才负责双击专属行为。只要适配层保证一次物理双击最多发出一次双击专属动作，就不需要让 Runtime 根据时间间隔自行判断双击。
三、唯一需要补充：旧版 Story target 的兼容解析
冻结前必须补充
问题出在 §7.1、§7.2。

你写道：
旧格式，解析为 Host 实例。

同时 §2 中列举了现有 target：
qq
ai
notepad
logtable
candidate
cursor
ai1
br1


这里有一个细节：

candidate 和 cursor 不一定是 App Instance ID，而是现有系统可能使用的特殊目标。

新解析规则目前主要定义了：
- 旧格式 App Instance ID。
- host:<id>。
- guest:<guestSystemId>:<id>。
- host:desktop。
- guest:<guestSystemId>:desktop。
但没有明确说明旧版 candidate、cursor 这类特殊 target 如何继续解析。

如果新解析器把所有无冒号字符串都当作 Host App Instance ID，就可能改变旧 Story 的含义。
建议补充 §7.1：旧版 target 兼容规则
可以直接将下面内容交给执行体添加到方案中：
§7.1 补充：旧版 Story target 兼容解析
M3 引入命名空间解析器时，必须完整保留 M1 已有 target 解析语义，不能将所有无冒号字符串一律解释为 Host App Instance ID。

解析优先级：
1. 首先识别 M3 新增的显式命名空间格式：
   - host:<id>
   - guest:<guestSystemId>:<id>
   - host:desktop
   - guest:<guestSystemId>:desktop
2. 对旧版无命名空间 target，沿用 M1 现有解析器的语义：
   - 旧版 App Instance ID 继续解析为 Host 实例。
   - 旧版特殊 target（例如 candidate、cursor，以及现有解析器实际支持的其他特殊目标）继续执行原有语义，不得误判为 App Instance ID。
   - 如果旧版 desktop 已有特殊含义，也必须原样保留；只有确认它没有既有特殊语义后，才能将其作为 M3 新增的保留实例 ID 使用。
3. 新增 Guest target 只允许通过显式 guest:<guestSystemId>:<id> 寻址。
4. 不允许使用 focusSpace 推断缺失的 Guest 上下文。
5. 对无法识别或格式错误的 target，明确拒绝，不得静默回退到 Host。
Gate C 编码前必须检查现有 target 解析器、Story Schema、所有 Story 样例和 App Instance ID，形成旧版 target 兼容清单。

兼容清单至少区分：
- 旧版 App Instance ID；
- 旧版特殊 target；
- M3 新增保留前缀；
- M3 新增桌面级 target；
- desktop 保留字与旧版语义之间的兼容关系。
验收要求：所有现有 M1 Story target 在新解析器下保持原有解析结果和业务语义；新增 Guest target 不得改变旧 Host target 的解释方式。




这里特别强调：不要仅凭现有 ID 列表判断 candidate、cursor 的真实语义。 应当以当前源码中的旧解析器和 Schema 为准。

如果旧版 desktop 本身已经有特殊含义，也必须保留，不能因为 M3 新增 host:desktop 就顺手改变旧格式的含义。

这项补充不影响 desktop 作为 M3 新增实例 ID 保留字的设计，只是需要把新旧语义分开。
四、测试方案评价
覆盖方向充分
本轮新增 T–Y 与之前的 N–S 基本形成了完整覆盖。

我认为尤其重要的是：
- T：连接成功原子性。
- R：Runtime 和 Renderer 使用同一套布局结果。
- W：双击业务语义。
- X：GuestStage 不得绕过 Input Router。
- Y：Cancel 后不存在残留交互状态。
这五项比单纯测试几个坐标公式更有价值，因为它们验证的是架构边界，而不仅是函数输出。

不过，建议把刚才的旧 target 兼容问题也加入测试：

新增 Z：旧版特殊 target 兼容。

要求：
1. 旧版 candidate、cursor 等特殊 target 继续保持原有解析结果。
2. 旧版 App Instance ID 仍然解析到 Host。
3. 新增 host:desktop 和 Guest 桌面级 target 不产生歧义。
4. 如果旧版 desktop 有特殊语义，必须验证其兼容性。
5. 不存在的 Guest target 不得回退到 Host。
关于 244 passed 基线
这一版没有要求删除、跳过或降低 M1/M2 测试断言，方向正确。

但要注意：244 passed 是当前既有工程基线，不代表 M3 最终只需要 244 条测试。

Gate D 应当分别报告：
- 原有测试是否全部保留。
- 新增测试数量。
- 新增测试实际覆盖的功能。
- 总测试数量及通过数量。
不能只报告一个新的总数，就无法判断旧测试是否被悄悄替换。
五、最终裁定
M3 Gate B round2.3
架构主体
通过

round2.2 六项缺口
全部解决

状态所有权与原子性
通过

输入与坐标链路
通过

旧版 target 兼容
补充后通过

当前状态：暂不正式冻结 Gate B，不授权编码。

完成 §7.1 兼容解析补充和 Z 测试后，可以直接冻结，不需要重新提交整份方案。

后续执行路线
1. 补充旧版特殊 target 兼容规则。
2. 增加 Z 测试。
3. 更新 Gate B 文档版本，形成 round2.4 或最终冻结稿。
4. 正式冻结 Gate B。
5. 编写 Gate C 分阶段实施任务书。
6. 首先只授权 M3.0，不提前实施 M3.1–M3.5。
后续仍然遵守原定边界：
- 不重开 M1。
- 不重开 M2.2。
- 不改 M2.2.0 冻结契约。
- 不提前做 M2.3 正式 XP Theme Tokens。
- 不提前做 M4 事件作用域 Schema。
- 不把 M3.0 扩张成完整双系统交互。
整体评价：round2.3 已经从架构探索稿进入可实施的架构方案阶段。现在剩下的不是双系统 Runtime 的设计问题，而是最后一道旧协议兼容性检查。 补上这一点，就可以进入 Gate C。

本轮评审依据你提供的完整方案文字，未独立检查源码或运行测试。