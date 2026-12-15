import type { AppPlugin, ChatMessage } from "@dss/core";
import type { ChatState } from "@dss/story-runtime";

/** 通用聊天应用（QQ 对话 / AI 侧边栏共用，外观由主题与 who 区分） */
export const chatApp: AppPlugin<ChatState, ChatMessage> = {
  type: "chat",
  initState: (_id) => ({ messages: [] }),
  reduce: (state, ev) => {
    const msg = ev.payload as ChatMessage;
    return { messages: [...state.messages, { ...msg, started: true }] };
  },
  render: ({ state, theme }) => {
    const messages = state?.messages ?? [];
    return (
      <div className="chat-body">
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.who}`}>
            {m.thinking ? <div className="thinking">已思考 {m.thinking} 秒 ›</div> : null}
            {m.tool ? <div className="toolcard">🔧 {m.tool}</div> : null}
            <div className="bubble" style={{ background: theme.palette[m.who] }}>
              {m.text}
            </div>
          </div>
        ))}
      </div>
    );
  },
};

/** 记事本应用 */
export const notepadApp: AppPlugin<{ lines: string[] }, { lines: string[] }> = {
  type: "notepad",
  initState: (_id) => ({ lines: [] }),
  reduce: (_state, ev) => ({ lines: (ev.payload as { lines: string[] }).lines }),
  render: ({ state }) => {
    const lines = state?.lines ?? [];
    return (
      <div className="notepad-body">
        {lines.map((ln, i) => (
          <div key={i} className="notepad-line">
            {ln}
          </div>
        ))}
      </div>
    );
  },
};

/** 日志表格应用 */
export const logTableApp: AppPlugin<{ headers: string[]; rows: string[][] }, unknown> = {
  type: "logtable",
  initState: (_id) => ({ headers: [], rows: [] }),
  reduce: (_state, ev) => ev.payload as { headers: string[]; rows: string[][] },
  render: ({ state }) => {
    const headers = state?.headers ?? [];
    const rows = state?.rows ?? [];
    if (!headers.length) return null;
    return (
      <table className="log-table">
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className={ri === 0 ? "hl" : ""}>
              {r.map((c, ci) => (
                <td key={ci} className={ri === 0 && ci >= 2 ? "warn" : ""}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  },
};
