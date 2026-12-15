import { describe, it, expect } from "vitest";
import { hostIconEntry, HOST_ICON_MAP } from "./hostIconMap";

describe("Host 图标映射", () => {
  it("已注册应用图标映射到真实 appType，且占位标志为 false", () => {
    for (const id of [
      "chat",
      "notepad",
      "logtable",
      "aiclient",
      "browser",
      "file-explorer",
      "remote-control",
    ]) {
      const entry = hostIconEntry(id);
      expect(entry).toBeDefined();
      expect(entry?.placeholder).toBe(false);
      expect(entry?.appType).not.toBeNull();
      expect(entry?.bounds.width).toBeGreaterThan(0);
      expect(entry?.bounds.height).toBeGreaterThan(0);
    }
  });

  it("未实现入口为占位：appType 为 null，不启动", () => {
    const entry = hostIconEntry("thispc");
    expect(entry?.placeholder).toBe(true);
    expect(entry?.appType).toBeNull();
  });

  it("未登记图标返回 undefined", () => {
    expect(hostIconEntry("unknown-app")).toBeUndefined();
  });

  it("映射表不引入未登记的应用类型", () => {
    const appTypes = Object.values(HOST_ICON_MAP)
      .map((e) => e.appType)
      .filter((t): t is string => t !== null);
    expect(appTypes).toEqual([
      "chat",
      "notepad",
      "logtable",
      "aiclient",
      "browser",
      "file-explorer",
      "remote-control",
    ]);
  });
});
