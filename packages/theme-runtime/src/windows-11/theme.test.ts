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
    expect(win11Tokens.startMenu).toBeDefined();
    expect(win11Tokens.taskbar).toBeDefined();
    expect(win11Tokens.desktopIcon).toBeDefined();
    expect(win11Tokens.surface).toBeDefined();
    expect(win11Tokens.window).toBeDefined();
    expect(win11Tokens.animation).toBeDefined();
  });
});
