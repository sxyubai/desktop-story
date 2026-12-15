interface StartButtonProps {
  open: boolean;
  onToggle: () => void;
}

/** Win11 开始按钮（四格窗自有 SVG，不引图标库）。 */
export function StartButton({ open, onToggle }: StartButtonProps) {
  return (
    <button
      type="button"
      className={`host-start-button${open ? " open" : ""}`}
      onClick={onToggle}
      aria-label="开始"
    >
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <rect x="1" y="1" width="8" height="8" rx="1" fill="currentColor" />
        <rect x="11" y="1" width="8" height="8" rx="1" fill="currentColor" />
        <rect x="1" y="11" width="8" height="8" rx="1" fill="currentColor" />
        <rect x="11" y="11" width="8" height="8" rx="1" fill="currentColor" />
      </svg>
    </button>
  );
}
