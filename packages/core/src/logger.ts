/**
 * 统一日志接口。
 * 业务模块只依赖此接口，不绑定具体实现（控制台 / electron-log / 上报）。
 * scope 区分运行环境：main / preload / renderer / runtime。
 */

export type LogScope = "main" | "preload" | "renderer" | "runtime";

export interface Logger {
  debug(message: string, context?: unknown): void;
  info(message: string, context?: unknown): void;
  warn(message: string, context?: unknown): void;
  error(message: string, context?: unknown): void;
}

export interface LogBackend {
  log(
    level: "debug" | "info" | "warn" | "error",
    scope: LogScope,
    message: string,
    context?: unknown,
  ): void;
}

/** 默认后端：按 scope 前缀输出到控制台。可在 Electron 主进程替换为 electron-log。 */
const consoleBackend: LogBackend = {
  log(level, scope, message, context) {
    const line = `[${scope}] ${level.toUpperCase()} ${message}`;
    const fn = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
    fn(line, context === undefined ? "" : context);
  },
};

/** 后端可替换：测试或 Electron 主进程可注入自定义后端。 */
let backend: LogBackend = consoleBackend;

export function setLogBackend(next: LogBackend): void {
  backend = next;
}

/** 创建指定 scope 的 logger。 */
export function createLogger(scope: LogScope): Logger {
  return {
    debug: (message, context) => backend.log("debug", scope, message, context),
    info: (message, context) => backend.log("info", scope, message, context),
    warn: (message, context) => backend.log("warn", scope, message, context),
    error: (message, context) => backend.log("error", scope, message, context),
  };
}
