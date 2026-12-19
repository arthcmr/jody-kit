// Public entry for jody-kit/agent: the agent's cursor, its pure physics and the helpers that decide where it goes.
export {
  AgentCursor,
  type AgentCursorHandle,
  type AgentCursorProps,
  type AgentMoveOptions,
  type AgentRuntimeLike,
  type AgentTarget,
} from './AgentCursor';
export {
  CursorSim,
  FIXED_DT,
  MAX_ADVANCE_MS,
  SPRING_D,
  SPRING_K,
  easeReach,
  makePath,
  minJerk,
  pathAim,
  pathDuration,
  pathPoint,
  seededRng,
  smooth,
  springStep,
  type AdvanceResult,
  type CursorPath,
  type CursorSimOptions,
  type PathOptions,
  type Rng,
  type SpringState,
  type Vec,
} from './cursorEngine';
export { FRESH_MS, shouldPlay, targetPoint, type AgentChange, type AgentRecord } from './targets';
export { JodyOrb, type JodyOrbProps, type JodyOrbSize } from '../primitives/JodyOrb';
