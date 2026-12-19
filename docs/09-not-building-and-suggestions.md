# 09. Not building, and suggestions

What the plan deliberately leaves out despite the completeness goal, and suggestions that would make the kit more robust later. Nothing here is scheduled.

## 1. Not in the kit, and why

| Left out | Why | What the kit provides instead |
| :-- | :-- | :-- |
| Screen recorder and page ink (`record/*`) | Bound to `chrome.scripting`, `chrome.tabs` and Document Picture-in-Picture | The `Stroke` item for ink on the board; a record button shell |
| Content script UI (`content/*`) | Vanilla DOM in a closed shadow root on other sites; cannot share a React tree or the page's CSS | Token values to copy; see suggestion 12 |
| Data, auth, connectors, sync, the task engine, model calls | The kit must not fetch or own app data | Props, callbacks and typed action names |
| File parsing (xlsx, docx, link previews) | App logic with network and permissions | `FileDrop`, `fetchPreview` callback |
| The audio and embed host for music (`focus/MusicHost.jsx`) | Third-party iframes and audio lifecycle | The timer and music panel UI |
| Web window header stripping (`web/frames.js`) | `declarativeNetRequest` rules | The window shell and device presets |
| Lab "tabs inside a card" (`lab/cardTabs.js`) | Disabled in the app, never rendered | The single tabs capability |
| alvo-kit modules the app never uses as they are (export to Excel, print, dashboard grid, dates) | Not needed to remove alvo-kit | Filters, menus, toasts and date fields rebuilt in Jody's styling |
| A router | The app has none, and you ruled it out | `renderLink` and `onNavigate` |
| A chart library | The app has none | Hand-drawn SVG chart set |
| Real-time collaboration (multi-user cursors, presence, conflict resolution) | The app's live sharing is app logic; the board only needs to accept remote transactions | `source: 'remote'` transactions, gesture rebase, `AgentCursor` which could render other users' cursors |
| Internationalization machinery | No second language in the app today | Every string is a prop or in a per-component `labels` object |
| Right-to-left layout | Not needed today | Logical CSS properties are used where free, so it is not blocked |
| Server-side rendering | The app is a client-only extension page | Components avoid `window` at module top level, so it is not blocked |
| Firefox and Safari support | The app targets `chrome120` | Standard APIs are preferred where there is a choice |
| Publishing to the npm registry | Not required to start | The package is publish-ready (`publint`, `attw`) |

## 2. Suggestions to make the kit more robust

### Design system

1. **Unify the two token families.** After integration, introduce one semantic token set (`--surface-1`, `--text-muted`, `--line`) and keep the old names as aliases for a version. It removes the dark-mode mismatch (`#18181B` next to `#2C2C2C`) and the three blues and five reds. It changes pixels, so it wants a design pass first.
2. **A real type scale.** Sizes run from 8.5 to 46 px with no steps. Map them to 8 to 10 named steps and adjust the outliers by a fraction of a pixel.
3. **Design tokens as data.** Keep tokens in one JSON source and generate the CSS, the Tailwind preset, TypeScript constants and a Figma variables file from it. The Figma connector could then sync tokens both ways.
4. **Figma Code Connect.** Map kit components to their Figma components so designs and code stay linked.
5. **A high-contrast theme and a forced-colors pass**, built on the same tokens.

### Board

6. **Deeper nesting and outlines.** With the generic parent and children model, an outline view of a board (parents, sub-items, progress) becomes cheap, and so does "collapse everything".
7. **Auto-layout for groups.** Linked groups could offer "distribute evenly" and "match heights"; sections could offer "tidy" (the app has `tidyArea`) with animated re-flow for every container.
8. **Smart guides with spacing.** Show equal-gap indicators between three or more cards, not only edge alignment.
9. **Board-level search and jump.** A find bar that pans to matches, built on the command bar.
10. **Spatial index tuning and canvas rendering for distant items.** At very low zoom, draw far-away cards as flat rectangles on a canvas layer (the boot painter already knows how). That would let boards grow past a few thousand items.
11. **Gesture recorder as a public tool.** The golden capture harness could become `jody-kit/devtools/recorder`: record a real interaction session, replay it as a test. Good for bug reports.

### Platform and reuse

12. **A web component build of a few primitives** (button, input, card, the ask box) so the content script's shadow-root UI and the popup can share the kit's look without React.
13. **A headless layer.** Export the hooks under the styled components (`useMenu`, `useDialog`, `useListbox`, `useDraggable`, `useResizable`, `useDropZone`) as a stable public API, so a future app with a different look can reuse the behavior.
14. **Widget SDK docs.** A short guide and a template repo for writing a widget, aimed at someone who has never seen the board code. The registry makes this realistic.
15. **Data-defined widgets end to end.** The recipe schema (`shared/schema/recipe.schema.json`) already describes widgets as data. The kit could validate recipes and render any recipe safely, so Jody can add widget types without a release, in line with "Jody writes data, never code".

### Quality

16. **Continuous integration.** A GitHub Actions workflow running `test:all` on every push, with visual diffs posted on pull requests. There is no CI in the plan because the repos are local today.
17. **Visual review service.** Chromatic or a self-hosted equivalent for reviewing visual changes side by side.
18. **Mutation testing on `board/core`** to check that the tests catch real mistakes in geometry code.
19. **Real-device touch testing.** Playwright emulates touch; pinch and long-press feel should be checked on an actual tablet and phone.
20. **Screen reader pass.** Axe catches structure, not experience. A manual pass with VoiceOver over the board, the command bar and the data grid.
21. **Performance budgets in jody-app's perf gate.** Add the kit's per-subpath sizes to the app's gate after integration, so a kit upgrade cannot silently grow the boot chunk.
22. **A drift bot.** Run `check:drift` on a schedule while both repos change, and open an issue listing jody-app files that moved since the commit the kit targets.
23. **Telemetry hooks.** An optional `onEvent` callback that reports interaction names with no content (which fits the app's fixed event catalog, D-21), so you can see which capabilities people use.

### Product

24. **Retire the `parity` profile** one release after jody-app runs fully on `unified`, to keep one code path.
25. **Unify connectors.** With `ConnectorCard` as one shell, Gmail, Calendar and Drive widgets (which have their own connect UI today) could move onto it too.
26. **Kanban as a first-class widget.** Today it is a template frame whose cards are ordinary board items. A dedicated widget with its own card model, swimlanes and work-in-progress limits would be stronger, at the cost of cards no longer being free board items.
