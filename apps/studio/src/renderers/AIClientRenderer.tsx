import { useState } from "react";
import type { AppCommand, AIClientState, AIContentBlock, AIMessage } from "@dss/app-runtime";

/** 内容块只读渲染：text / code / attachment 三种形态。 */
function BlockView({ block }: { block: AIContentBlock }) {
  switch (block.type) {
    case "text":
      return <div className="ai-block-text">{block.content}</div>;
    case "code":
      return (
        <pre className="ai-block-code">
          <span className="ai-block-lang">{block.language}</span>
          <code>{block.content}</code>
        </pre>
      );
    case "attachment":
      return <div className="ai-block-attachment">📎 {block.name}</div>;
    default:
      return null;
  }
}

/** 会话级生成状态文案（占位措辞，待甲方定稿）。 */
function generationLabel(
  status: AIClientState["conversations"][number]["generationStatus"],
): string {
  if (status === "thinking") return "思考中…";
  if (status === "generating") return "生成中…";
  return "";
}

interface AIClientRendererProps {
  state: AIClientState;
  /** 通用预览命令回调；Renderer 只发 Command，不直接修改 AppState。 */
  onCommand?: (command: AppCommand) => void;
}

/**
 * AI 客户端渲染器：只按状态展示会话与消息，输入框草稿为组件本地 UI 临时态。
 * 会话切换 / 发送消息经通用命令回调进入预览归约通道；不触发网络、不另维护业务状态。
 */
export function AIClientRenderer({ state, onCommand }: AIClientRendererProps) {
  const [draft, setDraft] = useState("");
  const conversations = state?.conversations ?? [];
  const active = conversations.find((c) => c.id === state.activeConversationId);

  const switchConversation = (id: string) => {
    onCommand?.({ type: "aiclient:switch-conversation", payload: { id } });
  };

  const sendMessage = () => {
    const content = draft.trim();
    if (!content) return;
    // id 留空：预览控制器在归约前补全为单调序号；不使用随机数 / 当前时间。
    const message: AIMessage = {
      id: "",
      role: "user",
      blocks: [{ type: "text", content }],
      status: "complete",
    };
    onCommand?.({ type: "aiclient:append-message", payload: { message } });
    setDraft("");
  };

  if (!active) {
    return (
      <div className="ai-body">
        <div className="ai-empty">暂无会话</div>
      </div>
    );
  }

  const statusLabel = generationLabel(active.generationStatus);

  return (
    <div className="ai-body">
      <aside className="ai-sidebar">
        {conversations.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`ai-conv${c.id === active.id ? " active" : ""}`}
            onClick={() => switchConversation(c.id)}
          >
            <span className="ai-conv-item-title">{c.title}</span>
          </button>
        ))}
      </aside>

      <section className="ai-main">
        <header className="ai-conv-head">{active.title}</header>
        {statusLabel ? (
          <div className={`ai-status-line ${active.generationStatus}`}>{statusLabel}</div>
        ) : null}

        <div className="ai-messages">
          {active.messages.map((m) => (
            <div key={m.id} className={`ai-msg ${m.role}`}>
              {m.blocks.map((b, i) => (
                <BlockView key={i} block={b} />
              ))}
              {m.status === "streaming" ? <div className="ai-streaming" /> : null}
            </div>
          ))}
        </div>

        <footer className="ai-inputbar">
          <textarea
            className="ai-input"
            value={draft}
            placeholder="输入消息…"
            rows={2}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="button" className="ai-send" onClick={sendMessage}>
            发送
          </button>
        </footer>
      </section>
    </div>
  );
}
