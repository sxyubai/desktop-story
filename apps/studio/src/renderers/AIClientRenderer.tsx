import type { AIClientState, AIContentBlock } from "@dss/app-runtime";

/** 内容块只读渲染：text / code / attachment 三种形态。 */
function BlockView({ block }: { block: AIContentBlock }) {
  switch (block.type) {
    case "text":
      return <div className="ai-block-text">{block.content}</div>;
    case "code":
      return (
        <pre className="ai-block-code">
          <span className="ai-block-lang">{block.language}</span>
          {block.content}
        </pre>
      );
    case "attachment":
      return <div className="ai-block-attachment">📎 {block.name}</div>;
    default:
      return null;
  }
}

/** AI 客户端渲染器：只按状态展示会话与消息，不触发网络、不维护业务状态。 */
export function AIClientRenderer({ state }: { state: AIClientState }) {
  const conversations = state?.conversations ?? [];
  const active = conversations.find((c) => c.id === state.activeConversationId);
  if (!active) return <div className="ai-body ai-empty">暂无会话</div>;
  return (
    <div className="ai-body">
      <div className="ai-conv-title">{active.title}</div>
      {active.messages.map((m) => (
        <div key={m.id} className={`ai-msg ${m.role}`}>
          {m.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
          {m.status === "streaming" ? <div className="ai-streaming">…</div> : null}
        </div>
      ))}
    </div>
  );
}
