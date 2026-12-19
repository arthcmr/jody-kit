# Executive cards: how to add a persona's cards

For the seven persona workers. The architecture is fixed (JK-63 to JK-68); the finance chief's five cards are the worked example. Read `src/widgets/exec/types.ts` first: it is the whole contract.

## What a card is

A card answers one Monday-morning question. It is a **spec**: a typed input schema `D`, an attention rule, and four **takes** (what it shows), each in two **treatments** (how it shows it). A treatment is a pure function from `D` to an `ExecView`, a small data object with a `kind`. One display per kind draws it. You write no JSX and no CSS.

## The files you own

Touch only these (`<p>` is `ceo`, `cro`, `cto`, `cpo`, `cmo`, `design` or `people`):

| File | Holds |
| :-- | :-- |
| `src/widgets/exec/cards/<p>.ts` | Schemas, helpers and specs. Fill the exported `<P>_CARDS` array. |
| `fixtures/exec/data/<p>.ts` | `data` and `edges` for each card. Fill the exported `<p>Data`. |
| `fixtures/exec/data/<p>.test.ts` | New. Copy `cfo.test.ts`. |
| `stories/exec/cards/<P>.stories.tsx` | New. Copy `Cfo.stories.tsx`. |

Do not edit the registry, the displays, the parts, `world.ts`, `week.ts`, `selectors.ts` or another persona's files. If a kind cannot show what you need, or the week lacks a fact, say so in your report.

## Imports (JK-69)

The cards and their fixtures have their own subpaths, so apps that do not show them do not pay for them:

| What | Import from | Inside the kit |
| :-- | :-- | :-- |
| Types, builders, `ExecCard`, the registry, `execWidgets`, `ExecHostProvider` | `jody-kit/exec` | card files use relative paths (`../types`, `../format`) |
| The company, the week, selectors, `execData`, `execHost`, the persona boards | `jody-kit/fixtures/exec` | fixture files use relative paths (`../selectors`) |
| The clock and seeds (`FIXED_NOW`, `FIXED_TIME_ZONE`, `streamFor`) | `jody-kit/fixtures` | `../../clock`, `../../helpers` |

`jody-kit/widgets` and `jody-kit/fixtures` no longer export any of it, and the default board registry (`allWidgets`) has no `exec` type: a board that shows cards passes `widgetOptions={{ extra: execWidgets }}` (JK-70). A test or story copied from the CFO's before this change imports from the old paths: change `'jody-kit/widgets'` to `'jody-kit/exec'` and the exec names from `'jody-kit/fixtures'` to `'jody-kit/fixtures/exec'`.

## Steps, per card

