/** 日志表格应用状态。 */
export interface LogTableState {
  headers: string[];
  rows: string[][];
}

/** 日志表格应用命令。 */
export type LogTableCommand =
  | { type: "logtable:replace"; payload: LogTableState };
