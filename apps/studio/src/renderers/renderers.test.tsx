import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import type { ChatState, NotepadState, LogTableState } from "@dss/app-runtime";
import { ChatRenderer } from "./ChatRenderer";
import { NotepadRenderer } from "./NotepadRenderer";
import { LogTableRenderer } from "./LogTableRenderer";

describe("Renderers 只渲染状态、不改状态", () => {
  it("ChatRenderer 渲染消息文本", () => {
    const state: ChatState = {
      messages: [{ who: "other", text: "房租 600" }],
    };
    const html = renderToString(<ChatRenderer state={state} />);
    expect(html).toContain("房租 600");
    expect(state.messages).toHaveLength(1); // 未被修改
  });

  it("NotepadRenderer 渲染每行", () => {
    const state: NotepadState = { lines: ["房租 600", "现金 190"] };
    const html = renderToString(<NotepadRenderer state={state} />);
    expect(html).toContain("房租 600");
    expect(html).toContain("现金 190");
  });

  it("LogTableRenderer 渲染表头与行", () => {
    const state: LogTableState = { headers: ["时间", "拼音"], rows: [["23:00:41", "bie ji"]] };
    const html = renderToString(<LogTableRenderer state={state} />);
    expect(html).toContain("时间");
    expect(html).toContain("bie ji");
  });

  it("LogTableRenderer 无表头时返回空", () => {
    const state: LogTableState = { headers: [], rows: [] };
    expect(renderToString(<LogTableRenderer state={state} />)).toBe("");
  });
});
