import { z } from "zod";

/**
 * Story JSON 的 Zod Schema。
 * 只做数据结构校验；窗口是否存在、应用是否注册等上下文规则留给语义校验层。
 * 错误带字段路径（zodIssue.path），不返回模糊字符串。
 */

/** 事件类型枚举（与 core 类型保持一致，可扩展） */
export const storyEventType = z.enum([
  "window.open",
  "window.close",
  "window.focus",
  "window.minimize",
  "window.maximize",
  "window.restore",
  "chat.receive",
  "chat.send",
  "text.type",
  "candidate.show",
  "candidate.update",
  "notepad.set",
  "logtable.set",
  "mouse.move",
  "mouse.click",
  "anomaly.flag",
  "aiclient.create-conversation",
  "aiclient.switch-conversation",
  "aiclient.message",
  "aiclient.message-block",
  "aiclient.generation",
  "aiclient.complete",
  "browser.open-tab",
  "browser.close-tab",
  "browser.switch-tab",
  "browser.navigate",
  "browser.set-page",
  "file.navigate",
  "file.select",
  "file.create",
  "file.delete",
  "remote.connect",
  "remote.succeeded",
  "remote.failed",
  "remote.disconnect",
  "remote.update-device",
  "remote.set-viewport",
]);

export const windowLayoutSchema = z.object({
  id: z.string().min(1),
  app: z.string().min(1),
  title: z.string(),
  x: z.number().int(),
  y: z.number().int(),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  visible: z.boolean(),
  z: z.number().int(),
});

/** ---------------- 各事件类型 payload 基本结构 ---------------- */

/** 聊天消息：who 限定发送者，text 必填；thinking/tool 可选 */
const chatPayloadSchema = z.object({
  who: z.enum(["me", "ai", "other"]),
  text: z.string(),
  thinking: z.number().int().nonnegative().optional(),
  tool: z.string().optional(),
});

/** 记事本：行数组 */
const notepadPayloadSchema = z.object({
  lines: z.array(z.string()),
});

/** 日志表格：表头 + 行数组 */
const logtablePayloadSchema = z.object({
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
});

/** 输入法候选条 */
const candidatePayloadSchema = z.object({
  pinyin: z.string().optional(),
  options: z.array(z.string()).optional(),
  emptyDelay: z.number().nonnegative().optional(),
});

/** 鼠标移动/点击：坐标 */
const mousePayloadSchema = z.object({
  x: z.number(),
  y: z.number(),
});

/** 窗口空操作事件（关闭/聚焦/最小化/最大化/恢复）：无载荷 */
const windowEmptyPayloadSchema = z.object({});

/** window.open 新建分支：应用类型、标题与几何 */
const windowOpenDetailSchema = z.object({
  appType: z.string().min(1),
  title: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().positive(),
  height: z.number().finite().positive(),
});

/** window.open：重开已声明窗口用空对象；新建窗口用详情分支（strict 拒绝多余键，避免两分支混淆） */
const windowOpenPayloadSchema = z.union([z.object({}).strict(), windowOpenDetailSchema]);

/** ---------------- M2.2 现代应用事件 payload ---------------- */

/** AI 消息内容块：text / code / attachment 三选一 */
const aiBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), content: z.string() }),
  z.object({ type: z.literal("code"), language: z.string(), content: z.string() }),
  z.object({ type: z.literal("attachment"), name: z.string() }),
]);
const aiMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant"]),
  blocks: z.array(aiBlockSchema),
  status: z.enum(["complete", "streaming"]).optional(),
});
const aiCreateConversationPayloadSchema = z.object({ id: z.string().min(1), title: z.string() });
const aiSwitchConversationPayloadSchema = z.object({ id: z.string().min(1) });
const aiMessagePayloadSchema = z.object({
  conversationId: z.string().optional(),
  message: aiMessageSchema,
});
const aiMessageBlockPayloadSchema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
  block: aiBlockSchema,
});
const aiGenerationPayloadSchema = z.object({
  conversationId: z.string().min(1),
  status: z.enum(["idle", "thinking", "generating"]),
});
const aiCompletePayloadSchema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
});

