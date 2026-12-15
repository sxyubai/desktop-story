/** AI 客户端生成状态（会话级，切换会话互不污染）。 */
export type AIGenerationStatus = "idle" | "thinking" | "generating";

/**
 * 契约约束（首期）：同一个 conversation 同一时刻只允许存在一个活动生成流程。
 * 会话内的 generation / message-block / complete 事件按剧情帧顺序串行驱动；
 * 不支持同一会话并行生成多条 Assistant 消息（当前 State 模型每会话仅一个 generationStatus）。
 */

export type AIMessageRole = "user" | "assistant";

/** 内容块：普通文本 / 代码块 / 附件；消息统一用 blocks 表达，不另设 content。 */
export type AIContentBlock =
  | { type: "text"; content: string }
  | { type: "code"; language: string; content: string }
  | { type: "attachment"; name: string };

export interface AIMessage {
  id: string;
  role: AIMessageRole;
  blocks: AIContentBlock[];
  status?: "complete" | "streaming";
}

export interface AIConversation {
  id: string;
  title: string;
  messages: AIMessage[];
  generationStatus: AIGenerationStatus;
}

/** AI 客户端实例状态（纯可序列化数据）。 */
export interface AIClientState {
  conversations: AIConversation[];
  activeConversationId: string | null;
}

export type AIClientCommand =
  | { type: "aiclient:create-conversation"; payload: { id: string; title: string } }
  | { type: "aiclient:switch-conversation"; payload: { id: string } }
  | { type: "aiclient:append-message"; payload: { conversationId?: string; message: AIMessage } }
  | {
      type: "aiclient:append-message-block";
      payload: { conversationId: string; messageId: string; block: AIContentBlock };
    }
  | {
      type: "aiclient:set-generation";
      payload: { conversationId: string; status: AIGenerationStatus };
    }
  | { type: "aiclient:complete-message"; payload: { conversationId: string; messageId: string } };
