import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateStorySchema } from "./schema";

const samplePath = fileURLToPath(
  new URL("../../../apps/studio/src/story/sample.story.json", import.meta.url),
);
describe("样例 story.json", () => {
  it("实际样例通过 Zod 结构校验", () => {
    const story = JSON.parse(readFileSync(samplePath, "utf8"));
    const res = validateStorySchema(story);
    expect(res.ok).toBe(true);
    if (!res.ok) expect(res.issues).toEqual([]);
  });
});
