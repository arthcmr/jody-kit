// Invented work-flavored copy. Sentence case, no exclamation marks, no long dashes.

export const SHORT_TITLES: readonly string[] = [
  'Budget sign-off', 'Vendor shortlist', 'Roadmap review', 'Hiring plan', 'Launch checklist',
  'Pricing experiment', 'Customer interviews', 'Quarterly goals', 'Onboarding revamp', 'Support backlog',
  'Contract renewal', 'Design critique', 'Security review', 'Invoice batch', 'Team offsite',
  'Research readout', 'Migration plan', 'Brand refresh', 'Partner call notes', 'Release notes',
];

export const SENTENCES: readonly string[] = [
  'The draft is ready for a first read, and I flagged two places where the numbers still need a second source.',
  'We agreed to keep the scope small and ship the simple version before the end of the month.',
  'Nothing is blocked right now, but the vendor reply is the one thing worth watching.',
  'Can you confirm the dates before Friday so the team can book travel?',
  'The latest numbers look steady, with a small dip on Tuesday that lines up with the outage.',
  'I moved the review to the afternoon so everyone has time to read the summary first.',
  'Please keep the notes short and link to the longer document instead of pasting it in.',
  'The new layout tested well with the three people who tried it, though one found the filter hard to spot.',
  'We should decide this week whether the pilot continues or gets folded into the main plan.',
  'The estimate assumes two people for three weeks, with one week of buffer for review.',
  'Most of the feedback was about naming rather than behavior, which is a good sign.',
  'A short recording would be easier than another meeting, and I can send one tonight.',
];

export const PARAGRAPHS: readonly string[] = [
  'Here is where things stand. The first milestone landed on time, the second is about two days behind, and the third has not started. The delay comes from waiting on legal review, not from the work itself, so I expect us to recover most of it.',
  'The customer interviews surfaced a clear pattern: people trust the summary but still open the source before acting on it. That suggests the summary should link straight to the original message, and that we should stop trying to replace the source.',
  'I went through the budget line by line. Software and contractors are on plan, travel is under by a small amount, and the only surprise is a recurring charge for a tool nobody remembers adopting. I would cancel it unless someone speaks up this week.',
  'Next week looks lighter than this one. Two reviews move out, one planning session stays, and there is room for a focused block on the pricing proposal. If anything slips, the proposal is the first thing to protect.',
  'We tried the shorter onboarding with a small group. Completion went up, but a few people skipped the step that connects their calendar, so the first morning summary was empty. A gentle reminder on day two should cover that.',
];

export const TASK_PHRASES: readonly string[] = [
  'Send the revised proposal to the client', 'Book travel for the March workshop', 'Reconcile December invoices',
  'Review the contractor agreement', 'Update the project timeline', 'Draft the quarterly update',
  'Follow up with the design agency', 'Renew the domain and hosting plan', 'Prepare slides for Monday review',
  'Check the analytics export', 'Schedule user interviews', 'Archive finished project folders',
  'Reply to the partnership inquiry', 'Pay the freelancer invoice', 'Write the release announcement',
  'Test the new signup flow', 'Order printed handouts', 'Clean up the shared drive',
];

export const MEETING_TITLES: readonly string[] = [
  'Daily standup', 'Roadmap sync', 'Design critique', 'Pipeline review', 'One on one with Sonia',
  'Budget check-in', 'Customer call: onboarding', 'Sprint planning', 'Vendor demo', 'Hiring debrief',
  'Weekly metrics', 'Launch readiness', 'Quarterly planning', 'Support triage', 'Retro',
];

export const EMAIL_SUBJECTS: readonly string[] = [
  'Budget sign-off needed by Friday', 'Re: Contract renewal terms', 'Draft agenda for the offsite',
  'Invoice 2041 is ready', 'Quick question about the Q1 numbers', 'Intro: two people you should meet',
  'Updated timeline for the launch', 'Feedback on the pricing page', 'Reminder: security training',
  'Notes from Tuesday', 'Your shipment is on the way', 'Can we move our call?',
  'Proposal for the spring campaign', 'Access request for the analytics folder', 'Welcome to the pilot',
];

export const EMAIL_SNIPPETS: readonly string[] = [
  'Hi, attaching the latest version. The totals changed slightly after the vendor correction.',
  'Thanks for the quick turnaround. One small thing before we send this out.',
  'Wanted to flag that the renewal date is coming up and the price has moved.',
  'Looping in the team so everyone has the same context ahead of the meeting.',
  'Here is the summary of what we agreed on, plus the three open questions.',
  'No rush, but could you take a look when you have a minute?',
  'The files are in the shared folder. Let me know if anything looks off.',
  'Following up on my note from last week about the schedule.',
  'Sharing early so you can react before it goes to the wider group.',
  'Looks good on my side. I only changed the second paragraph.',
];

