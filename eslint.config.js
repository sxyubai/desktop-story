import js from "@eslint/js";
import tseslint from "@typescript-eslint/eslint-plugin";
import tsparser from "@typescript-eslint/parser";
import prettier from "eslint-config-prettier";

const ignores = [
  "**/node_modules/**",
  "**/dist/**",
  "**/out/**",
  "**/coverage/**",
  "**/*.tsbuildinfo",
  "engine/**",
  "xp_web/**",
  "render/**",
  "_reference/**",
];

export default [
  { ignores },
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tsparser,
      parserOptions: { ecmaVersion: 2020, sourceType: "module" },
      globals: {
        // 共享 Node / 标准全局
        console: "readonly",
        process: "readonly",
        __dirname: "readonly",
        structuredClone: "readonly",
      },
    },
    plugins: { "@typescript-eslint": tseslint },
    rules: {
      ...tseslint.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    // renderer / React 组件与浏览器脚本
    files: ["apps/studio/src/**/*.{ts,tsx}", "packages/**/renderer/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        window: "readonly",
        document: "readonly",
        requestAnimationFrame: "readonly",
        cancelAnimationFrame: "readonly",
        React: "readonly",
        HTMLElement: "readonly",
        HTMLDivElement: "readonly",
        MouseEvent: "readonly",
        Event: "readonly",
        Node: "readonly",
        ResizeObserver: "readonly",
        structuredClone: "readonly",
      },
    },
  },
  {
    // 测试文件
    files: ["**/*.test.{ts,tsx}"],
    languageOptions: {
      globals: {
        describe: "readonly",
        it: "readonly",
        expect: "readonly",
        beforeAll: "readonly",
        beforeEach: "readonly",
        afterAll: "readonly",
        URL: "readonly",
      },
    },
  },
  prettier,
];
