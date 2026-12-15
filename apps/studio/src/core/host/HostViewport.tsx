import { useEffect, useRef, useState } from "react";
import type { StoryFile } from "@dss/core";
import type { AppRegistry } from "@dss/app-runtime";
import { getCanvasTransform, LOGICAL_WIDTH, LOGICAL_HEIGHT } from "../canvasTransform";
import { HostStage } from "./HostStage";

interface HostViewportProps {
  story: StoryFile;
  frame: number;
  registry: AppRegistry;
}

/**
 * Host 视口：测量容器尺寸，按等比缩放与居中偏移挂载 1920×1080 逻辑画布。
 * 缩放比例下传 HostStage → WindowShell，供拖动/缩放位移折算回逻辑坐标。
 */
export function HostViewport({ story, frame, registry }: HostViewportProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      setSize({ width: rect.width, height: rect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const transform = getCanvasTransform(size.width, size.height);

  return (
    <div ref={ref} className="host-viewport">
      <div
        className="host-canvas"
        style={{
          width: LOGICAL_WIDTH,
          height: LOGICAL_HEIGHT,
          transform: `scale(${transform.scale})`,
          transformOrigin: "top left",
          marginLeft: transform.offsetX,
          marginTop: transform.offsetY,
        }}
      >
        <HostStage story={story} frame={frame} registry={registry} scale={transform.scale} />
      </div>
    </div>
  );
}
