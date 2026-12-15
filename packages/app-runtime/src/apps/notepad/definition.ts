import type { AppDefinition } from "../../types";
import type { NotepadCommand, NotepadState } from "./types";

/** 记事本应用纯逻辑：整行替换。 */
export const notepadDefinition: AppDefinition<NotepadState, NotepadCommand> = {
  appType: "notepad",

  createInitialState: () => ({ lines: [] }),

  reduce: (state, command) => {
    if (command.type === "notepad:replace") {
      return { lines: [...command.payload.lines] };
    }
    return state;
  },

  toCommand: (event) => {
    if (event.type !== "notepad.set") return null;
    return { type: "notepad:replace", payload: event.payload } as NotepadCommand;
  },
};
