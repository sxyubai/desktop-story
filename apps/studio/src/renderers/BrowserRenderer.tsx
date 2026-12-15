import { useEffect, useRef, useState } from "react";
import type { AppCommand, BrowserState, BrowserPage } from "@dss/app-runtime";

/** 页面数据只读渲染：按判别联合类型展示对应结构化内容。 */
function PageView({ page }: { page: BrowserPage }) {
  switch (page.type) {
    case "home":
      return <div className="br-home">{page.data.greeting}</div>;
    case "search-results":
      return (
        <div className="br-search">
          <div className="br-query">{page.data.query}</div>
          {page.data.results.map((r, i) => (
            <div key={i} className="br-result">
              <div className="br-result-title">{r.title}</div>
              <div className="br-result-snippet">{r.snippet}</div>
            </div>
          ))}
        </div>
      );
    case "article":
      return (
        <div className="br-article">
          <div className="br-article-title">{page.data.title}</div>
          <div className="br-article-author">{page.data.author}</div>
          {page.data.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      );
    case "forum":
      return (
        <div className="br-forum">
          <div className="br-forum-title">{page.data.title}</div>
          {page.data.posts.map((p, i) => (
            <div key={i} className="br-post">
              <div className="br-post-author">{p.author}</div>
              <div className="br-post-body">{p.body}</div>
            </div>
          ))}
        </div>
      );
    case "error":
      return (
        <div className="br-error">
          <div className="br-error-code">{page.data.code}</div>
          <div className="br-error-message">{page.data.message}</div>
        </div>
      );
    default:
      return null;
  }
}

interface BrowserRendererProps {
  state: BrowserState;
  /** 通用预览命令回调；Renderer 只发 Command，不直接修改 BrowserState。 */
  onCommand?: (command: AppCommand) => void;
}

/**
 * 生成预览新建标签候选 ID：组件内单调序号，对照当前实例已有标签查重避让。
 * 不用随机数 / 当前时间；重挂载后序号归零也能跳过已有冲突值。归约层同 id 去重兜底。
 */
export function nextPreviewTabId(existingIds: string[], seq: { current: number }): string {
  let candidate: string;
  do {
    seq.current += 1;
    candidate = `preview-tab-${seq.current}`;
  } while (existingIds.includes(candidate));
  return candidate;
}

/**
 * 浏览器渲染器：标签页 + 地址栏草稿 + 当前页面内容。
 * 标签切换 / 导航 / 新建标签经通用命令回调进入预览归约通道；地址栏草稿为组件本地 UI 临时态。
 * navigate 由归约固定进入加载态，set-page 落地页面并结束加载；不接真实网络、不写任意 HTML。
 */
export function BrowserRenderer({ state, onCommand }: BrowserRendererProps) {
  const tabs = state?.tabs ?? [];
  const active = tabs.find((t) => t.id === state.activeTabId);
  const [draft, setDraft] = useState(active?.url ?? "");
  const newTabSeq = useRef(0);

  // 切换活动标签或标签地址变化时，把地址栏草稿同步到当前标签地址。
  useEffect(() => {
    setDraft(active?.url ?? "");
  }, [state.activeTabId, active?.url]);

  const switchTab = (id: string) => {
    onCommand?.({ type: "browser:switch-tab", payload: { id } });
  };

  const navigate = () => {
    const url = draft.trim();
    if (!url) return;
    onCommand?.({ type: "browser:navigate", payload: { url } });
  };

  const openTab = () => {
    // 预览本地新建标签：id 用组件内单调序号，对照当前实例已有标签查重避让；
    // 不用随机数 / 当前时间；归约层同 id 去重兜底。重挂载后序号归零也能跳过已有冲突值。
    const id = nextPreviewTabId(
      tabs.map((t) => t.id),
      newTabSeq,
    );
    onCommand?.({
      type: "browser:open-tab",
      payload: {
        id,
        title: "新标签页",
        url: "",
        page: { type: "home", data: { greeting: "新标签页" } },
      },
    });
  };

  if (!active) {
    return (
      <div className="br-body">
        <div className="br-tabs">
          <button type="button" className="br-tab-add" onClick={openTab} title="新建标签页">
            +
          </button>
        </div>
        <div className="br-empty">无标签页</div>
      </div>
    );
  }

  return (
    <div className="br-body">
      <div className="br-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`br-tab${t.id === active.id ? " active" : ""}`}
            onClick={() => switchTab(t.id)}
          >
            <span className="br-tab-title">{t.title}</span>
          </button>
        ))}
        <button type="button" className="br-tab-add" onClick={openTab} title="新建标签页">
          +
        </button>
      </div>

      <div className="br-toolbar">
        <input
          className="br-address"
          value={draft}
          placeholder="搜索或输入网址…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") navigate();
          }}
        />
        <button type="button" className="br-go" onClick={navigate} title="前往">
          →
        </button>
      </div>

      <div className="br-page">
        {active.loading ? <div className="br-loading">加载中…</div> : <PageView page={active.page} />}
      </div>
    </div>
  );
}
