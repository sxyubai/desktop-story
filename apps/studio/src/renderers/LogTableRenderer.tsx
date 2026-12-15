import type { LogTableState } from "@dss/app-runtime";

/** 日志表格渲染器：只根据状态展示。 */
export function LogTableRenderer({ state }: { state: LogTableState }) {
  const headers = state?.headers ?? [];
  const rows = state?.rows ?? [];
  if (!headers.length) return null;
  return (
    <table className="log-table">
      <thead>
        <tr>
          {headers.map((h, i) => (
            <th key={i}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri} className={ri === 0 ? "hl" : ""}>
            {r.map((c, ci) => (
              <td key={ci} className={ri === 0 && ci >= 2 ? "warn" : ""}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
