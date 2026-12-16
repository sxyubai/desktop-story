export type {
  AppInstanceState,
  CandidateState,
  EngineState,
  RuntimeIssue,
} from "./reducer";
export {
  validateStory,
  initialState,
  sortEvents,
  getStateAtFrame,
  applyLegacyEvent,
} from "./reducer";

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

export type { LifecycleErrorCode, LifecycleResult, SessionConnectionProjection } from "./lifecycle";
export {
  REMOTE_LIFECYCLE_EVENTS,
  DEFAULT_GUEST_INIT_CONFIG,
  getSessionConnectionState,
  applyRemoteLifecycleEvent,
} from "./lifecycle";

export {
  aggregateToLegacyHostState,
  mergeLegacyHostState,
  applyAggregateEvent,
  reduceAggregateEvents,
} from "./aggregateReducer";
