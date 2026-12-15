import React from "react";
import ReactDOM from "react-dom/client";
import { useEffect, useState } from "react";
import { Stage } from "./core/Stage";
import {
  AppRegistry,
  chatDefinition,
  notepadDefinition,
  logtableDefinition,
  aiclientDefinition,
  browserDefinition,
  fileExplorerDefinition,
  remoteControlDefinition,
} from "@dss/app-runtime";
import { validateStory } from "@dss/story-runtime";
import type { StoryFile } from "@dss/core";
import storyData from "./story/win11.demo.story.json";
import "./styles.css";

// 显式构造注册表实例（非模块级单例），注册内置应用定义。
const registry = new AppRegistry();
registry.register(chatDefinition);
registry.register(notepadDefinition);
registry.register(logtableDefinition);
registry.register(aiclientDefinition);
registry.register(browserDefinition);
registry.register(fileExplorerDefinition);
registry.register(remoteControlDefinition);

const story = storyData as unknown as StoryFile;

function App() {
  const [frame, setFrame] = useState(0);
  const errs = validateStory(story, registry);

  useEffect(() => {
    let raf = 0;
    let start: number | null = null;
    const fps = story.meta.fps;
    const duration = story.scene.durationFrames;
    const loop = (now: number) => {
      if (start === null) start = now;
      // rAF 仅作为预览时钟；剧情状态一律由 getStateAtFrame 按帧计算
      const sec = (now - start) / 1000;
      const f = Math.min(Math.round(sec * fps), duration);
      setFrame(f);
      if (f < duration) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (errs.length) {
    return <pre style={{ padding: 20, color: "red" }}>剧情校验失败：\n{errs.join("\n")}</pre>;
  }
  return <Stage story={story} frame={frame} registry={registry} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
