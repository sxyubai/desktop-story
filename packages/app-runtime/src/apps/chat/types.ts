/** 聊天应用状态。 */
export interface ChatMessage {
  who: "me" | "ai" | "other";
  text: string;
  thinking?: number;
  tool?: string;
}

export interface ChatState {
  messages: ChatMessage[];
}

/** 聊天应用命令。 */
export type ChatCommand =
  | { type: "chat:message"; payload: ChatMessage };
