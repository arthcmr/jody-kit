// Public entry for jody-kit/fixtures: seeded synthetic data for stories, the playground and tests.
// Lives at the repo root (outside src) because it is test tooling, not UI. It is built into dist/fixtures by the
// same Vite build and typed by tsconfig.fixtures.json. Import kit code here only through public subpaths
// (`jody-kit/<subpath>`), which stay external in the build.
// Everything here is invented: names, companies, example.com emails, example.org links. Same seed, same output.
export { createRng, type Rng } from './rng';
export {
  FIXED_NOW, FIXED_TIME_ZONE, FIXED_DAY_START, MINUTE, HOUR, DAY, fixedNow, ago, fromNow, timeLabel, isoDate, shortDate, januaryDay,
} from './clock';
export { hashSeed, streamFor, pickMany, slugify, initialsOf, walk } from './helpers';
export { FIRST_NAMES, LAST_NAMES, ROLES, TEAMS, AVATAR_TONES, CAST, person, people, castMember, type PersonFixture, type AvatarTone } from './people';
export { COMPANIES, company, type CompanyFixture } from './companies';
export * as text from './text';
export { asStates, type States } from './states';
export { createSeed, fx, type SeedBundle } from './seed';
export { CONNECTOR_SOURCES } from './generators';
export type {
  BriefItemFixture, BriefKind, BriefAction, InboxThreadFixture, MeetingFixture, MeetingKind, TimelineEventFixture, TimelineKind,
  ChecklistItemFixture, ListItemFixture, NoteFixture, LinkFixture, KpiFixture, KpiUnit, ProgressFixture, TableFixture,
  TableColumnFixture, TableColumnKind, TableRowFixture, SeriesFixture, SliceFixture, FileFixture, FileKind, SlackMessageFixture,
  ConnectorItemFixture, ConnectorSource, ChatThreadFixture, ChatMessageFixture, CommandFixture, CalendarEventFixture,
  CalendarTone, PlanStepFixture, ChangelogEntryFixture, UpdateFixture, OrgMemberFixture, OnboardingRoleFixture,
} from './generators';

// The executive cards' company, week and boards have their own subpath, jody-kit/fixtures/exec (JK-69).

import { fx } from './seed';
/** Generators from the default 'jody-kit' seed. For a different seed use `createSeed(seed)`. */
export const {
  briefItems, inbox, meetings, timeline, checklist, listItems, notes, links, kpis, progressItems, tableData, series,
  donutSlices, files, slackMessages, connectorItems, chatThreads, chatMessages, commands, stickyTexts, kanbanCards,
  calendarEvents, planSteps, changelog, updates, orgMembers, onboardingRoles, companyNames,
} = fx;
