import type { ThemeSpec } from "@dss/core";
import type { DesktopIcon } from "@dss/core";
import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { HostWallpaper } from "./HostWallpaper";
import { HostDesktopIconLayer } from "./HostDesktopIconLayer";

interface HostDesktopProps {
  icons: DesktopIcon[];
  theme: ThemeSpec;
  tokens: Win11ThemeTokens;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onLaunch: (icon: DesktopIcon) => void;
}

/** Host 桌面层：壁纸 + 图标层。 */
export function HostDesktop({
  icons,
  theme,
  tokens,
  selectedId,
  onSelect,
  onLaunch,
}: HostDesktopProps) {
  return (
    <div className="host-desktop">
      <HostWallpaper theme={theme} />
      <HostDesktopIconLayer
        icons={icons}
        tokens={tokens}
        selectedId={selectedId}
        onSelect={onSelect}
        onLaunch={onLaunch}
      />
    </div>
  );
}
