import { describe, it, expect } from "vitest";
import {
  createEmptyDesktopContext,
  createInitialGuestSystem,
  hostContextFromLegacy,
  buildAggregateState,
  type DesktopContext,
  type GuestInitConfig,
} from "./aggregate";
import type { AppInstanceState, EngineState as LegacyEngineState } from "./reducer";

/** 构造一个 Host App 实例状态。 */
function mkHostApp(instanceId: string): AppInstanceState {
  return { appType: "remote-control", instanceId, state: { device: { id: instanceId } } };
}

/** 构造 Host DesktopContext，预置指定 App 实例表。 */
function mkHostContext(apps: Record<string, AppInstanceState>): DesktopContext {
  return { ...createEmptyDesktopContext(), apps };
}

const XP_CONFIG: GuestInitConfig = {
  guestSystemId: "xp-01",
  osType: "windows-xp",
  resolution: { width: 1024, height: 768 },
};

describe("Guest 初始化确定性", () => {
  it("合法配置创建空 Guest 上下文，保留分辨率与 OS 类型", () => {
    const created = createInitialGuestSystem(XP_CONFIG);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const guest = created.value;
    expect(guest.osType).toBe("windows-xp");
    expect(guest.resolution).toEqual({ width: 1024, height: 768 });
    expect(guest.context.apps).toEqual({});
    expect(guest.context.mouse).toEqual({ x: 0, y: 0 });
    expect(guest.context.candidate).toEqual({ visible: false, pinyin: "", options: [], emptyDelay: 0 });
    // Guest 对象内不保留 id 字段（Record key 为唯一 ID）。
    expect(guest).not.toHaveProperty("id");
  });

  it("非法分辨率被原子拒绝：零 / 负 / 非整数 / 非安全整数", () => {
    const cases = [
      { width: 0, height: 768 },
      { width: 1024, height: -1 },
      { width: 1024.5, height: 768 },
      { width: Number.MAX_SAFE_INTEGER + 1, height: 768 },
    ];
    for (const resolution of cases) {
      const created = createInitialGuestSystem({ ...XP_CONFIG, resolution });
      expect(created.ok).toBe(false);
    }
  });

  it("空 Guest ID 与非法 osType 被拒绝", () => {
    expect(createInitialGuestSystem({ ...XP_CONFIG, guestSystemId: "  " }).ok).toBe(false);
    expect(createInitialGuestSystem({ ...XP_CONFIG, osType: "windows-98" as "windows-xp" }).ok).toBe(
      false,
    );
  });
});

