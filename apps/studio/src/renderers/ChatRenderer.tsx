import type { ChatState } from "@dss/app-runtime";

/** 聊天渲染器：只根据状态展示，不执行事件、不维护业务状态。 */
export function ChatRenderer({ state }: { state: ChatState }) {
  const messages = state?.messages ?? [];
  return (
    <div className="chat-body">
      {messages.map((m, i) => (
        <div key={i} className={`msg ${m.who}`}>
          {m.thinking ? <div className="thinking">已思考 {m.thinking} 秒 ›</div> : null}
          {m.tool ? <div className="toolcard">🔧 {m.tool}</div> : null}
          <div className="bubble">{m.text}</div>
        </div>
      ))}
    </div>
  );
}
