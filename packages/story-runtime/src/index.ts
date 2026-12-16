export type {
  AppInstanceState,
  CandidateState,
  EngineState,
  RuntimeIssue,
} from "./reducer";
export { validateStory, initialState, sortEvents, getStateAtFrame } from "./reducer";

export type {
  FocusSpace,
  CaptureTarget,
  PointerCapture,
  MouseState,
  DesktopContext,
  GuestSystemState,
  RemoteSessionState,
  GuestInitConfig,
  InitResult,
  AggregateFixture,
  FixtureSession,
} from "./aggregate";
export type { EngineState as AggregateEngineState } from "./aggregate";
export {
  emptyCandidate,
  emptyMouse,
  createEmptyDesktopContext,
  createInitialGuestSystem,
  hostContextFromLegacy,
  buildHostContextFromStory,
  buildAggregateState,
} from "./aggregate";
export type { TargetContext, TargetResolution } from "./resolveTarget";
export { DESKTOP_TARGET, parseTarget } from "./resolveTarget";
