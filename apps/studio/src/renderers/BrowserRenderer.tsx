import type { BrowserState, BrowserPage } from "@dss/app-runtime";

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

/** 浏览器渲染器：标签页 + 地址 + 当前页面内容，只读状态。 */
export function BrowserRenderer({ state }: { state: BrowserState }) {
  const tabs = state?.tabs ?? [];
  const active = tabs.find((t) => t.id === state.activeTabId);
  return (
    <div className="br-body">
      <div className="br-tabs">
        {tabs.map((t) => (
          <span key={t.id} className={`br-tab ${t.id === state.activeTabId ? "active" : ""}`}>
            {t.title}
          </span>
        ))}
      </div>
      {active ? (
        <>
          <div className="br-address">{active.loading ? "加载中…" : active.url}</div>
          <PageView page={active.page} />
        </>
      ) : (
        <div className="br-empty">无标签页</div>
      )}
    </div>
  );
}
