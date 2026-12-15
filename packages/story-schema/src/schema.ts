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
export const typedEventSchema = z
  .discriminatedUnion("type", [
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
    // 未单独建模的事件类型：payload 宽松校验
    z.object({
      id: z.string().min(1),
      frame: z.number().int().nonnegative(),
      priority: z.number().int(),
      type: z.enum([
        "window.open",
        "window.close",
        "text.type",
        "mouse.click",
        "anomaly.flag",
      ]),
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
  | { ok: true; data: z.infer<typeof storyFileSchema> }
  | { ok: false; issues: StorySchemaIssue[] };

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
