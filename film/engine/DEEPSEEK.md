# GPT 与 DeepSeek 并行开发指南

本项目通过本机 DeepSeek Harness（DSH）的 Headless 命令行派工。GPT 写任务、划分文件、复核代码并在主工程验收，DeepSeek 在独立副本里实现指定批次。用户不用在两个聊天窗口之间复制消息。

**新会话先读 [HANDOVER.md](../../HANDOVER.md)，再读对应任务书。** 进度以交接文件和当前工作树为准。首次验证使用 Windows、PowerShell 7、Node 24、DSH 0.3.0-rc.4。本文记录操作方法，不自动启动服务。仅在用户授权使用 DeepSeek 的任务范围内运行，模型调用会产生用量，读到的项目内容可能发往 DeepSeek。

## 新应用派工前必查

新增 KOOK 等真实应用时，派工方先上网查找真实素材或向用户索取截图、录屏。把[应用开发规则](../AGENTS.md)和匹配的参考资料放进隔离副本，并在任务书中明确目标版本、主题和操作。即使执行者看不到主仓，也要在提示词中写明「缺少依据就列出缺图项并交回，禁止凭印象设计界面或编造交互」。验收须对照参考与实渲截图。

## 1. 怎么分工

| GPT 在主工作区 | DeepSeek 在隔离副本 |
| --- | --- |
| 定义接口、选参考图、写验收条件、做另一独立模块 | 实现单个模块，补测试，回报实际执行结果 |
| 管公共入口、跨模块联调、最终录制与视觉验收 | 只改派工清单内的文件，发现公共接口不足就回报 |

任务书写清交付范围、可改和只读文件、输入输出样例、兼容要求、测试命令、禁止事项及停止点。两边都要改同一个文件时，由一方交接后另一方集成。不要让两边同时录屏或写同一个输出目录。

首轮实例为 [2.5.3 QQ 任务书](../../计划与建议/引擎/2.5.3_QQ_DeepSeek开发任务书.md)。A 批群聊投递已合入，**不要因任务书写着默认做 A 就重复派工**。下文以 B 批的会话列表小任务演示如何缩小范围，只有在它仍待做且已获授权时才执行派工段。后续换任务时一起替换文件清单、提示词和测试命令。

## 2. 确认入口并创建临时配置

在仓库根目录启动 PowerShell。下列代码块依次执行，变量保留在同一终端。Codex 分次调用独立 Shell 时，需要记录本次打印的目录和工具路径，在后续调用中重新赋值。

本机 D:\Environment\cmd\dsh.bat 固定运行 npx @deepseek-ai/dsh@latest web，未转发参数。直接运行 dsh headless 会被这个批处理截走。这里用已验证版本的 Node 入口，不改 bat，不依赖旧聊天里的临时目录，也不自动更新包。

~~~powershell
$ErrorActionPreference = 'Stop'
$repo = (git rev-parse --show-toplevel)
if (!$repo -or !(Test-Path "$repo/film/engine/core/qq.js")) { throw '请从桌面故事仓库启动' }
Set-Location -LiteralPath $repo
git status --short
Get-Command dsh -All -ErrorAction SilentlyContinue
$cache = (npm.cmd config get cache).Trim()
$pkg = Get-ChildItem -Path "$cache\_npx\*\node_modules\@deepseek-ai\dsh\package.json" |
    Where-Object { (Get-Content -LiteralPath $_.FullName -Raw | ConvertFrom-Json).version -eq '0.3.0-rc.4' } |
    Select-Object -First 1
if (!$pkg) { throw '未找到已验证的 DSH 版本，见故障排查' }
$cli = Join-Path $pkg.DirectoryName 'lib/bin.js'
node $cli headless --help
if ($LASTEXITCODE) { throw 'DSH 入口不可用' }
$job = Join-Path $env:TEMP ('xgram-dsh-' + [guid]::NewGuid().ToString('N'))
$base = Join-Path $job 'base'
$work = Join-Path $job 'work'
$patch = Join-Path $job 'managed.yml'
New-Item -ItemType Directory -Path $base,$work | Out-Null
@'
- id: credentials
  disabled: false
- id: agent-default-model
  config:
    provider: deepseek-official
    model: deepseek-flash
'@ | Set-Content -LiteralPath $patch -Encoding utf8
$repo,$cli,$job
~~~

这个版本的 Headless 默认禁用 Web 的托管凭据服务。上面的临时配置只在传入 --patch 的进程中启用 DSH 自带服务，使用 Web 已配置的官方 API Key 路由。配置没有密钥。不要打印、复制、导出凭据，不把凭据或诊断日志放进仓库。

## 3. 复制当前工作树并做只读验证

当前工作树可能含未提交文件。只复制指定文件，保留相对目录。base 存派工前快照，work 供 DeepSeek 编辑。新文件只创建父目录。副本用于隔离修改，不能当成操作系统安全沙箱。

~~~powershell
$brief = '计划与建议/引擎/2.5.3_QQ_DeepSeek开发任务书.md'
$inputs = @($brief,'film/engine/core/qq.js','film/engine/studio/qq.js',
    'film/site/ping/open.js','film/site/ping/runtime.js','film/site/qq-preview/windows.js')
foreach ($file in $inputs) {
    foreach ($dir in $base,$work) {
        $dest = Join-Path $dir $file
        New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $repo $file) -Destination $dest
    }
}
~~~

首次配置、换版本或登录异常时做小测试。此步也会调用模型。返回的函数和方法名要与本地源码吻合，例如 createQQMailbox、snapshot、receive。

