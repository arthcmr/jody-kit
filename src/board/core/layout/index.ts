// Container layouts: cells (Kanban and templates), flow (Links), stack (sub-notes), free (Section, Archive),
// calendar and matrix. Pure, no DOM.
// Op and parent-ref helpers (box helpers stay internal: core/geometry and glue own those names).
export {
  OpList,
  mergeOps,
  orderOps,
  writeRef,
  sameRef,
  cleanRef,
  moveTo,
  byOrder,
  childrenIn,
  insideIncl,
  insideStrict,
  type Patch,
} from './rect';
export * from './sortable';
export * from './templates';
export * from './cells';
export * from './flow';
export * from './stack';
export * from './free';
export * from './calendar';
// Matrix names match lib/geom.js (ported by core/geometry), so they are namespaced here.
export * as matrix from './matrix';
