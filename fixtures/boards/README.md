# Board fixtures (placeholder)

Board layouts live here once the item types exist. Another unit adds them; this file only records the plan.

Intended files, one per scenario in `docs/06-testing-and-playground.md` section 5:

- `empty.ts`: first run, no items.
- `working.ts`: top bar, stickies with sub-notes, a Kanban, Links, a Section, linked brief cards, data widgets.
- `planning.ts`, `focus.ts`, `docked.ts`, `connected.ts`, `templates.ts`, `tables-charts.ts`, `media.ts`.
- `heavy.ts`: 500 items for performance checks.
- `everything.ts`: every registered item and widget type on one board.

Rules for every layout: build items from the generators in `fixtures/` (for example `createSeed('everything')`), place them
at fixed coordinates, use ids derived from the seed, and never embed real data. Export a plain serializable object so the
same layout can load in a story, a scenario and an end-to-end test.
