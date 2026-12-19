# Research reports

Raw output from the research passes that the plan is built on (Dec 18, 2026 PT). They hold the file-level detail the plan summarizes: exact Tailwind classes, CSS values, interaction constants and `file:line` citations into jody-app. The build uses them as the fidelity reference.

They are working notes, not polished documents. Where a report and the plan disagree, the plan wins. Where two reports disagree, the later, narrower one wins (the `b`, `c`, `d` passes were run to correct and deepen the first passes).

| Report | Scope | Model | Notes |
| :-- | :-- | :-- | :-- |
| [01-alvo-kit-consumption.md](01-alvo-kit-consumption.md) | Every alvo-kit import, prop, CSS coupling and subtle behavior jody-app relies on | Sonnet 5.5 | Section 5 is the replacement checklist |
| [02-stack-and-dependencies.md](02-stack-and-dependencies.md) | jody-app's installed versions, build, perf gate, CSP, ports; alvo-kit's tooling; version table checked against the npm registry | Sonnet 5.5 | Peer ranges were verified in the registry; the combined toolchain has not been run yet |
| [03-inventory-board-engine.md](03-inventory-board-engine.md) | Board, items, lab, cursors, store, lib: per-file inventory, item model, store API, shortcuts | Sonnet 5.5 | Skimmed some large files; see 03b |
| [03b-engine-lab-detail.md](03b-engine-lab-detail.md) | Full read of `cursors/engine.js`, lab files, the Jody cursor, decisions D-75 to D-92, proposed engine decomposition and golden tests | Sonnet 5.5 | Line numbers inside sections 1.3 to 1.9 may be off by tens of lines |
| [04-inventory-widgets-cards.md](04-inventory-widgets-cards.md) | First pass over widgets and cards | Sonnet 5.5 | Thin; superseded in detail by 04b, 04c, 04d |
| [04b-widgets-tasks-detail.md](04b-widgets-tasks-detail.md) | The 12 registry widgets, WidgetFrame, task cards, ConnCard, SlackCard, the brief card, VoiceRec | Sonnet 5.5 | |
| [04c-containers-tables-charts-detail.md](04c-containers-tables-charts-detail.md) | Links card, Kanban and templates, Section, Calendar, Grid, formulas, charts | Sonnet 5.5 | |
| [04d-media-web-notes-overlays-detail.md](04d-media-web-notes-overlays-detail.md) | Stickies and subnotes, handles, media, web window, pages, overlays, context menu, record, design, popup, content script | Sonnet 5.5 | Corrects several earlier assumptions (no wobbly sticky border, viewer has no pan) |
| [05-inventory-app-chrome.md](05-inventory-app-chrome.md) | Top bar, dock, panels, chat, command palette, settings, onboarding: per-file inventory and UI pattern catalog with 24 inconsistencies | Sonnet 5.5 | |
| [06-interaction-primitives-analysis.md](06-interaction-primitives-analysis.md) | The four gold standards as behavioral specs, the 39 type lists, a recommended unified architecture | Opus 5.5 | The capability table is derived from code, not tested in a browser |

Coverage check: a script compared every non-test file under `extension/src/{newtab,lib,popup,content}` (222 files) against these reports. Every file is mentioned at least once.

Final synthesis, the architecture decisions and the plan documents one level up were written by the lead model (Fable 5.2).
