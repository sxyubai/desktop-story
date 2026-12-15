import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import type { AppInstanceState } from "@dss/story-runtime";
import type { ChatState, NotepadState, LogTableState } from "@dss/app-runtime";
import { renderInstance } from "./rendererRegistry";
import { ChatRenderer } from "./ChatRenderer";
import { NotepadRenderer } from "./NotepadRenderer";
import { LogTableRenderer } from "./LogTableRenderer";

function instance<T>(appType: string, instanceId: string, state: T): AppInstanceState<T> {
  return { appType, instanceId, state };
}

describe("Renderers 只渲染状态、不改状态", () => {
  it("ChatRenderer 渲染消息文本", () => {
    const state: ChatState = { messages: [{ who: "other", text: "房租 600" }] };
    const html = renderToString(<ChatRenderer state={state} />);
    expect(html).toContain("房租 600");
    expect(state.messages).toHaveLength(1);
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

describe("renderInstance 适配器类型守卫", () => {
  it("正确接收 ChatState 并渲染", () => {
    const el = renderInstance(instance<ChatState>("chat", "c1", {
      messages: [{ who: "other", text: "你好" }],
    }));
    expect(renderToString(el)).toContain("你好");
  });

  it("chat 收到 NotepadState 被守卫拒绝（返回空）", () => {
    const el = renderInstance(
      instance<NotepadState>("chat", "c1", { lines: ["a"] }),
    );
    expect(renderToString(el)).toBe("");
  });

  it("notepad 收到 ChatState 被守卫拒绝（返回空）", () => {
    const el = renderInstance(
      instance<ChatState>("notepad", "n1", { messages: [] }),
    );
    expect(renderToString(el)).toBe("");
  });

  it("未注册 appType 返回空", () => {
    const el = renderInstance(instance("unknown", "x1", {}));
    expect(renderToString(el)).toBe("");
  });
});
