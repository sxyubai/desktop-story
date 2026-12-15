export {
  storyFileSchema,
  sceneSchema,
  eventSchema,
  windowLayoutSchema,
  desktopIconSchema,
  storyEventType,
  validateStorySchema,
} from "./schema";
export type { StorySchemaIssue, StoryValidationResult } from "./schema";
export { migrateLegacyStory, isLegacyStory } from "./migrate";
export type { MigrateOptions } from "./migrate";
