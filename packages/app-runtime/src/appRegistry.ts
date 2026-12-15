import type { AppPlugin } from "@dss/core";

/* eslint-disable @typescript-eslint/no-explicit-any -- 注册边界受控类型擦除；M1.1 收紧为实例化注册表 */
/** 应用插件注册表：应用类型 → 插件实例。新增应用在此登记。 */
const registry = new Map<string, AppPlugin<any, any>>();

export function registerApp(plugin: AppPlugin<any, any>): void {
  registry.set(plugin.type, plugin);
}

export function getApp(type: string): AppPlugin<any, any> {
  const p = registry.get(type);
  if (!p) throw new Error(`未注册应用: ${type}`);
  return p;
}

export function hasApp(type: string): boolean {
  return registry.has(type);
}