/** 浏览器页面判别联合 */
const browserPageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("home"), data: z.object({ greeting: z.string() }) }),
  z.object({
    type: z.literal("search-results"),
    data: z.object({
      query: z.string(),
      results: z.array(z.object({ title: z.string(), url: z.string(), snippet: z.string() })),
    }),
  }),
  z.object({
    type: z.literal("article"),
    data: z.object({ title: z.string(), author: z.string(), paragraphs: z.array(z.string()) }),
  }),
  z.object({
    type: z.literal("forum"),
    data: z.object({
      title: z.string(),
      posts: z.array(z.object({ author: z.string(), body: z.string() })),
    }),
  }),
  z.object({ type: z.literal("error"), data: z.object({ code: z.string(), message: z.string() }) }),
]);
const browserOpenTabPayloadSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  url: z.string(),
  page: browserPageSchema,
});
const browserCloseTabPayloadSchema = z.object({ id: z.string().min(1) });
const browserSwitchTabPayloadSchema = z.object({ id: z.string().min(1) });
const browserNavigatePayloadSchema = z.object({
  tabId: z.string().optional(),
  url: z.string(),
});
const browserSetPagePayloadSchema = z.object({
  tabId: z.string().optional(),
  page: browserPageSchema,
});

/** 文件资源管理器条目 */
const fileEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.enum(["file", "folder"]),
  parentId: z.string().nullable(),
  extension: z.string().optional(),
  size: z.number().optional(),
  modifiedLabel: z.string().optional(),
});
const fileNavigatePayloadSchema = z.object({ directoryId: z.string().nullable() });
const fileSelectPayloadSchema = z.object({ ids: z.array(z.string()) });
const fileCreatePayloadSchema = z.object({ entry: fileEntrySchema });
const fileDeletePayloadSchema = z.object({ id: z.string().min(1) });

/** 远程控制 */
const remoteDeviceSchema = z.object({ name: z.string(), id: z.string() });
const remoteConnectPayloadSchema = z.object({ device: remoteDeviceSchema.optional() });
const remoteSucceededPayloadSchema = z.object({
  // M3.1：生命周期关联字段。兼容解析入口中为 optional（旧 Story 可解析）；
  // 关联字段是否齐备由 Lifecycle Coordinator 协调层确定性校验，不在 Schema 层强制。
  sessionId: z.string().min(1).optional(),
  guestSystemId: z.string().min(1).optional(),
  placeholderSceneId: z.string().nullable().optional(),
});
const remoteFailedPayloadSchema = z.object({ errorMessage: z.string() });
const remoteDisconnectPayloadSchema = z.object({});
const remoteUpdateDevicePayloadSchema = z.object({ name: z.string(), id: z.string() });
const remoteSetViewportPayloadSchema = z.object({
  scaleMode: z.enum(["fit", "fill", "actual"]).optional(),
  placeholderSceneId: z.string().nullable().optional(),
});

/**
 * 按事件类型选择 payload 校验。
 * 未单独建模的事件类型（window.* / anomaly.flag / text.type / mouse.click）
 * 现阶段只做外壳校验；新增事件时在下方 discriminatedUnion 中补充对应结构。
 */
export const eventSchema = z.object({
  id: z.string().min(1),
  frame: z.number().int().nonnegative(),
  priority: z.number().int(),
  type: storyEventType,
  target: z.string().min(1),
  payload: z.unknown(),
});

