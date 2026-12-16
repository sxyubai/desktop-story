import { describe, it, expect } from "vitest";
import { parseTarget, type TargetContext } from "./resolveTarget";

/** 构造解析上下文：Host 实例 qq / ai1 / rc1，Guest xp-01（内有 notepad-1）。 */
function mkContext(): TargetContext {
  return {
    guestIds: new Set(["xp-01"]),
    hostAppIds: new Set(["qq", "ai1", "rc1"]),
    guestAppIdsBySystem: { "xp-01": new Set(["notepad-1"]) },
  };
}

describe("旧版无前缀 target 兼容", () => {
  it("旧版 App Instance ID 解析为 Host 实例", () => {
    expect(parseTarget("qq", mkContext())).toEqual({ kind: "host-instance", instanceId: "qq" });
    expect(parseTarget("ai1", mkContext())).toEqual({ kind: "host-instance", instanceId: "ai1" });
  });

  it("旧版特殊 target candidate 保持全局语义，不误判为实例", () => {
    const res = parseTarget("candidate", mkContext());
    expect(res).toEqual({ kind: "host-global", target: "candidate" });
  });

  it("cursor 独立兼容：不被解析为普通 App Instance ID，保持 Host 全局语义", () => {
    const res = parseTarget("cursor", mkContext());
    expect(res).toEqual({ kind: "host-global", target: "cursor" });
    expect(res.kind).not.toBe("host-instance");
  });

  it("不存在的旧版 Host 实例被拒绝，不静默回退", () => {
    expect(parseTarget("ghost", mkContext()).kind).toBe("invalid");
  });
});

describe("显式 host: 命名空间", () => {
  it("host:<id> 解析为 Host 实例", () => {
    expect(parseTarget("host:qq", mkContext())).toEqual({ kind: "host-instance", instanceId: "qq" });
  });

  it("host:desktop 解析为 Host 桌面级目标", () => {
    expect(parseTarget("host:desktop", mkContext())).toEqual({ kind: "host-desktop" });
  });

  it("host: 不存在实例被拒绝", () => {
    expect(parseTarget("host:ghost", mkContext()).kind).toBe("invalid");
  });

  it("host: 段数错误被拒绝", () => {
    expect(parseTarget("host:", mkContext()).kind).toBe("invalid");
    expect(parseTarget("host:a:b", mkContext()).kind).toBe("invalid");
  });
});

describe("显式 guest: 命名空间", () => {
  it("guest:<id>:<instance> 解析为 Guest 实例", () => {
    expect(parseTarget("guest:xp-01:notepad-1", mkContext())).toEqual({
      kind: "guest-instance",
      guestSystemId: "xp-01",
      instanceId: "notepad-1",
    });
  });

  it("guest:<id>:desktop 解析为 Guest 桌面级目标", () => {
    expect(parseTarget("guest:xp-01:desktop", mkContext())).toEqual({
      kind: "guest-desktop",
      guestSystemId: "xp-01",
    });
  });

  it("不存在的 Guest 被拒绝，不回退 Host", () => {
    expect(parseTarget("guest:ghost:notepad-1", mkContext()).kind).toBe("invalid");
  });

  it("Guest 存在但该 Guest 内实例不存在被拒绝（两层存在性校验）", () => {
    const res = parseTarget("guest:xp-01:not-existing-app", mkContext());
    expect(res.kind).toBe("invalid");
  });

  it("Guest 存在且实例存在才接受", () => {
    expect(parseTarget("guest:xp-01:notepad-1", mkContext()).kind).toBe("guest-instance");
  });

  it("guest: 段数错误被拒绝", () => {
    expect(parseTarget("guest:", mkContext()).kind).toBe("invalid");
    expect(parseTarget("guest:xp-01", mkContext()).kind).toBe("invalid");
    expect(parseTarget("guest:xp-01:a:b", mkContext()).kind).toBe("invalid");
  });

  it("Host 与 Guest 同名实例不串扰", () => {
    const ctx: TargetContext = {
      guestIds: new Set(["xp-01"]),
      hostAppIds: new Set(["qq", "ai1", "rc1", "note-1"]),
      guestAppIdsBySystem: { "xp-01": new Set(["note-1"]) },
    };
    const hostNote = parseTarget("note-1", ctx);
    const guestNote = parseTarget("guest:xp-01:note-1", ctx);
    expect(hostNote).toEqual({ kind: "host-instance", instanceId: "note-1" });
    expect(guestNote).toEqual({ kind: "guest-instance", guestSystemId: "xp-01", instanceId: "note-1" });
  });
});

describe("保留字与格式错误", () => {
  it("无前缀 desktop 为保留字，不解释为应用实例", () => {
    expect(parseTarget("desktop", mkContext()).kind).toBe("invalid");
  });

  it("未知命名空间前缀被拒绝", () => {
    expect(parseTarget("foo:bar", mkContext()).kind).toBe("invalid");
  });

  it("空 target 被拒绝", () => {
    expect(parseTarget("", mkContext()).kind).toBe("invalid");
    expect(parseTarget("   ", mkContext()).kind).toBe("invalid");
  });

  it("实例 ID 占用 desktop 保留字被拒绝", () => {
    const ctx: TargetContext = {
      guestIds: new Set(["xp-01"]),
      hostAppIds: new Set(["qq", "ai1", "rc1", "desktop"]),
      guestAppIdsBySystem: {},
    };
    // host:desktop 仍是桌面级，不落到实例。
    expect(parseTarget("host:desktop", ctx)).toEqual({ kind: "host-desktop" });
  });
});
