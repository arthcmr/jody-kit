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

## Fixture data

- `data[cardId](day)` returns `D` for Monday to Friday. Derive every figure from `../selectors` (promises by owner, due day or what they move; deals by stage; spend by category and day; meetings by person; cash, burn, revenue, invoices, deliveries, incidents). Never type a shared figure in by hand: the deal value on your board must be the deal value on every board (`STORY` in `world.ts` names them).
- Domain facts no selector has (campaigns, candidates, pull requests, design requests) go in your own data file, seeded with `streamFor(EXEC_SEED, '<p>:<name>')`, and tied to the week where they can be (a status that changes on the day the week says).
- `edges[cardId]()` returns at least three named cases: fifty rows with long names and negatives, all zeros, one row.
- Invented data only: names from the kit's banks, `example.com` emails, no real people. Copy in sentence case, no exclamation marks, no long dashes.

## Tests and stories

- `<p>.test.ts`: change `PERSONA`, the titles, the attention arcs (one `it` per card, pinning Monday to Friday) and the shared-figure checks. The rest is generic: `auditPersona` checks every variant on every day and edge, and the render loop draws all of them in every state.
- `<P>.stories.tsx`: one story per card with `<VariantGrid cardId="..." />`, light and dark, plus `States` and `Week`. Keep the `eight` play function: it asserts that nothing inside a card body is cut off by its card (`overflowOffenders`). Cards are sized to their content by `execViewSize`; if your view is clipped, return fewer rows or shorter text, and tell the lead if the estimate for a kind is wrong.
- Run: `npx vitest run --project unit fixtures/exec src/widgets/exec`, the story run for `stories/exec`, `npx tsc --noEmit -p tsconfig.json`, `node scripts/check-src.mjs`, `node scripts/check-fixtures.mjs`. Then render your stories and look at them: fix what is cramped, clipped or unclear.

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
| `heat` | A strip of days, or a small grid |
| `series` | Lines over time, with a plan line |
| `table` | A small table |
| `thumbs` | Thumbnails with an age badge |
| `agenda` | Items grouped under days |
| `split` | Two small views side by side (never a split in a split) |
