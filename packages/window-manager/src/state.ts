import type {
  OpenWindowInput,
  WindowBounds,
  WindowInstance,
  WindowIssue,
  WindowManagerState,
} from "./types";

/** 空窗口管理器状态（确定性初始值）。 */
export function createEmptyState(): WindowManagerState {
  return { windows: {}, order: [], activeId: null };
}

/** 拷贝窗口几何，避免共享可变引用。 */
function copyBounds(b: WindowBounds): WindowBounds {
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

/** 深拷贝实例，保证不可变更新不触碰入参。 */
function cloneInstance(inst: WindowInstance): WindowInstance {
  return {
    ...inst,
    x: inst.x,
    y: inst.y,
    width: inst.width,
    height: inst.height,
    restoreBounds: inst.restoreBounds ? copyBounds(inst.restoreBounds) : null,
  };
}

/** 取层级栈栈顶（最上层窗口）；栈空返回 null。 */
function topOf(order: string[]): string | null {
  return order.length > 0 ? order[order.length - 1] : null;
}

/** 从栈中移除指定 id，返回新数组。 */
function removeFromOrder(order: string[], id: string): string[] {
  return order.filter((w) => w !== id);
}

/** 把窗口移到栈顶，返回新数组。 */
function pushToTop(order: string[], id: string): string[] {
  return [...removeFromOrder(order, id), id];
}

/** 焦点回退：移除某窗口后，取剩余栈顶为新焦点。 */
function fallbackActive(order: string[], removedId: string): string | null {
  return topOf(removeFromOrder(order, removedId));
}

/** 几何是否为有限数值且宽高为正。 */
function isValidGeometry(x: number, y: number, width: number, height: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  );
}

/**
 * 打开窗口。
 * - 不存在：新建窗口实例。
 * - 已存在且为 closed：恢复 normal，复用窗口实例几何；AppState 不由本包处理。
 * - 已存在且非 closed：无效操作，原样返回。
 */
export function open(state: WindowManagerState, input: OpenWindowInput): WindowManagerState {
  const existing = state.windows[input.id];
  if (existing && existing.status !== "closed") {
    return state;
  }

  const reopened = existing && existing.status === "closed";
  const instance: WindowInstance = reopened
    ? {
        ...cloneInstance(existing),
        status: "normal",
        restoreBounds: null,
        restoreStatus: null,
      }
    : {
        id: input.id,
        appType: input.appType,
        instanceId: input.instanceId,
        title: input.title,
        x: input.x,
        y: input.y,
        width: input.width,
        height: input.height,
        status: "normal",
        restoreBounds: null,
        restoreStatus: null,
      };

  const order = pushToTop(state.order, instance.id);
  return {
    windows: { ...state.windows, [instance.id]: instance },
    order,
    activeId: instance.id,
  };
}

/**
 * 关闭窗口。先按规则把几何还原为正常窗口几何，再置 closed，清空 restore 字段。
 * 不删除应用状态（归 Story Runtime 持有）。未知 / 已 closed：原样返回。
 */
export function close(state: WindowManagerState, windowId: string): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status === "closed") return state;

  let { x, y, width, height } = inst;
  if (inst.status === "maximized" && inst.restoreBounds) {
    ({ x, y, width, height } = inst.restoreBounds);
  } else if (inst.status === "minimized" && inst.restoreStatus === "maximized" && inst.restoreBounds) {
    ({ x, y, width, height } = inst.restoreBounds);
  }

  const closed: WindowInstance = {
    ...cloneInstance(inst),
    x,
    y,
    width,
    height,
    status: "closed",
    restoreBounds: null,
    restoreStatus: null,
  };

  const order = removeFromOrder(state.order, windowId);
  const activeId = state.activeId === windowId ? fallbackActive(state.order, windowId) : state.activeId;

  return { windows: { ...state.windows, [windowId]: closed }, order, activeId };
}

/**
 * 激活窗口并置顶。
 * - closed：无效。
 * - minimized：先按 restoreStatus 恢复，再置顶。
 * - normal / maximized：移到栈顶。
 */
export function focus(state: WindowManagerState, windowId: string): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status === "closed") return state;

  let restored: WindowInstance;
  if (inst.status === "minimized") {
    restored = restoreFromMinimized(inst);
  } else {
    restored = cloneInstance(inst);
  }

  const order = pushToTop(state.order, windowId);
  return {
    windows: { ...state.windows, [windowId]: restored },
    order,
    activeId: windowId,
  };
}

/**
 * 最小化。记录 restoreStatus；maximized 保留 restoreBounds。
 * 移出 order；若为当前焦点，回退栈顶。未知 / closed / minimized：原样返回。
 */
export function minimize(state: WindowManagerState, windowId: string): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status === "closed" || inst.status === "minimized") return state;

  const minimized: WindowInstance = {
    ...cloneInstance(inst),
    status: "minimized",
    restoreStatus: inst.status === "maximized" ? "maximized" : "normal",
  };

  const order = removeFromOrder(state.order, windowId);
  const activeId = state.activeId === windowId ? fallbackActive(state.order, windowId) : state.activeId;

  return { windows: { ...state.windows, [windowId]: minimized }, order, activeId };
}

/**
 * 最大化。保存当前几何到 restoreBounds；留在 order 并置顶置 active。
 * 未知 / closed / minimized / 已 maximized：原样返回。
 */
