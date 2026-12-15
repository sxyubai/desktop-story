/** 记事本应用状态。 */
export interface NotepadState {
  lines: string[];
}

/** 记事本应用命令。 */
export type NotepadCommand =
  | { type: "notepad:replace"; payload: { lines: string[] } };
