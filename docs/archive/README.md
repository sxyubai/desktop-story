# 历史归档（M0 / M1）

本目录存放已关闭里程碑的过程报告与方案，版本号命名原样保留，仅作历史追溯。

- **活跃信息以根目录 [`../plan/ROADMAP.md`](../plan/ROADMAP.md) 为准**；本目录文档不代表当前架构与进度。
- 归档内文档之间的相对路径为历史快照（如 `docs/M1.1.3_PROPOSAL.md`），迁移后可能不再指向当前位置，仅作查阅。

## M0 — 工程基础（已完成）

- `AUDIT_REPORT.md`：迁移前 `xp_web/` 原型工程审计。
- `CURRENT_STATUS_FOR_REVIEW.md`：M0 阶段实现状态评审材料。
- `M0.1_DELIVERY_REPORT.md`：工程基线补齐（ESLint / Prettier / Vitest / 日志 / Git 基线）。

## M1 — 核心运行时（已关闭）

- `M1.1.1_DELIVERY_REPORT.md`：整数帧与 Story Schema。
- `M1.1.2_DELIVERY_REPORT.md`：App Runtime 实例化注册表与逻辑/渲染分离。
- `M1.1.3_PROPOSAL.md`：Desktop Runtime & Window Manager 实施方案（历史方案稿）。
- `M1.1.3-A_DELIVERY_REPORT.md`：Window Manager 纯函数状态机。
- `M1.1.3-B_DELIVERY_REPORT.md`：Desktop Runtime 聚合与静态布局迁移。
- `M1.1.3-C_DELIVERY_REPORT.md`：Story Runtime 集成与应用状态生命周期。
- `M1.1.3-D_DELIVERY_REPORT.md`：Studio Renderer 视觉适配与窗口交互（M1 验收版）。

> 各阶段纯文字交接稿统一归档在 [`../handoffs/`](../handoffs/)，不在本目录。
