import React from "react";
import ReactDOM from "react-dom/client";
import { useEffect, useState } from "react";
import { Stage } from "./core/Stage";
import { registerApp } from "@dss/app-runtime";
import { chatApp, notepadApp, logTableApp } from "./apps/builtinApps";
import { validateStory } from "@dss/story-runtime";
import type { StoryFile } from "@dss/core";
import storyData from "./story/sample.story.json";
import "./styles.css";

// 注册内置应用插件（后续新应用在此登记）
registerApp(chatApp);
registerApp(notepadApp);
registerApp(logTableApp);

const story = storyData as unknown as StoryFile;

function App() {
  const [t, setT] = useState(0);
  const errs = validateStory(story);

  useEffect(() => {
    let raf = 0;
    let start: number | null = null;
    const loop = (now: number) => {
      if (start === null) start = now;
      const sec = (now - start) / 1000;
      setT(Math.min(sec, story.scene.duration));
      if (sec < story.scene.duration) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (errs.length) {
    return <pre style={{ padding: 20, color: "red" }}>剧情校验失败：\n{errs.join("\n")}</pre>;
  }
  return <Stage story={story} t={t} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
