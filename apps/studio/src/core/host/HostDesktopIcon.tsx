import type { DesktopIcon } from "@dss/core";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { hostIconEntry } from "./hostIconMap";

interface HostDesktopIconProps {
  icon: DesktopIcon;
  selected: boolean;
  tokens: Win11ThemeTokens;
  onSelect: (id: string) => void;
  onLaunch: (icon: DesktopIcon) => void;
}

/** 单个桌面图标：单击选中，双击启动；占位入口仅视觉。 */
export function HostDesktopIcon({
  icon,
  selected,
  tokens,
  onSelect,
  onLaunch,
}: HostDesktopIconProps) {
  const entry = hostIconEntry(icon.id);
  const glyph = entry?.placeholder ? "🗔" : "▣";
  return (
    <div
      className={`host-icon${selected ? " selected" : ""}`}
      style={{ left: icon.x, top: icon.y, width: tokens.desktopIcon.size + 24 }}
      onClick={() => onSelect(icon.id)}
      onDoubleClick={() => onLaunch(icon)}
    >
      <div
        className="host-icon-glyph"
        style={{
          width: tokens.desktopIcon.size,
          height: tokens.desktopIcon.size,
          background: selected ? tokens.desktopIcon.selectedBackground : undefined,
        }}
      >
        <span>{glyph}</span>
      </div>
      <div className="host-icon-label" style={{ color: tokens.desktopIcon.labelColor }}>
        {icon.label}
      </div>
    </div>
  );
}
