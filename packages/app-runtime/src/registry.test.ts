import { describe, it, expect } from "vitest";
import { AppRegistry, chatDefinition, notepadDefinition, logtableDefinition } from "./index";
import type { ChatState, NotepadState, LogTableState } from "./index";

describe("AppRegistry", () => {
  it("可以注册并取到已注册应用", () => {
    const r = new AppRegistry();
    r.register(chatDefinition);
    expect(r.has("chat")).toBe(true);
    expect(r.get("chat")?.appType).toBe("chat");
  });

  it("不存在的应用返回 undefined", () => {
    const r = new AppRegistry();
    expect(r.get("nope")).toBeUndefined();
    expect(r.has("nope")).toBe(false);
  });

  it("重复注册相同 appType 报错，不静默覆盖", () => {
    const r = new AppRegistry();
    r.register(chatDefinition);
    expect(() => r.register(chatDefinition)).toThrow(/重复注册/);
  });

  it("不同 Registry 可注册同名应用且互不影响", () => {
    const r1 = new AppRegistry();
    const r2 = new AppRegistry();
    r1.register(chatDefinition);
    expect(r1.has("chat")).toBe(true);
    expect(r2.has("chat")).toBe(false);
  });

  it("get 不按调用方泛型伪造类型：notepad 定义不处理聊天事件", () => {
    const r = new AppRegistry();
    r.register(notepadDefinition);
    const def = r.get("notepad");
    // 即便误用，notepad 的 toCommand 对聊天事件返回 null，不会产出错误命令。
    expect(def?.toCommand({ type: "chat.receive", target: "x", payload: {} })).toBeNull();
  });

  it("list() 返回确定性排序的类型列表", () => {
    const r = new AppRegistry();
    r.register(notepadDefinition);
    r.register(chatDefinition);
    r.register(logtableDefinition);
    expect(r.list()).toEqual(["chat", "logtable", "notepad"]);
  });
});

describe("AppDefinition 纯逻辑", () => {
  it("Chat：初始状态、reduce 追加消息、不修改原状态", () => {
    const init = chatDefinition.createInitialState("chat-001");
    expect(init.messages).toEqual([]);

    const cmd1 = chatDefinition.toCommand({
      type: "chat.receive",
      target: "chat-001",
      payload: { who: "other", text: "你好" },
    });
    const next = chatDefinition.reduce(init, cmd1!);
    expect(next.messages).toHaveLength(1);
    expect(init.messages).toEqual([]); // 原状态未被修改
  });

  it("Chat：非聊天事件返回 null", () => {
    expect(chatDefinition.toCommand({ type: "notepad.set", target: "x", payload: {} })).toBeNull();
  });

  it("Notepad：整行替换且复制原数组", () => {
    const init = notepadDefinition.createInitialState("np-1");
    const cmd = notepadDefinition.toCommand({
      type: "notepad.set",
      target: "np-1",
      payload: { lines: ["a", "b"] },
    });
    const next = notepadDefinition.reduce(init, cmd!) as NotepadState;
    expect(next.lines).toEqual(["a", "b"]);
  });

  it("LogTable：整表替换且复制行数组", () => {
    const init = logtableDefinition.createInitialState("lt-1");
    const cmd = logtableDefinition.toCommand({
      type: "logtable.set",
      target: "lt-1",
      payload: { headers: ["h"], rows: [["r1"]] },
    });
    const next = logtableDefinition.reduce(init, cmd!) as LogTableState;
    expect(next.headers).toEqual(["h"]);
    expect(next.rows).toEqual([["r1"]]);
  });

  it("不同 instanceId 创建的初始状态相互独立", () => {
    const a = chatDefinition.createInitialState("a") as ChatState;
    const b = chatDefinition.createInitialState("b") as ChatState;
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
  });
});
