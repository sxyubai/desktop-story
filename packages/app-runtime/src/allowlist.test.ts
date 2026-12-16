import { describe, it, expect } from "vitest";
import { emptyAllowlist, isAllowedOnContext, listAllowed, type SystemAllowlist } from "./allowlist";

const ALLOWLIST: SystemAllowlist = {
  host: ["remote-control", "aiclient"],
  guest: ["notepad"],
};

describe("系统级 allowlist 判定", () => {
  it("空 allowlist 两个上下文均无可⽤应⽤", () => {
    const empty = emptyAllowlist();
    expect(isAllowedOnContext(empty, "host", "chat")).toBe(false);
    expect(isAllowedOnContext(empty, "guest", "chat")).toBe(false);
  });

  it("按上下文判定可用 appType，跨上下文不串扰", () => {
    expect(isAllowedOnContext(ALLOWLIST, "host", "aiclient")).toBe(true);
    expect(isAllowedOnContext(ALLOWLIST, "host", "notepad")).toBe(false);
    expect(isAllowedOnContext(ALLOWLIST, "guest", "notepad")).toBe(true);
    expect(isAllowedOnContext(ALLOWLIST, "guest", "remote-control")).toBe(false);
  });

  it("未列入清单的 appType 在两个上下文均不可⽤", () => {
    expect(isAllowedOnContext(ALLOWLIST, "host", "browser")).toBe(false);
    expect(isAllowedOnContext(ALLOWLIST, "guest", "browser")).toBe(false);
  });

  it("listAllowed 返回确定性字典序清单", () => {
    const list = { host: ["b-app", "a-app", "c-app"], guest: [] };
    expect(listAllowed(list, "host")).toEqual(["a-app", "b-app", "c-app"]);
  });
});
