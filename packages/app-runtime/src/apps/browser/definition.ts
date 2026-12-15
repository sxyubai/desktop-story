import type { AppDefinition } from "../../types";
import type { BrowserCommand, BrowserState, BrowserTab } from "./types";

/** 取目标标签：显式 tabId 优先，否则当前活动标签。 */
function targetTabId(state: BrowserState, tabId?: string): string | null {
  return tabId ?? state.activeTabId;
}

/**
 * 浏览器纯逻辑：标签页 / 地址 / 页面数据 / 加载态归约。
 * 标签 ID、页面内容均由事件提供；不接真实网络，不写任意 HTML。
 */
export const browserDefinition: AppDefinition<BrowserState, BrowserCommand> = {
  appType: "browser",

  createInitialState: () => ({ tabs: [], activeTabId: null }),

  reduce: (state, command) => {
    switch (command.type) {
      case "browser:open-tab": {
        const { id, title, url, page } = command.payload;
        if (state.tabs.some((t) => t.id === id)) return state;
        const tab: BrowserTab = { id, title, url, page, loading: false };
        return { tabs: [...state.tabs, tab], activeTabId: id };
      }

      case "browser:close-tab": {
        const { id } = command.payload;
        if (!state.tabs.some((t) => t.id === id)) return state;
        const tabs = state.tabs.filter((t) => t.id !== id);
        let activeTabId = state.activeTabId;
        if (activeTabId === id) {
          activeTabId = tabs.length ? tabs[tabs.length - 1].id : null;
        }
        return { tabs, activeTabId };
      }

      case "browser:switch-tab": {
        const { id } = command.payload;
        if (!state.tabs.some((t) => t.id === id)) return state;
        return { ...state, activeTabId: id };
      }

      case "browser:navigate": {
        // 第一阶段：更换地址并进入加载态；页面内容保留，待 set-page 落地。
        const { tabId, url, loading } = command.payload;
        const tid = targetTabId(state, tabId);
        if (tid === null) return state;
        const tabs = state.tabs.map((t) =>
          t.id === tid ? { ...t, url, loading: loading ?? true } : t,
        );
        if (tabs === state.tabs) return state;
        return { ...state, tabs };
      }

      case "browser:set-page": {
        // 第二阶段：提交页面内容并结束加载态。
        const { tabId, page, loading } = command.payload;
        const tid = targetTabId(state, tabId);
        if (tid === null) return state;
        const tabs = state.tabs.map((t) =>
          t.id === tid ? { ...t, page, loading: loading ?? false } : t,
        );
        return { ...state, tabs };
      }

      default:
        return state;
    }
  },

  toCommand: (event) => {
    switch (event.type) {
      case "browser.open-tab":
        return { type: "browser:open-tab", payload: event.payload } as BrowserCommand;
      case "browser.close-tab":
        return { type: "browser:close-tab", payload: event.payload } as BrowserCommand;
      case "browser.switch-tab":
        return { type: "browser:switch-tab", payload: event.payload } as BrowserCommand;
      case "browser.navigate":
        return { type: "browser:navigate", payload: event.payload } as BrowserCommand;
      case "browser.set-page":
        return { type: "browser:set-page", payload: event.payload } as BrowserCommand;
      default:
        return null;
    }
  },
};
