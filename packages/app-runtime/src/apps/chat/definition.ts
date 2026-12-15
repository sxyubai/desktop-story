import type { AppDefinition } from "../../types";
import type { ChatCommand, ChatState } from "./types";

/**
 * 聊天应用纯逻辑：接收 / 发送消息统一归约为追加一条消息。
 * 事件适配集中在 toCommand，Runtime 不感知消息内部结构。
 */
export const chatDefinition: AppDefinition<ChatState, ChatCommand> = {
  appType: "chat",

  createInitialState: () => ({ messages: [] }),

  reduce: (state, command) => {
    if (command.type === "chat:message") {
      return { messages: [...state.messages, command.payload] };
    }
    return state;
  },

  toCommand: (event) => {
    if (event.type !== "chat.receive" && event.type !== "chat.send") return null;
    return { type: "chat:message", payload: event.payload } as ChatCommand;
  },
};
