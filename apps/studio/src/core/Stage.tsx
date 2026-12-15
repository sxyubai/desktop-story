import type { StoryFile } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import { HostViewport } from "./host/HostViewport";
import { XpStage } from "./XpStage";

interface StageProps {
  story: StoryFile;
  frame: number;
  registry: AppRegistry;
}

/** 入口舞台：按主题分流到 Win11 Host 视口或 XP Guest 舞台。 */
export function Stage({ story, frame, registry }: StageProps) {
  if (story.theme === "windows-11") {
    return <HostViewport story={story} frame={frame} registry={registry} />;
  }
  return <XpStage story={story} frame={frame} registry={registry} />;
}
