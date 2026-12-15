import { secondsToFrames } from "@dss/core";
import type { StoryFile } from "@dss/core";

/**
 * 旧版（秒级）剧情文档 → 新版（整数帧）文档迁移。
 * 仅做单位与字段迁移，不删除事件、不改变剧情内容与相对时序。
 * 旧格式：{ version, meta.fps, scene.duration, events[].time }
 * 新格式：{ schemaVersion, meta.fps/width/height, scene.durationFrames, events[].id/frame/priority }
 */

interface LegacyStoryEvent {
  time: number;
  type: string;
  target: string;
  payload: unknown;
}

interface LegacyStory {
  version?: string;
  theme: string;
  meta: {
    title: string;
    note?: string;
    fps: number;
    clock?: string;
    caption?: string;
  };
  desktop: { icons: { id: string; label: string; x: number; y: number }[] };
  scene: {
    id: string;
    duration: number;
    windows: unknown[];
    events: LegacyStoryEvent[];
  };
}

export interface MigrateOptions {
  /** 迁移目标 fps（项目级），默认 30 */
  fps?: number;
  /** 目标画布宽，默认 1920 */
  width?: number;
  /** 目标画布高，默认 1080 */
  height?: number;
}

/** 判断输入是否为旧版秒级文档（含 version 字段与 event.time）。 */
export function isLegacyStory(input: unknown): boolean {
  if (typeof input !== "object" || input === null) return false;
  const obj = input as Record<string, unknown>;
  const scene = obj.scene as Record<string, unknown> | undefined;
  const events = scene?.events as LegacyStoryEvent[] | undefined;
  return (
    typeof obj.version === "string" &&
    Array.isArray(events) &&
    events.some((e) => typeof e?.time === "number")
  );
}

/** 迁移旧版文档到新帧级契约。 */
export function migrateLegacyStory(input: unknown, opts: MigrateOptions = {}): StoryFile {
  const legacy = input as LegacyStory;
  const fps = opts.fps ?? 30;
  const width = opts.width ?? 1920;
  const height = opts.height ?? 1080;

  const events = legacy.scene.events.map((e, index) => ({
    id: `evt-${index + 1}`,
    frame: secondsToFrames(e.time, fps),
    priority: 0,
    type: e.type as StoryFile["scene"]["events"][number]["type"],
    target: e.target,
    payload: e.payload,
  }));

  return {
    schemaVersion: "1.0",
    theme: legacy.theme,
    meta: {
      title: legacy.meta.title,
      note: legacy.meta.note,
      fps,
      width,
      height,
      clock: legacy.meta.clock,
      caption: legacy.meta.caption,
    },
    desktop: legacy.desktop,
    scene: {
      id: legacy.scene.id,
      durationFrames: secondsToFrames(legacy.scene.duration, fps),
      windows: legacy.scene.windows as StoryFile["scene"]["windows"],
      events,
    },
  };
}