describe("聚合 Fixture 初始化（原子契约）", () => {
  it("确定性构建 Host + Guest + 已绑定 Session，结构字段正确", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const result = buildAggregateState({
      host,
      guests: [XP_CONFIG],
      sessions: [{ sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: "xp-01" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const engine = result.value;
    expect(engine.host).toEqual(host);
    // Fixture 输出与输入不共享嵌套可变引用。
    expect(engine.host).not.toBe(host);
    expect(engine.host.desktop).not.toBe(host.desktop);
    expect(engine.host.apps).not.toBe(host.apps);
    expect(Object.keys(engine.guestSystems)).toEqual(["xp-01"]);
    expect(Object.keys(engine.remoteSessions)).toEqual(["sess-1"]);
    expect(engine.remoteSessions["sess-1"]).toEqual({ remoteAppInstanceId: "rc1", guestSystemId: "xp-01" });
    expect(engine.focusSpace).toEqual({ kind: "host" });
    expect(engine.pointerCapture).toBeNull();
    // Session / Guest 对象内不保留 id 字段。
    expect(engine.remoteSessions["sess-1"]).not.toHaveProperty("id");
    expect(engine.guestSystems["xp-01"]).not.toHaveProperty("id");
  });

  it("guestSystemId 为 null 表示合法的尚未关联 Guest Session", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const result = buildAggregateState({
      host,
      sessions: [{ sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: null }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.remoteSessions["sess-1"].guestSystemId).toBeNull();
  });

  it("Session 引用不存在的 Guest 被拒绝", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const result = buildAggregateState({
      host,
      guests: [XP_CONFIG],
      sessions: [{ sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: "ghost" }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Guest 不存在");
  });

  it("Session 引用不存在于 Host 的 Remote App 被拒绝", () => {
    const host = mkHostContext({});
    const result = buildAggregateState({
      host,
      sessions: [{ sessionId: "sess-1", remoteAppInstanceId: "missing", guestSystemId: null }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Remote App 实例不存在");
  });

  it("同一 Remote App 不得被两个 Session 绑定", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const result = buildAggregateState({
      host,
      sessions: [
        { sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: null },
        { sessionId: "sess-2", remoteAppInstanceId: "rc1", guestSystemId: null },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("已被另一个 Session 绑定");
  });

  it("Guest ID 与 Session ID 重复被拒绝", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const dupGuest = buildAggregateState({
      host,
      guests: [XP_CONFIG, { ...XP_CONFIG, guestSystemId: "xp-01" }],
    });
    expect(dupGuest.ok).toBe(false);

    const dupSession = buildAggregateState({
      host,
      sessions: [
        { sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: null },
        { sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: null },
      ],
    });
    expect(dupSession.ok).toBe(false);
  });

  it("失败为原子拒绝：不产生部分 Guest/Session，也不改输入 Host", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const beforeHost = JSON.stringify(host);
    const result = buildAggregateState({
      host,
      guests: [XP_CONFIG],
      sessions: [{ sessionId: "sess-1", remoteAppInstanceId: "ghost", guestSystemId: "xp-01" }],
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(host)).toBe(beforeHost);
  });
});

describe("Host / Guest 上下文隔离", () => {
  it("两个 Guest 上下文互不共享可变引用", () => {
    const a = createInitialGuestSystem(XP_CONFIG);
    const b = createInitialGuestSystem({ ...XP_CONFIG, guestSystemId: "xp-02" });
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.value.context).not.toBe(b.value.context);
    expect(a.value.context.apps).not.toBe(b.value.context.apps);
    expect(a.value.context.desktop).not.toBe(b.value.context.desktop);
  });

  it("Host 与 Guest 的 apps / mouse / candidate 互不引用", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const created = createInitialGuestSystem(XP_CONFIG);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const guest = created.value.context;
    expect(host.apps).not.toBe(guest.apps);
    expect(host.mouse).not.toBe(guest.mouse);
    expect(host.candidate).not.toBe(guest.candidate);
  });

  it("Guest 鼠标 / 候选容器保持独立空值，不被 Host 特殊状态串入", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    host.mouse = { x: 321, y: 654 };
    host.candidate = { visible: true, pinyin: "ni", options: ["你好"], emptyDelay: 0 };
    const created = createInitialGuestSystem(XP_CONFIG);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const guest = created.value.context;
    expect(guest.mouse).toEqual({ x: 0, y: 0 });
    expect(guest.candidate).toEqual({ visible: false, pinyin: "", options: [], emptyDelay: 0 });
  });

  it("聚合状态可 JSON 序列化并往返一致", () => {
    const host = mkHostContext({ rc1: mkHostApp("rc1") });
    const result = buildAggregateState({
      host,
      guests: [XP_CONFIG],
      sessions: [{ sessionId: "sess-1", remoteAppInstanceId: "rc1", guestSystemId: "xp-01" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const roundTrip = JSON.parse(JSON.stringify(result.value));
    expect(roundTrip).toEqual(result.value);
  });
});

describe("旧单桌面 → Host 上下文适配层", () => {
  it("旧 EngineState 字段映射到 host DesktopContext，且不共享嵌套可变引用", () => {
    const legacy: LegacyEngineState = {
      desktop: { windows: { windows: {}, order: [], activeId: null }, desktop: { icons: [] } },
      apps: { qq: mkHostApp("qq") },
      candidate: { visible: true, pinyin: "ni", options: ["你好"], emptyDelay: 0 },
      mouse: { x: 12, y: 34 },
    };
    const host = hostContextFromLegacy(legacy);
    // 值映射正确。
    expect(host.desktop).toEqual(legacy.desktop);
    expect(host.apps).toEqual(legacy.apps);
    expect(host.mouse).toEqual(legacy.mouse);
    expect(host.candidate).toEqual(legacy.candidate);
    // 嵌套对象引用隔离：WM 状态、实例表、鼠标、候选条均不共享。
    expect(host.desktop).not.toBe(legacy.desktop);
    expect(host.apps).not.toBe(legacy.apps);
    expect(host.mouse).not.toBe(legacy.mouse);
    expect(host.candidate).not.toBe(legacy.candidate);
    expect(host.apps.qq).not.toBe(legacy.apps.qq);
  });

  it("适配后修改旧状态嵌套对象不会污染聚合 Host Context", () => {
    const legacy: LegacyEngineState = {
      desktop: { windows: { windows: {}, order: [], activeId: null }, desktop: { icons: [] } },
      apps: { qq: mkHostApp("qq") },
      candidate: { visible: false, pinyin: "", options: [], emptyDelay: 0 },
      mouse: { x: 0, y: 0 },
    };
    const host = hostContextFromLegacy(legacy);
    legacy.mouse.x = 999;
    legacy.candidate.pinyin = "tampered";
    expect(host.mouse.x).toBe(0);
    expect(host.candidate.pinyin).toBe("");
  });
});
