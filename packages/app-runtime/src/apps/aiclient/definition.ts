import type { AppDefinition } from "../../types";
import type { AIClientCommand, AIClientState, AIConversation } from "./types";

const emptyConversation = (id: string, title: string): AIConversation => ({
  id,
  title,
  messages: [],
  generationStatus: "idle",
});

/** 取目标会话 id：显式 conversationId 优先，否则当前活动会话。 */
function targetId(state: AIClientState, conversationId?: string): string | null {
  return conversationId ?? state.activeConversationId;
}

/**
 * AI 客户端纯逻辑：会话 / 消息 / 生成状态归约。
 * 消息 ID、内容增量、状态切换均由事件提供；reduce 不生成随机 ID、不触发网络。
 */
export const aiclientDefinition: AppDefinition<AIClientState, AIClientCommand> = {
  appType: "aiclient",

  createInitialState: () => ({ conversations: [], activeConversationId: null }),

  reduce: (state, command) => {
    switch (command.type) {
      case "aiclient:create-conversation": {
        const { id, title } = command.payload;
        if (state.conversations.some((c) => c.id === id)) return state;
        return {
          conversations: [...state.conversations, emptyConversation(id, title)],
          activeConversationId: id,
        };
      }

      case "aiclient:switch-conversation": {
        const { id } = command.payload;
        if (!state.conversations.some((c) => c.id === id)) return state;
        return { ...state, activeConversationId: id };
      }

      case "aiclient:append-message": {
        const { conversationId, message } = command.payload;
        const cid = targetId(state, conversationId);
        if (cid === null) return state;
        const conversations = state.conversations.map((c) =>
          c.id === cid ? { ...c, messages: [...c.messages, message] } : c,
        );
        if (conversations === state.conversations) return state;
        return { ...state, conversations };
      }

      case "aiclient:append-message-block": {
        // 异步增量事件：会话目标必填，不落到活动会话。
        const { conversationId, messageId, block } = command.payload;
        if (!state.conversations.some((c) => c.id === conversationId)) return state;
        const conversations = state.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          const messages = c.messages.map((m) =>
            m.id === messageId ? { ...m, blocks: [...m.blocks, block] } : m,
          );
          return { ...c, messages };
        });
        return { ...state, conversations };
      }

      case "aiclient:set-generation": {
        // 会话生成阶段：会话目标必填，不落到活动会话。
        const { conversationId, status } = command.payload;
        if (!state.conversations.some((c) => c.id === conversationId)) return state;
        const conversations = state.conversations.map((c) =>
          c.id === conversationId ? { ...c, generationStatus: status } : c,
        );
        return { ...state, conversations };
      }

      case "aiclient:complete-message": {
        // 完成指定消息：会话目标必填；消息置 complete，本次生成阶段结束，会话状态恢复 idle。
        const { conversationId, messageId } = command.payload;
        if (!state.conversations.some((c) => c.id === conversationId)) return state;
        const conversations = state.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          const messages = c.messages.map((m) =>
            m.id === messageId ? { ...m, status: "complete" as const } : m,
          );
          return { ...c, messages, generationStatus: "idle" as const };
        });
        return { ...state, conversations };
      }

      default:
        return state;
    }
  },

  toCommand: (event) => {
    switch (event.type) {
      case "aiclient.create-conversation":
        return { type: "aiclient:create-conversation", payload: event.payload } as AIClientCommand;
      case "aiclient.switch-conversation":
        return { type: "aiclient:switch-conversation", payload: event.payload } as AIClientCommand;
      case "aiclient.message":
        return { type: "aiclient:append-message", payload: event.payload } as AIClientCommand;
      case "aiclient.message-block":
        return { type: "aiclient:append-message-block", payload: event.payload } as AIClientCommand;
      case "aiclient.generation":
        return { type: "aiclient:set-generation", payload: event.payload } as AIClientCommand;
      case "aiclient.complete":
        return { type: "aiclient:complete-message", payload: event.payload } as AIClientCommand;
      default:
        return null;
    }
  },
};
