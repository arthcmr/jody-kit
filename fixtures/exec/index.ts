// Public entry for jody-kit/fixtures/exec (JK-69): the executive cards' invented company, its week, the mock connectors,
// the data of every card on every day, and the persona boards. Its own subpath so jody-kit/fixtures stays small.
export { EXEC_SEED, EXEC_WORLD, STORY, DEAL_STAGES, execOf, execPerson, execCustomer, reportsOf, whoOf } from './world';
export type { ExecWorld, ExecPerson, ExecCustomer, ExecDeal, ExecProject, ExecSpendCategory, DealStage } from './world';
export {
  EXEC_DAYS,
  EXEC_DAY_LABELS,
  WEEK_MEETINGS,
  WEEK_MESSAGES,
  WEEK_PROMISES,
  WEEK_DECISIONS,
  WEEK_INCIDENTS,
  WEEK_INVOICES,
  WEEK_EVENTS,
  ONE_ON_ONE_SLOTS,
  ONE_ON_ONE_MINUTES,
  dayIndex,
  dayOfMonth,
  dayStart,
  dayNow,
  seen,
} from './week';
export type {
  ExecDay,
  WeekMeeting,
  WeekMessage,
  WeekPromise,
  WeekDecision,
  WeekIncident,
  WeekInvoice,
  PromiseMove,
  PromiseMoveKind,
  OneOnOneSlot,
} from './week';
export {
  promisesOn,
  promisesByOwner,
  promisesDueOn,
  promisesMoving,
  promisesTo,
  customerPromises,
  promiseCounts,
  oneOnOneSlotOf,
  oneOnOneTimes,
  oneOnOneCadence,
  lastOneOnOne,
  nextOneOnOne,
  weekOneOnOnes,
  approvalsWaitingOn,
  meetingsOn,
  meetingsFor,
  messagesOn,
  decisionsOn,
  incidentsOn,
  dealsOn,
  dealsByStage,
  keyDeal,
  projectsOn,
  noonOf,
  spendDays,
  spendOnDay,
  spendByCategory,
  INFRA_SPEND_CATEGORIES,
  runwayChanges,
  cashOn,
  burnOn,
  runwayOn,
  monthDays,
  revenuePlan,
  revenueBooked,
  revenueOn,
  invoicesOn,
  overdueLastWeek,
  weekStarts,
} from './selectors';
export type { PromiseOnDay, DealOnDay, ProjectOnDay, WeekOneOnOne, ApprovalOnDay } from './selectors';
export type { ApprovalSeed } from './approvals';
export { EXEC_CONNECTORS, connectorsFor, cardsUnlockedBy, execSources, asSource } from './connectors';
export type { ExecConnector } from './connectors';
export {
  EXEC_DATA,
  EXEC_CROSS_DATA,
  EXEC_SCENARIOS,
  execData,
  execEdges,
  execState,
  execOwner,
  execAsOf,
  execHost,
} from './data';
export type { ExecScenario, PersonaData } from './data';
export { auditPersona, attentionArc, variantsOf, sensitiveText, SENSITIVE_WORDS } from './audit';
export type { ExecVariantRef } from './audit';
export { sampleView } from './views';
export {
  BRIEFING_CARDS,
  EXEC_BOARD_GAP,
  EXEC_SECTION_GAP,
  SOURCE_CATEGORY_LABELS,
  canShowExecCard,
  execBoard,
  execBoardCards,
  execBoardSources,
  execBriefingBoard,
  execVariantSize,
  variantGrid,
} from './boards';
export type { ExecBoardOptions } from './boards';
export type { BoardFixture, RegionInfo } from '../boards/build';
