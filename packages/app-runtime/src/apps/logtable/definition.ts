import type { AppDefinition } from "../../types";
import type { LogTableCommand, LogTableState } from "./types";

/** 日志表格应用纯逻辑：整表替换。 */
export const logtableDefinition: AppDefinition<LogTableState, LogTableCommand> = {
  appType: "logtable",

  createInitialState: () => ({ headers: [], rows: [] }),

  reduce: (state, command) => {
    if (command.type === "logtable:replace") {
      return {
        headers: [...command.payload.headers],
        rows: command.payload.rows.map((r) => [...r]),
      };
    }
    return state;
  },

  toCommand: (event) => {
    if (event.type !== "logtable.set") return null;
    return { type: "logtable:replace", payload: event.payload } as LogTableCommand;
  },
};
