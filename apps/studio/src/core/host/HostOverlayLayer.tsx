import type { Win11ThemeTokens } from "@dss/theme-runtime";
import { HostStartMenu } from "./HostStartMenu";

interface HostOverlayLayerProps {
  open: boolean;
  tokens: Win11ThemeTokens;
  onClose: () => void;
}

/**
 * 浮层容器：开始菜单是本地临时 UI 态，不是 WM 窗口，不进任务栏、不改 activeId。
 * 遮罩拦截自身区域内的指针事件并停止冒泡，关闭时不穿透误触底层窗口；
 * 菜单内部事件自行 stopPropagation，不在菜单上点击关闭。
 */
export function HostOverlayLayer({ open, tokens, onClose }: HostOverlayLayerProps) {
  if (!open) return null;
  return (
    <div
      className="host-overlay"
      onMouseDown={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <HostStartMenu tokens={tokens} onMouseDown={(e) => e.stopPropagation()} />
    </div>
  );
}