/** 带类型判别校验的事件 Schema：按 type 校验 payload 基本结构。 */
export const typedEventSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("chat.receive"),
    target: z.string().min(1),
    payload: chatPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("chat.send"),
    target: z.string().min(1),
    payload: chatPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("notepad.set"),
    target: z.string().min(1),
    payload: notepadPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("logtable.set"),
    target: z.string().min(1),
    payload: logtablePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("candidate.show"),
    target: z.string().min(1),
    payload: candidatePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("candidate.update"),
    target: z.string().min(1),
    payload: candidatePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("mouse.move"),
    target: z.string().min(1),
    payload: mousePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("window.open"),
    target: z.string().min(1),
    payload: windowOpenPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("window.close"),
    target: z.string().min(1),
    payload: windowEmptyPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("window.focus"),
    target: z.string().min(1),
    payload: windowEmptyPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("window.minimize"),
    target: z.string().min(1),
    payload: windowEmptyPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("window.maximize"),
    target: z.string().min(1),
    payload: windowEmptyPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("window.restore"),
    target: z.string().min(1),
    payload: windowEmptyPayloadSchema,
  }),
  // ---- M2.2 AI Client ----
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("aiclient.create-conversation"),
    target: z.string().min(1),
    payload: aiCreateConversationPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("aiclient.switch-conversation"),
    target: z.string().min(1),
    payload: aiSwitchConversationPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("aiclient.message"),
    target: z.string().min(1),
    payload: aiMessagePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("aiclient.message-block"),
    target: z.string().min(1),
    payload: aiMessageBlockPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("aiclient.generation"),
    target: z.string().min(1),
    payload: aiGenerationPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("aiclient.complete"),
    target: z.string().min(1),
    payload: aiCompletePayloadSchema,
  }),
  // ---- M2.2 Browser ----
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("browser.open-tab"),
    target: z.string().min(1),
    payload: browserOpenTabPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("browser.close-tab"),
    target: z.string().min(1),
    payload: browserCloseTabPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("browser.switch-tab"),
    target: z.string().min(1),
    payload: browserSwitchTabPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("browser.navigate"),
    target: z.string().min(1),
    payload: browserNavigatePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("browser.set-page"),
    target: z.string().min(1),
    payload: browserSetPagePayloadSchema,
  }),
  // ---- M2.2 File Explorer ----
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("file.navigate"),
    target: z.string().min(1),
    payload: fileNavigatePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("file.select"),
    target: z.string().min(1),
    payload: fileSelectPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("file.create"),
    target: z.string().min(1),
    payload: fileCreatePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("file.delete"),
    target: z.string().min(1),
    payload: fileDeletePayloadSchema,
  }),
  // ---- M2.2 Remote Control ----
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("remote.connect"),
    target: z.string().min(1),
    payload: remoteConnectPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("remote.succeeded"),
    target: z.string().min(1),
    payload: remoteSucceededPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("remote.failed"),
    target: z.string().min(1),
    payload: remoteFailedPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("remote.disconnect"),
    target: z.string().min(1),
    payload: remoteDisconnectPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("remote.update-device"),
    target: z.string().min(1),
    payload: remoteUpdateDevicePayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.literal("remote.set-viewport"),
    target: z.string().min(1),
    payload: remoteSetViewportPayloadSchema,
  }),
  // 未单独建模的事件类型：payload 宽松校验
  z.object({
    id: z.string().min(1),
    frame: z.number().int().nonnegative(),
    priority: z.number().int(),
    type: z.enum(["text.type", "mouse.click", "anomaly.flag"]),
    target: z.string().min(1),
    payload: z.unknown(),
  }),
]);

export const sceneSchema = z.object({
  id: z.string().min(1),
  durationFrames: z.number().int().positive(),
  windows: z.array(windowLayoutSchema),
  events: z.array(typedEventSchema),
});

export const desktopIconSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  x: z.number().int(),
  y: z.number().int(),
});

export const storyFileSchema = z.object({
  schemaVersion: z.literal("1.0"),
  theme: z.string().min(1),
  meta: z.object({
    title: z.string().min(1),
    note: z.string().optional(),
    fps: z.number().int().positive(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    clock: z.string().optional(),
    caption: z.string().optional(),
  }),
  desktop: z.object({ icons: z.array(desktopIconSchema) }),
  scene: sceneSchema,
});

/** 校验错误条目：字段路径 + 消息 */
export interface StorySchemaIssue {
  path: string[];
  message: string;
}

/** 校验结果：ok 时返回解析后的文档；否则返回带路径的错误列表。 */
export type StoryValidationResult =
  { ok: true; data: z.infer<typeof storyFileSchema> } | { ok: false; issues: StorySchemaIssue[] };

/**
 * 结构校验。上下文相关规则（目标窗口存在性、应用注册、事件帧范围）
 * 由语义校验层在拿到解析结果后补充。
 */
export function validateStorySchema(input: unknown): StoryValidationResult {
  const parsed = storyFileSchema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  const issues: StorySchemaIssue[] = parsed.error.issues.map((issue) => ({
    path: issue.path.map((p) => String(p)),
    message: issue.message,
  }));
  return { ok: false, issues };
}
