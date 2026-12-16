/**
 * XP Guest 桌面静态视觉占位（M2.2.5）。
 *
 * 纯展示组件：不持有任何 Remote / Guest 状态，不读取 EngineState / DesktopState /
 * WindowManager / Registry / Story 快照，不挂载 GuestStage；仅在 Remote Control connected
 * 视口内呈现一个 XP 风格桌面占位画面。占位图标、壁纸、任务栏条目为确定性静态数据，
 * 不构成正式 Guest Runtime 数据模型（M3 才建立正式 Guest 实例与状态）。
 */

interface GuestPlaceholderDesktopProps {
  /** 场景标识角标（仅作展示文本，不作为 Guest 场景加载或状态选择依据）。 */
  sceneId?: string | null;
}

interface PlaceholderIcon {
  id: string;
  glyph: string;
  label: string;
}

/** 占位桌面图标：确定性静态条目，文案为占位措辞，最终待甲方拍板。 */
const PLACEHOLDER_ICONS: PlaceholderIcon[] = [
  { id: "this-pc", glyph: "💻", label: "我的电脑" },
  { id: "recycle", glyph: "🗑️", label: "回收站" },
  { id: "im", glyph: "💬", label: "聊天" },
  { id: "notepad", glyph: "📝", label: "记事本" },
];

/** 任务栏托盘时钟为静态占位文本，不使用当前时间。 */
const PLACEHOLDER_CLOCK = "12:00";

/**
 * Remote 视口内的 XP 视觉占位桌面。
 * 无 props 状态、无本地交互态、不接收任何运行时状态对象；场景标识只作为角标显示。
 */
export function GuestPlaceholderDesktop({ sceneId }: GuestPlaceholderDesktopProps) {
  return (
    <div className="xp-ph-desktop" data-theme="windows-xp" data-placeholder="guest-xp">
      <div className="xp-ph-icons">
        {PLACEHOLDER_ICONS.map((icon) => (
          <div key={icon.id} className="xp-ph-icon">
            <span className="xp-ph-icon-glyph">{icon.glyph}</span>
            <span className="xp-ph-icon-label">{icon.label}</span>
          </div>
        ))}
      </div>

      {sceneId ? <div className="xp-ph-scene-tag">{sceneId}</div> : null}

      <div className="xp-ph-taskbar">
        <div className="xp-ph-start">开始</div>
        <div className="xp-ph-taskbar-items" />
        <div className="xp-ph-tray">{PLACEHOLDER_CLOCK}</div>
      </div>
    </div>
  );
}
