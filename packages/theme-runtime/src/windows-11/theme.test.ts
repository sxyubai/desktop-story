import { describe, it, expect } from "vitest";
import { getTheme } from "../registry";
import { win11Theme } from "./theme";
import { win11Tokens } from "./tokens";

describe("Windows 11 基础主题", () => {
  it("可经注册表取得，逻辑画布为 1920×1080", () => {
    const t = getTheme("windows-11");
    expect(t.id).toBe("windows-11");
    expect(t.stage).toEqual({ width: 1920, height: 1080 });
    expect(t).toBe(win11Theme);
  });

  it("XP 主题保持 1280×720 与原图标，未被 Win11 覆盖", () => {
    const xp = getTheme("windows-xp");
    expect(xp.stage).toEqual({ width: 1280, height: 720 });
    expect(xp.icons).toMatchObject({ qq: "🐧", word: "📄", media: "▶️", txt: "📝" });
  });

  it("Win11 Tokens 关键分组齐全", () => {
    expect(win11Tokens.wallpaper).toBeDefined();
    expect(win11Tokens.taskbar).toBeDefined();
    expect(win11Tokens.startMenu).toBeDefined();
    expect(win11Tokens.window).toBeDefined();
    expect(win11Tokens.controls).toBeDefined();
    expect(win11Tokens.icons).toBeDefined();
    expect(win11Tokens.typography).toBeDefined();
    expect(win11Tokens.effects).toBeDefined();
    expect(win11Tokens.surface).toBeDefined();
    expect(win11Tokens.animation).toBeDefined();
  });

  it("字体族唯一权威归 ThemeSpec.fontFamily；typography 不提供可独立生效字体族", () => {
    expect(typeof win11Theme.fontFamily).toBe("string");
    expect(win11Theme.fontFamily.length).toBeGreaterThan(0);
    expect((win11Tokens.typography as Record<string, unknown>).fontFamily).toBeUndefined();
  });

  it("任务栏 / 窗口重叠属性在 Tokens 内有权威取值", () => {
    expect(win11Tokens.taskbar.height).toBeGreaterThan(0);
    expect(win11Tokens.taskbar.background).toBeTruthy();
    expect(win11Tokens.window.titleBarHeight).toBeGreaterThan(0);
    expect(win11Tokens.window.radius).toBeGreaterThan(0);
  });
});
