// Fixtures for the executive cards: the invented company, its week, the mock connectors, and the data of every card on
// every day. Part of jody-kit/fixtures.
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
} from './week';
export {
  promisesOn,
  promisesByOwner,
  promisesDueOn,
  promisesMoving,
  promiseCounts,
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
export type { PromiseOnDay, DealOnDay, ProjectOnDay } from './selectors';
export { EXEC_CONNECTORS, connectorsFor, cardsUnlockedBy, execSources, asSource } from './connectors';
export type { ExecConnector } from './connectors';
export { EXEC_DATA, EXEC_SCENARIOS, execData, execEdges, execState, execOwner, execAsOf, execHost } from './data';
export type { ExecScenario, PersonaData } from './data';
export { auditPersona, attentionArc, variantsOf } from './audit';
export type { ExecVariantRef } from './audit';
export { sampleView } from './views';
