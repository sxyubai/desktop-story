import type { NotepadState } from "@dss/app-runtime";

/** 记事本渲染器：只根据状态展示。 */
export function NotepadRenderer({ state }: { state: NotepadState }) {
  const lines = state?.lines ?? [];
  return (
    <div className="notepad-body">
      {lines.map((ln, i) => (
        <div key={i} className="notepad-line">
          {ln}
        </div>
      ))}
    </div>
  );
}
