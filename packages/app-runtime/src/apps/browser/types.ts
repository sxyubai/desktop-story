/** 搜索结果条目。 */
export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

/** 论坛回复。 */
export interface ForumPost {
  author: string;
  body: string;
}

/** 页面判别联合：每种页面带各自结构化 data，替代宽泛 Record<string, unknown>。 */
export type BrowserPage =
  | { type: "home"; data: { greeting: string } }
  | { type: "search-results"; data: { query: string; results: SearchResult[] } }
  | { type: "article"; data: { title: string; author: string; paragraphs: string[] } }
  | { type: "forum"; data: { title: string; posts: ForumPost[] } }
  | { type: "error"; data: { code: string; message: string } };

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  page: BrowserPage;
  loading: boolean;
}

/** 浏览器实例状态（纯可序列化数据）。 */
export interface BrowserState {
  tabs: BrowserTab[];
  activeTabId: string | null;
}

/**
 * 剧情编写规范（首期）：预编排的 Browser 事件应显式提供 `tabId`，避免事件目标依赖活动标签页的历史状态。
 * 归约层面保留缺省到当前活动标签的兜底（与 switch-tab 一致），但剧情事件优先显式指定。
 */

export type BrowserCommand =
  | {
      type: "browser:open-tab";
      payload: { id: string; title: string; url: string; page: BrowserPage };
    }
  | { type: "browser:close-tab"; payload: { id: string } }
  | { type: "browser:switch-tab"; payload: { id: string } }
  | {
      type: "browser:navigate";
      // 第一阶段：只更换地址并由 Reducer 固定置加载态；页面内容由后续 set-page 落地。
      // loading 不允许外部覆盖：navigate 固定 true，set-page 固定 false。
      payload: { tabId?: string; url: string };
    }
  | {
      type: "browser:set-page";
      // 第二阶段：提交页面内容并由 Reducer 固定结束加载态。
      payload: { tabId?: string; page: BrowserPage };
    };
