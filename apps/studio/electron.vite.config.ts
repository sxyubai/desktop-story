import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// workspace 内部包随主进程/preload 一起打包，避免运行时直接加载 .ts 源码
const internalPackages = ["@dss/core", "@dss/app-runtime", "@dss/story-runtime", "@dss/theme-runtime"];

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin({ exclude: internalPackages })],
    build: {
      outDir: "dist/main",
      rollupOptions: {
        input: path.resolve(__dirname, "electron/main/index.ts"),
        output: { format: "es", entryFileNames: "index.mjs" },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: internalPackages })],
    build: {
      outDir: "dist/preload",
      rollupOptions: {
        input: path.resolve(__dirname, "electron/preload/index.ts"),
        output: { format: "cjs", entryFileNames: "index.cjs" },
      },
    },
  },
  renderer: {
    root: ".",
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
    plugins: [react()],
    build: {
      outDir: "dist/renderer",
      rollupOptions: {
        input: path.resolve(__dirname, "index.html"),
      },
    },
    server: {
      port: 5173,
      host: "127.0.0.1",
    },
  },
});