export function maximize(state: WindowManagerState, windowId: string): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status === "closed" || inst.status === "minimized" || inst.status === "maximized") {
    return state;
  }

  const maximized: WindowInstance = {
    ...cloneInstance(inst),
    status: "maximized",
    restoreBounds: copyBounds(inst),
  };

  const order = pushToTop(state.order, windowId);
  return { windows: { ...state.windows, [windowId]: maximized }, order, activeId: windowId };
}

/** 由最小化态恢复：按 restoreStatus 回到 normal / maximized。 */
function restoreFromMinimized(inst: WindowInstance): WindowInstance {
  if (inst.restoreStatus === "maximized") {
    // 保留 restoreBounds，待后续 maximized → normal 再恢复。
    return {
      ...cloneInstance(inst),
      status: "maximized",
      restoreStatus: null,
    };
  }
  // normal：保留现有几何，不使用 restoreBounds（此时应为 null）。
  return {
    ...cloneInstance(inst),
    status: "normal",
    restoreStatus: null,
  };
}

/**
 * 恢复窗口。
 * - maximized → normal：恢复 restoreBounds 几何，清空 restoreBounds。
 * - minimized → 按 restoreStatus 恢复（见 restoreFromMinimized），入栈置顶。
 * - 未知 / closed / normal：原样返回。
 */
export function restore(state: WindowManagerState, windowId: string): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status === "closed" || inst.status === "normal") return state;

  let restored: WindowInstance;
  if (inst.status === "maximized") {
    const bounds = inst.restoreBounds ?? { x: inst.x, y: inst.y, width: inst.width, height: inst.height };
    restored = {
      ...cloneInstance(inst),
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      status: "normal",
      restoreBounds: null,
    };
  } else {
    restored = restoreFromMinimized(inst);
  }

  const order = pushToTop(state.order, windowId);
  return { windows: { ...state.windows, [windowId]: restored }, order, activeId: windowId };
}

/**
 * 移动窗口。仅 normal 状态、参数有限时生效；其余原样返回。不接 Story 事件，纯函数就位。
 */
export function move(
  state: WindowManagerState,
  windowId: string,
  x: number,
  y: number,
): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status !== "normal" || !Number.isFinite(x) || !Number.isFinite(y)) return state;

  const moved: WindowInstance = { ...cloneInstance(inst), x, y };
  return { ...state, windows: { ...state.windows, [windowId]: moved } };
}

/**
 * 缩放窗口。仅 normal 状态、宽高有限且大于零时生效；其余原样返回。
 */
export function resize(
  state: WindowManagerState,
  windowId: string,
  width: number,
  height: number,
): WindowManagerState {
  const inst = state.windows[windowId];
  if (!inst || inst.status !== "normal" || !isValidGeometry(inst.x, inst.y, width, height)) return state;

  const resized: WindowInstance = { ...cloneInstance(inst), width, height };
  return { ...state, windows: { ...state.windows, [windowId]: resized } };
}

/**
 * 校验 WindowManagerState 六条不变量。返回违规条目（空数组即合法）。纯函数，不改入参。
 *
 * 1. order 中不允许重复 ID。
 * 2. order 中每个 ID 必须存在于 windows。
 * 3. order 中每个窗口必须为 normal / maximized。
 * 4. 每个 normal / maximized 窗口必须且只能在 order 出现一次。
 * 5. minimized / closed 窗口不得出现在 order。
 * 6. activeId 必须为 null，或指向 order 中的有效窗口。
 */
export function validateWindowManagerState(state: WindowManagerState): WindowIssue[] {
  const issues: WindowIssue[] = [];
  const { windows, order, activeId } = state;

  // 1. 重复 ID
  const seen = new Set<string>();
  for (const id of order) {
    if (seen.has(id)) {
      issues.push({ windowId: id, message: `order 中窗口 ID 重复: ${id}` });
    }
    seen.add(id);
  }

  const orderCount = new Map<string, number>();
  for (const id of order) orderCount.set(id, (orderCount.get(id) ?? 0) + 1);

  for (const id of order) {
    const inst = windows[id];
    // 2. 存在性
    if (!inst) {
      issues.push({ windowId: id, message: `order 中窗口不存在于 windows 表: ${id}` });
      continue;
    }
    // 3. 状态合法性
    if (inst.status !== "normal" && inst.status !== "maximized") {
      issues.push({ windowId: id, message: `order 中窗口状态非法: ${id} 为 ${inst.status}` });
    }
  }

  // 4 / 5. 可见状态与 order 一一对应
  for (const [id, inst] of Object.entries(windows)) {
    const inOrder = orderCount.get(id) ?? 0;
    if (inst.status === "normal" || inst.status === "maximized") {
      if (inOrder === 0) {
        issues.push({ windowId: id, message: `可见窗口未进入 order: ${id}（${inst.status}）` });
      } else if (inOrder > 1) {
        issues.push({ windowId: id, message: `窗口在 order 中重复出现 ${inOrder} 次: ${id}` });
      }
    } else if (inOrder > 0) {
      issues.push({ windowId: id, message: `非可见窗口不得进入 order: ${id}（${inst.status}）` });
    }
  }

  // 6. activeId 有效性
  if (activeId !== null && !order.includes(activeId)) {
    issues.push({ windowId: activeId, message: `activeId 不在 order 中: ${activeId}` });
  }

  return issues;
}