export const SLACK_MESSAGES: readonly string[] = [
  'pushed a fix for the export bug, can someone double check the date format',
  'standup is moved to 10:15 today',
  'the client approved the second concept, we can start production',
  'does anyone have the latest logo files',
  'heads up: staging will be down for about ten minutes',
  'quick poll, lunch spot for the team day',
  'the invoice export is finally matching the ledger',
  'I will be offline after 3 but reachable on my phone for anything urgent',
  'new draft of the onboarding flow is in the design folder',
  'reminder that timesheets close tomorrow noon',
  'can we get a second pair of eyes on the contract language',
  'the dashboard numbers look right now, thanks for the quick fix',
];

export const SLACK_CHANNELS: readonly string[] = [
  '#general', '#design-review', '#launch', '#finance-ops', '#customer-notes', '#eng-help', '#random', '#hiring',
];

export const DOC_TITLES: readonly string[] = [
  'Q1 planning notes', 'Brand voice guide', 'Onboarding checklist', 'Vendor comparison', 'Meeting notes, January',
  'Pricing proposal v3', 'Research summary: pilot users', 'Launch plan', 'Hiring scorecard', 'Customer FAQ draft',
  'Roadmap, first half', 'Security checklist', 'Offsite agenda', 'Budget model 2026', 'Retro: December release',
];

export const SHEET_TITLES: readonly string[] = [
  'Budget 2026', 'Pipeline tracker', 'Hiring funnel', 'Invoice log', 'Survey responses', 'Inventory count', 'Campaign results',
];

export const STICKY_TEXTS: readonly string[] = [
  'Call the printer before noon', 'Ask Dalia about the new template', 'Idea: weekly digest instead of daily',
  'Renew passport', 'Pricing page needs a clearer headline', 'Follow up on the venue quote',
  'Read the research draft tonight', 'Buy a gift for the team lead', 'Rename the project folder',
  'Remember to back up the design files', 'Try the shorter onboarding on Monday', 'Questions for the vendor call',
];

export const KANBAN_CARDS: readonly string[] = [
  'Write launch email', 'Fix mobile nav bug', 'Collect testimonials', 'Review analytics setup', 'Update pricing table',
  'Record product walkthrough', 'Draft FAQ answers', 'Translate landing page', 'Set up weekly report', 'Audit old redirects',
  'Plan beta invites', 'Compress hero images',
];

export const PLAN_STEPS: readonly string[] = [
  'Gather the latest numbers', 'Draft the summary', 'Check the figures against the ledger', 'Share with the team for comments',
  'Fold in feedback', 'Send the final version', 'Archive the working files', 'Schedule the follow-up',
];

export const GOALS: readonly string[] = [
  'Ship the new onboarding', 'Close five pilot customers', 'Cut support response time', 'Publish four articles',
  'Finish the pricing study', 'Hire a second designer', 'Reach 200 weekly users', 'Complete security review',
];

export const LINK_TITLES: readonly [string, string, string][] = [
  ['A practical guide to weekly planning', 'Short routines that keep a small team aligned without extra meetings.', 'planning'],
  ['How we run design critiques', 'A format that keeps feedback specific and kind.', 'craft'],
  ['Pricing pages that explain themselves', 'Patterns from ten small software companies.', 'pricing'],
  ['The case for writing things down', 'Why async notes beat status meetings.', 'notes'],
  ['Notes on calm software', 'Interfaces that respect attention.', 'essays'],
  ['A field guide to spreadsheets', 'Formulas worth learning and habits worth skipping.', 'sheets'],
  ['Release notes that people read', 'Keep them short, concrete and honest.', 'writing'],
  ['Choosing between build and buy', 'A checklist for the awkward middle cases.', 'strategy'],
];

export const LINK_SITES: readonly string[] = ['field-notes.example.org', 'workbench.example.net', 'quarterly.example.org', 'the-margin.example.net', 'studio-journal.example.org'];

export const ISSUE_TITLES: readonly string[] = [
  'Export fails when a title contains a comma', 'Add retry to the nightly sync', 'Tooltip clips at the right edge',
  'Update copy on the empty state', 'Dark mode contrast on secondary buttons', 'Speed up the first load',
  'Handle expired sessions gracefully', 'Document the webhook payloads', 'Rename the Plans tab', 'Fix focus order in the settings dialog',
  'Support CSV import with semicolons', 'Remove unused feature flag',
];

export const PR_TITLES: readonly string[] = [
  'Add retry with backoff to the sync job', 'Fix off-by-one in the calendar grid', 'Refactor the settings store',
  'Improve empty state copy', 'Bump build tooling', 'Handle missing avatar gracefully', 'Cache the member list for five minutes',
];

export const NOTION_PAGES: readonly string[] = [
  'Team handbook', 'Product principles', 'Weekly notes', 'Customer research log', 'Reading list', 'Decision log',
  'Onboarding guide', 'Engineering playbook',
];

