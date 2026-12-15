import type { DesktopIcon } from "@dss/core";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { HostDesktopIcon } from "./HostDesktopIcon";

interface HostDesktopIconLayerProps {
  icons: DesktopIcon[];
  tokens: Win11ThemeTokens;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onLaunch: (icon: DesktopIcon) => void;
}

/** 桌面图标布局层：按图标声明的逻辑坐标排布，处理选中与双击启动。 */
export function HostDesktopIconLayer({
  icons,
  tokens,
  selectedId,
  onSelect,
  onLaunch,
}: HostDesktopIconLayerProps) {
  return (
    <div className="host-icon-layer">
      {icons.map((icon) => (
        <HostDesktopIcon
          key={icon.id}
          icon={icon}
          selected={selectedId === icon.id}
          tokens={tokens}
          onSelect={onSelect}
          onLaunch={onLaunch}
        />
      ))}
    </div>
  );
}