~~~powershell
Push-Location -LiteralPath $work
try {
    node $cli headless --patch $patch --permission-mode read-only --approval-policy never '只读 film/engine/core/qq.js，回复 DSH_OK、创建邮箱的函数名和两个公开方法名。禁止修改文件。' 2> "$job/probe.log"
    if ($LASTEXITCODE) { throw '只读测试失败，先检查诊断错误' }
} finally { Pop-Location }
~~~

## 4. 正式派工并行工作

以下是**有用量的派工示例**。确认项目当前仍需要这项工作后再运行。明确告诉 DSH 这是局部副本。只把任务需要的资料给它，不把整个会话、私人素材或无关仓库喂给模型。

~~~powershell
$task = @'
按 计划与建议/引擎/2.5.3_QQ_DeepSeek开发任务书.md 做 B 批的第一个子任务。A 已完成。
只改 film/site/qq-preview/windows.js 中的 QQNT 会话列表。按现有消息数据支持列表滚动，
长昵称与多位未读数不重叠，切换后仍选中正确会话。保留 data-conversation、
setMessages 和 renderChat，保持旧版时间轴可倒放。不要动 XP、GPT 或公共入口。
只读副本内其余文件。不要联网下载、安装、提交、启动子代理或访问副本外文件。
执行 node --check film/site/qq-preview/windows.js，报告改动、测试结果、未验证项和阻塞。
当前副本不含完整浏览器工程，视觉回归由 GPT 在主仓验收。完成这一项后停止。
'@
Push-Location -LiteralPath $work
try {
    node $cli headless --patch $patch --permission-mode workspace-write --approval-policy never $task 1> "$job/result.txt" 2> "$job/diagnostics.log"
    $code = $LASTEXITCODE
    Set-Content -LiteralPath "$job/exit-code.txt" -Value $code
    if ($code) { throw "DSH 退出码 $code，请检查本次诊断" }
    Get-Content -LiteralPath "$job/result.txt"
} finally { Pop-Location }
~~~

在单独的终端或异步执行单元运行本段，GPT 可同时处理不重叠的模块。使用 Codex 命令工具时，若返回 session_id，保留它并用 write_stdin 空输入轮询，直至拿到退出码。不要因暂时无输出重复派工。工具的进程编号与 DSH 的会话编号无关。

标准输出是最终回复，标准错误可能包含大量过程信息。只看必要的错误与结果，不把整份日志粘进上下文。跨会话交接正在执行的任务时，在 HANDOVER 记录批次、临时目录、允许修改的文件、是否已结束及待验收项。新会话先检查文件和进程状态。临时目录可能被系统清理，不能用它长期存放唯一成果。

## 5. 审查、集成、验收

~~~powershell
git diff --no-index --stat -- $base $work
if ($LASTEXITCODE -gt 1) { throw '比较目录失败' }
git diff --no-index -- $base $work
if ($LASTEXITCODE -gt 1) { throw '比较文件失败' }
~~~

比较有差异时 Git 返回 1，属正常情况。先查新增、删除和越界文件，再审查实现和测试，尤其留意只为通过测试而放宽断言、改动私聊兼容性或引入固定剧情。只有确认差异后才在主工程逐文件合入。以下示例只适用于上面单文件任务。

~~~powershell
$file = 'film/site/qq-preview/windows.js'
$target = Join-Path $repo $file
$candidate = Join-Path $work $file
if ((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath (Join-Path $base $file)).Hash) {
    throw '派工期间主文件发生变化，请以 base 为共同基线逐段合并'
}
node --check $candidate
if ($LASTEXITCODE) { throw '候选代码语法校验失败' }
Copy-Item -LiteralPath $candidate -Destination $target
~~~

新增文件须确认主工程没有同名文件。不要整目录覆盖、全仓还原、清理未跟踪文件或自动提交。合入后从主仓运行相关测试，逐项核查退出码。

~~~powershell
node film/engine/tests/qq-groups.mjs
node film/engine/test.mjs
python -X utf8 film/tools/qq_check.py
python -X utf8 film/tools/qq_group_check.py
python -X utf8 film/tools/remote_check.py
git diff --check
git status --short
~~~

涉及界面要亲自操作或截帧，核对重叠、点击区域、未读状态、长文本及缩放。QQNT 列表测试至少要有超出一屏的联系人。标明没验证的部分。完成后更新 HANDOVER，分别写明 DeepSeek 交付、GPT 修正、验收结果和下一批。

## 6. 故障与成本

| 现象 | 处理 |
| --- | --- |
| 只打开网页 | 检查 Get-Command dsh -All 和 bat，改用上面的 Node 入口 |
| 找不到缓存版本 | 核对 npm.cmd config get cache 和已安装版本。换版本前先查该版本 headless --help 和配套 README，复测只读任务。不要静默升级 |
| MISSING_CREDENTIAL | 确认传了本次 --patch、使用同一 Windows 用户及 DSH 主目录。若仍失败，由用户在 DSH Web 的模型设置中检查官方 API Key，无需在聊天里提供密钥 |
| ACCOUNT_SIGN_IN_REQUIRED | 账号登录路由与官方 API Key 路由分开。首轮跑通的是 deepseek-official，不要假设网页登录就能代替 API Key |
| 读写被拒、缺少依赖 | 先核对当前工作目录和文件清单，补齐必要副本。无需给整台电脑写权限 |
| 没有改动却报告完成 | 看退出码、结果文件和实际差异，必要时给出最小失败用例返工。不要直接合入 |

统计效率时区分派工等待、GPT 并行开发、审查和返工时间。可用本机 DSH 会话记录核对用量，首轮版本按对应 session.v4.jsonl.zstd 的 assistant/message 事件逐条累加 data.usage，勿重复统计 stream 中的用量。分别记录普通输入、缓存读取、缓存写入和输出。DeepSeek Token 不能直接换算为 GPT Pro 节省比例。