export const COMMAND_LABELS: readonly [string, string, string][] = [
  ['New sticky note', 'Create', 'N'], ['New table', 'Create', 'T'], ['Add a link', 'Create', 'L'],
  ['Open inbox', 'Go to', 'G I'], ['Open calendar', 'Go to', 'G C'], ['Go to planning', 'Go to', 'G P'],
  ['Toggle focus mode', 'View', 'F'], ['Zoom to fit', 'View', 'Shift 1'], ['Show minimap', 'View', 'M'],
  ['Switch theme', 'Settings', ''], ['Open settings', 'Settings', ','], ['Keyboard shortcuts', 'Settings', '?'],
  ['Ask Jody', 'Assistant', 'Cmd K'], ['Summarize this board', 'Assistant', ''], ['Plan my week', 'Assistant', ''],
];

export const CHAT_EXCHANGES: readonly [string, string][] = [
  [
    'What should I focus on today?',
    'Here is a short list based on your calendar and open items:\n\n- **Budget sign-off** is due Friday and needs one approval\n- The **vendor shortlist** review is at 11:00\n- Two replies are waiting in your inbox\n\nIf you only have time for one thing, start with the budget.',
  ],
  [
    'Summarize the pilot feedback in three bullets',
    'The pilot feedback comes down to three points:\n\n1. People trust the summary but still open the source.\n2. Setup was quick, except for the calendar step.\n3. The weekly digest was requested more than any other feature.\n\nI can turn this into a short doc if that helps.',
  ],
  [
    'Can you make a table of next week\'s deadlines?',
    'Here is what I found:\n\n| Item | Owner | Due |\n| --- | --- | --- |\n| Pricing proposal | Maya | Mon |\n| Launch email | Tomas | Wed |\n| Security review | Noor | Fri |\n\nThe launch email depends on the pricing decision.',
  ],
  [
    'How do I format dates as ISO in the export?',
    'Use a formatter before writing the row. For example:\n\n```ts\nconst iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);\nrows.map((r) => ({ ...r, due: iso(r.due) }));\n```\n\nThat keeps the column sortable in a spreadsheet.',
  ],
  [
    'Draft a short reply declining the meeting',
    'Here is a draft:\n\n> Thanks for the invite. I cannot make this one, but I would love to catch up on the notes afterwards. Could you share a recording or a short summary?\n\nWant it warmer or more formal?',
  ],
  [
    'What changed since yesterday?',
    'Since yesterday:\n\n- Three new emails, one marked important\n- The **Design critique** moved to 2:00 PM\n- Two tasks were completed by the team\n\nNothing needs action right away.',
  ],
];

export const CHAT_THREAD_TITLES: readonly string[] = [
  'Plan for the week', 'Pilot feedback summary', 'Draft reply to vendor', 'Budget questions', 'Export date format',
  'Offsite ideas', 'Interview prep', 'Pricing page copy', 'Reading list', 'Roadmap sketch',
];

export const CHANGELOG: readonly [string, string, string[]][] = [
  ['Faster board loading', 'improved', ['Large boards open noticeably quicker', 'Thumbnails load as you scroll']],
  ['Table formulas', 'new', ['Use SUM, AVERAGE and IF in any cell', 'Formulas update as you type']],
  ['Calendar view fixes', 'fixed', ['Events no longer overlap at month edges', 'Today is highlighted correctly']],
  ['Keyboard shortcuts panel', 'new', ['Press question mark to see every shortcut']],
  ['Clearer empty states', 'improved', ['Every widget explains what to do next']],
  ['Focus mode polish', 'improved', ['Faded items stay readable', 'The timer remembers its last length']],
  ['Link previews', 'new', ['Pasted links show a title and a short description']],
  ['Sticky note colors', 'fixed', ['Colors now match in dark mode']],
];

export const ONBOARDING_ROLES: readonly [string, string][] = [
  ['Founder or owner', 'Running the whole thing and wearing every hat'],
  ['Designer', 'Making interfaces, brands and visual systems'],
  ['Engineer', 'Building and shipping software'],
  ['Operations', 'Keeping projects, people and money on track'],
  ['Sales or success', 'Working with customers every day'],
  ['Researcher or writer', 'Reading, thinking and putting it into words'],
];

export const FILE_NAMES: readonly [string, string][] = [
  ['Q1 planning notes', 'doc'], ['Budget model 2026', 'sheet'], ['Launch deck', 'slides'], ['Signed agreement', 'pdf'],
  ['Hero concept', 'image'], ['Research clips', 'folder'], ['Export script', 'code'], ['Brand assets', 'zip'],
  ['Pilot interview notes', 'doc'], ['Pipeline tracker', 'sheet'], ['Offsite photos', 'folder'], ['Invoice 2041', 'pdf'],
];

export const BRIEF_ACTION_NOTES: readonly string[] = [
  'Approve the Q1 budget', 'Open the vendor shortlist', 'Fix the broken link in the proposal',
  'Reply to the venue', 'Review the contract changes', 'Approve the invoice batch',
  'Open the weekly report', 'Review the launch checklist',
];
