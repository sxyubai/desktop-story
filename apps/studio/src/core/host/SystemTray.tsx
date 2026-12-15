interface SystemTrayProps {
  clock: string;
}

/** 系统托盘：仅视觉占位（隐藏箭头/网络/音量/电池/时钟），本阶段不接真实系统 API。 */
export function SystemTray({ clock }: SystemTrayProps) {
  return (
    <div className="host-tray">
      <span className="host-tray-icon" title="隐藏图标">
        ▴
      </span>
      <span className="host-tray-icon" title="网络">
        🌐
      </span>
      <span className="host-tray-icon" title="音量">
        🔊
      </span>
      <span className="host-tray-icon" title="电池">
        🔋
      </span>
      <span className="host-tray-clock">{clock}</span>
    </div>
  );
}