1. **Schema.** Declare `export interface <Name>Data` with TSDoc on every field. Minimal and source-agnostic: what a host could fill from any backend. Amounts are numbers, times are epoch ms (noon local for a calendar day), people are `Who`. No provider names, no preformatted strings, no `today` read from a clock: the host passes it.
2. **Helpers.** Export the pure functions that derive figures from `D` (see `runwayMonths`, `spendRows`, `receivables`). Takes and the attention rule share them, so they cannot disagree.
3. **Attention.** `attention(d)` returns `'calm'`, `'watch'` or `'act'`. Calm is the normal answer. Write the thresholds in the spec's TSDoc, in numbers.
4. **Four takes.** Each has `id` (kebab case), `label` (the card's subtitle), `kinds: { a, b }`, and `a(d)`, `b(d)`. The two treatments must differ in **kind** (a list against a timeline, a number against a bar), not be one kind restyled, and each must return the kind it declares.
5. **Values, not strings.** Build values with `money()`, `count()`, `percent()`, `months()`, `days()`, `ratio()`, `date()`, `monthYear()`. Put values into sentences with the `say` tag: ``say`${money(d.cash)} in the bank` ``. The display formats them in the host's locale.
6. **Changes.** A `delta` is the signed change (`m - last`) with `goodWhen: 'up' | 'down'`. The chip derives its arrow, sign and colour from that one number: never pass an absolute value. Do not put a number chip under a date: say it in the note ("2.4 mo sooner than a month ago").
7. **Tone.** `good`, `warn`, `crit` or `neutral` on rows, bars and numbers, from the same thresholds as attention. Leave it out when nothing is judged. Colour is never the only cue: give a `status` word too.
8. **Empty and error.** `emptyText` says what would appear and which source category is missing, in one or two sentences. A treatment given empty data returns a view with no rows; the card then shows `emptyText` by itself. If "nothing" is itself the answer (nothing is late), return a `summary` or `note` that says so.
9. **Register.** Add the spec to `<P>_CARDS`, in the order of the brief. The people persona's cards set `privacy: 'restricted'`.

## Boards and the cross-area card

You do not lay anything out. `execBoard(persona, day)` (`fixtures/exec/boards.ts`, JK-71) builds your board from the registry: a "Connected sources" row of source cards (one per mock connector your cards read, with what each feeds), then a section per card in the order of `<P>_CARDS`, titled with the card's title, its question under the title, and its eight variants in a 4 by 2 grid (columns: takes 1 to 4; rows: A, then B), each captioned "Take 2 · B" and sized by `execViewSize` for that day's data. So the sizes your treatments return are the sizes on the board: if a card is clipped on the board, it is clipped in your story too. Restricted cards appear only on their owner's board and the chief executive's. `execBriefingBoard(day)` finds the chief executive's cards by id (`ceo.briefing`, `ceo.promises`, `ceo.owe`, `ceo.company`), else by title. The playground page "Exec cards" (`#/exec/<person>/<day>/<scenario>`) shows every board.

"Promise with impact" (`cross.promise-impact`, `src/widgets/exec/cards/cross.ts`, JK-73) is a cross-area card: `scope: 'cross'`, one take, shown on the chief executive's board. `execCardsOf('ceo')` leaves it out, so your counts do not change; `execCrossCards('ceo')` lists it.

## Fixture data

- `data[cardId](day)` returns `D` for Monday to Friday. Derive every figure from `../selectors` (promises by owner, due day or what they move; deals by stage; spend by category and day; meetings by person; cash, burn, revenue, invoices, deliveries, incidents). Never type a shared figure in by hand: the deal value on your board must be the deal value on every board (`STORY` in `world.ts` names them).
- Domain facts no selector has (campaigns, candidates, pull requests, design requests) go in your own data file, seeded with `streamFor(EXEC_SEED, '<p>:<name>')`, and tied to the week where they can be (a status that changes on the day the week says).
- `edges[cardId]()` returns at least three named cases: fifty rows with long names and negatives, all zeros, one row.
- Invented data only: names from the kit's banks, `example.com` emails, no real people. Copy in sentence case, no exclamation marks, no long dashes.

## Tests and stories

- `<p>.test.ts`: change `PERSONA`, the titles, the attention arcs (one `it` per card, pinning Monday to Friday) and the shared-figure checks. The rest is generic: `auditPersona` checks every variant on every day and edge, and the render loop draws all of them in every state.
- `<P>.stories.tsx`: one story per card with `<VariantGrid cardId="..." />`, light and dark, plus `States` and `Week`. Keep the `eight` play function: it asserts that nothing inside a card body is cut off by its card (`overflowOffenders`). Cards are sized to their content by `execViewSize`; if your view is clipped, return fewer rows or shorter text, and tell the lead if the estimate for a kind is wrong.
- Run: `npx vitest run --project unit fixtures/exec src/widgets/exec`, the story run for `stories/exec`, `npx tsc --noEmit -p tsconfig.json`, `node scripts/check-src.mjs`, `node scripts/check-fixtures.mjs`. Then render your stories and look at them: fix what is cramped, clipped or unclear.

## Options worth knowing (JK-74 to JK-76)

| Option | Where | Use it for |
| :-- | :-- | :-- |
| `summary` | `ranked`, `people`, `promises` | One sentence above the rows. With no rows it is the answer ("Nothing is late."), and the card shows it instead of its empty state. |
| `yDomain: 'fit'` | `series` | Rates and usage, where a zero baseline flattens the line. Leave the default (`zero`) for money and counts. |
| `partial: true` | a `series` line | The last point is a period that is not over: dashed last segment, "so far" in the tooltip. |
| `domain`, `values` | `heat` | Shades span the cells' own range unless you give `[0, max]`; values are written in cells wide enough (`values: false` to stop). |
| `text` | a `heat` cell | A value in its own unit (say`${money(n)}`) or a word; `value` still sets the shade. |
| `priority: 2 \| 3` | a `table` column | Left out, 3 first, when the card is too narrow. Keep the row's name and main figure at 1. Never trim columns by hand. |
| `{ text: say\`...\`, tone }` | a `table` cell | A status word with its judgement. |
| `layout: 'hero'`, `badge: { label, tone }` | `thumbs` | The first item large; an age (say`${days(n)}`) or a word on the badge. |
| `goodWhen: 'none'` | a `funnel` stage | A count that is neither good nor bad when it rises (work coming in). |
| `minutes()`, `sameLocalDay()`, `localDayStart()` | format | Durations; "is this today" in the host's zone, never UTC's. |
| `defineExecHeadline(card, {...})` | `cards/<p>.ts` | Your one number on the chief executive's company panel, read from your own card's data with your card's thresholds. Export it as `<P>_HEADLINE`; the registry lists it in `EXEC_HEADLINES`. |

Fixture selectors added for shared facts: `lastOneOnOne`, `nextOneOnOne`, `weekOneOnOnes` (one 1:1 schedule for every reporting line), `approvalsWaitingOn` (what someone has to sign off, at the same age on every board), `promisesTo`, `customerPromises`, `spendByCategory(day, ids)`. A card's data never names pay, health or anything else private about a person: `auditPersona` checks.

## Which kind for what

| Kind | Use it for |
| :-- | :-- |
| `stat` | One headline number, with a change, a trend, a target and one sentence |
| `target` | Parts of one bar against a target tick |
| `ranked` | Rows with a value, a bar and a reference tick |
| `promises` | Who promised what, by when, status and stake |
| `people` | A row per person with chips and a last-contact age |
| `timeline` | Bars and due dates on a date axis, with today |
| `funnel` | Stages with the drop between them |
| `stacked` | A few bars split by the same categories |
| `heat` | A strip of days, or a small grid (shaded over its own range) |
| `series` | Lines over time, with a plan line |
| `table` | A small table |
| `thumbs` | Thumbnails with an age badge |
| `agenda` | Items grouped under days |
| `split` | Two small views side by side (never a split in a split) |
