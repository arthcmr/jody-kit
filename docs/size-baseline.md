# Size baseline: jody-app extension build

Measured from `jody-app/extension/dist` (read-only, not rebuilt), built 2026-12-04. Sizes in KB (1024 bytes); gzip at level 9 with Node zlib. Regenerate with `node scripts/size-baseline.mjs` (it rewrites this file and keeps the kit section below).

Boot chunks are the files `extension/dist/index.html` loads directly: the entry script, its modulepreloads and the stylesheet. Everything else loads lazily (dynamic imports), the popup or the offscreen document.

## Summary

| Group | Files | Raw KB | Gzip KB |
| :-- | --: | --: | --: |
| Boot JS (entry + modulepreload) | 2 | 27.5 | 11.6 |
| First render JS (React app the boot entry imports, plus its static imports) | 4 | 281.5 | 94.4 |
| Boot + first render JS | 6 | 308.9 | 106.0 |
| Boot CSS | 1 | 53.8 | 11.9 |
| All JS | 120 | 1723.1 | 570.8 |
| All CSS | 3 | 117.6 | 24.1 |

The app's perf gate allows 120 KB gzip of initial JS. The kit's budgets are in the section below; the kit's share of the boot and first-render JS must fit in the headroom between the boot + first render row and that gate (about 14 KB).

## Every chunk

| File | Load | Raw KB | Gzip KB |
| :-- | :-- | --: | --: |
| `newtab-hXkk3Brt.css` | boot | 53.8 | 11.9 |
| `newtab-D_L3kJ1J.js` | boot | 21.6 | 8.8 |
| `geom-Dd4CSaLu.js` | boot | 5.9 | 2.8 |
| `main-C_v3C-nl.js` | first render | 139.9 | 48.7 |
| `index-DPTFVo0b.js` | first render | 139.4 | 44.6 |
| `bus-BBs1rn1c.js` | first render | 1.9 | 0.9 |
| `ids-BKyRMgJk.js` | first render | 0.2 | 0.2 |
| `ModelView-0D9EG2Yq.js` | lazy | 634.9 | 161.1 |
| `offscreen-BKycJPVk.js` | lazy | 92.9 | 33.2 |
| `main-D-OsXvqo.css` | lazy | 60.1 | 10.8 |
| `baked-7WMGZ0lu.js` | lazy | 40.6 | 10.4 |
| `UpdatesWindow-BV_PeTHl.js` | lazy | 35.0 | 11.2 |
| `TopBar-CsNDeg1N.js` | lazy | 29.2 | 9.7 |
| `Gallery-Bd33J3-E.js` | lazy | 24.9 | 8.4 |
| `recorder-Dk2mWrtG.js` | lazy | 22.9 | 9.5 |
| `Cards-Bl6mjmUq.js` | lazy | 21.1 | 6.1 |
| `fakeGoogle-Dl5KMoaO.js` | lazy | 19.6 | 8.0 |
| `OnDemand-BCuHXauM.js` | lazy | 19.2 | 6.3 |
| `renderers-BZrJ5V6w.js` | lazy | 18.0 | 6.2 |
| `Onboarding-CNLZUknx.js` | lazy | 16.8 | 6.7 |
| `Commands-CQavbW8m.js` | lazy | 16.6 | 7.0 |
| `Settings-CBiWirX1.js` | lazy | 15.7 | 6.0 |
| `Grid-rx8A753F.js` | lazy | 15.0 | 5.3 |
| `TimerPanel-D0FlGTYP.js` | lazy | 14.7 | 5.5 |
| `providers-BGoMWRLS.js` | lazy | 13.3 | 5.0 |
| `modelKeys-DwiYKmf_.js` | lazy | 12.4 | 4.4 |
| `ContextMenu-HrhaUjPc.js` | lazy | 12.2 | 4.6 |
| `media-CQroFUSi.js` | lazy | 11.7 | 4.8 |
| `data-C-WVc8MQ.js` | lazy | 11.6 | 4.6 |
| `engine-DskwlvAE.js` | lazy | 11.1 | 4.6 |
| `ChatPanel-BehygszU.js` | lazy | 11.1 | 3.7 |
| `Inspector-DJobIqNb.js` | lazy | 10.0 | 4.1 |
| `LinkViews-_TSK8PWf.js` | lazy | 9.8 | 3.4 |
| `Viewer-CEF0TA6a.js` | lazy | 9.7 | 3.5 |
| `bits-73MHzTPB.js` | lazy | 9.5 | 3.9 |
| `PlanView-D2R3mQPa.js` | lazy | 9.4 | 3.9 |
| `ZoneHandles-xx-iGOMZ.js` | lazy | 8.9 | 3.0 |
| `PromptNode-BCL1Reg3.js` | lazy | 8.5 | 3.4 |
| `WebWindow-B77CtL7t.js` | lazy | 8.5 | 3.5 |
| `MediaCard-CpfKRJsK.js` | lazy | 8.2 | 3.2 |
| `addCards-B-fU19TB.js` | lazy | 7.7 | 3.5 |
| `tables-T4TDCKnj.js` | lazy | 7.6 | 3.5 |
| `DockedPanels-B2Oed44R.js` | lazy | 7.3 | 3.2 |
| `client-Do--NjsA.js` | lazy | 7.2 | 2.9 |
| `content-CzRDV4mu.js` | lazy | 6.9 | 3.3 |
| `OrgPanel-7nkpT49c.js` | lazy | 6.9 | 2.9 |
| `LinkSet-nDTjIxdR.js` | lazy | 6.5 | 2.6 |
| `ItemPanel-BwNB7kdc.js` | lazy | 5.9 | 2.5 |
| `itemActions-CPIGCds3.js` | lazy | 5.7 | 2.6 |
| `ColorPicker-D4V9Wwwj.js` | lazy | 5.7 | 2.6 |
| `Spinner-BSwbLNeh.js` | lazy | 5.3 | 2.4 |
| `areas-BFsKwmGn.js` | lazy | 5.1 | 2.4 |
| `Pages-C7FEJtbP.js` | lazy | 4.9 | 2.1 |
| `docs--fMBBV-J.js` | lazy | 4.8 | 2.4 |
| `links-CNEJD2Fy.js` | lazy | 4.6 | 2.2 |
| `calendar-C_elFC48.js` | lazy | 4.5 | 2.2 |
| `frameOps-o76XHeuX.js` | lazy | 4.4 | 2.1 |
| `transition-aBqAy2Qa.js` | lazy | 4.2 | 2.0 |
| `planOps-BXIvQsWq.js` | lazy | 4.2 | 1.9 |
| `chats-CplvqQ8O.js` | lazy | 4.1 | 1.9 |
| `index-BuNvYwQm.js` | lazy | 4.0 | 1.9 |
| `ListView-3hKN-GLZ.js` | lazy | 3.8 | 1.8 |
| `popup-ZACVd8GC.css` | lazy | 3.7 | 1.4 |
| `MiniMap-7qRcYy_O.js` | lazy | 3.7 | 1.9 |
| `WidgetMenu-COnaj8Ly.js` | lazy | 3.7 | 1.5 |
| `docx-N_ZRL-bm.js` | lazy | 3.5 | 1.6 |
| `Sections-ClwoFA-e.js` | lazy | 3.3 | 1.8 |
| `Frame-BP_Ok3ne.js` | lazy | 3.3 | 1.6 |
| `files-BKQ7FSkm.js` | lazy | 3.3 | 1.5 |
| `Calendar-Bq6HKNQ7.js` | lazy | 3.2 | 1.4 |
| `BoxHandles-B2gNfj9j.js` | lazy | 3.1 | 1.4 |
| `Area-BQaHJ6m5.js` | lazy | 3.1 | 1.5 |
| `clip-DKqbMXEA.js` | lazy | 3.1 | 1.5 |
| `StickyHandles-DRE9urTo.js` | lazy | 2.7 | 1.3 |
| `FocusBar-RmwsN5Uw.js` | lazy | 2.6 | 1.3 |
| `MusicHost-BNd-7oNb.js` | lazy | 2.5 | 1.2 |
| `tabOps-BZTswD-R.js` | lazy | 2.5 | 1.3 |
| `PlusMenu-CitxMELH.js` | lazy | 2.5 | 1.0 |
| `PlayerCard-qhWshnl7.js` | lazy | 2.4 | 1.3 |
| `TableCard-BSth0IIz.js` | lazy | 2.4 | 1.2 |
| `popup-Bugww9A7.js` | lazy | 2.3 | 1.2 |
| `analytics-CeoHTNRm.js` | lazy | 2.3 | 1.2 |
| `Markdown-DP38NY_y.js` | lazy | 2.1 | 0.8 |
| `Edges-8lDypcOn.js` | lazy | 2.1 | 1.0 |
| `DocCard-xj-L7MsO.js` | lazy | 2.0 | 0.9 |
| `dockOps-B6WOCkLW.js` | lazy | 2.0 | 1.0 |
| `VoiceRec-DWSskJuz.js` | lazy | 1.9 | 1.0 |
| `fit-B3jPUvES.js` | lazy | 1.9 | 1.0 |
| `og-ayOQxoLI.js` | lazy | 1.5 | 0.8 |
| `events-CbErT42g.js` | lazy | 1.4 | 0.6 |
| `film-DCuvIbsu.js` | lazy | 1.3 | 0.5 |
| `lock-Cbnqjr1D.js` | lazy | 1.2 | 0.5 |
| `split-BvG9IoHU.js` | lazy | 1.2 | 0.6 |
| `web-BIlyGPoi.js` | lazy | 1.1 | 0.7 |
| `vars-B7eQKCMB.js` | lazy | 1.1 | 0.6 |
| `SettingsPlaceholder-C-_5O_K5.js` | lazy | 1.1 | 0.6 |
| `useOutside-Clg0spaG.js` | lazy | 0.9 | 0.5 |
| `settings-BEgByzRR.js` | lazy | 0.9 | 0.5 |
| `autonomy-F8906010.js` | lazy | 0.8 | 0.5 |
| `commands-CuR_Rjz8.js` | lazy | 0.8 | 0.5 |
| `Toggle-CJyVccFp.js` | lazy | 0.8 | 0.5 |
| `wand-sparkles-De67m5Ki.js` | lazy | 0.7 | 0.4 |
| `sparkles-BCUVpKqN.js` | lazy | 0.7 | 0.4 |
| `pack-CCVmUQph.js` | lazy | 0.6 | 0.4 |
| `trash-2-CV43qcoW.js` | lazy | 0.5 | 0.3 |
| `layout-grid-BKXPvv67.js` | lazy | 0.5 | 0.3 |
| `pencil-CrGgYegf.js` | lazy | 0.4 | 0.3 |
| `image-jy7zWChT.js` | lazy | 0.4 | 0.3 |
| `app-window-BSlvltCb.js` | lazy | 0.4 | 0.3 |
| `external-link-wGza3vE0.js` | lazy | 0.4 | 0.3 |
| `type-BnZlYD00.js` | lazy | 0.4 | 0.3 |
| `globe-DMejjKs9.js` | lazy | 0.4 | 0.3 |
| `link-2-CEji_GeJ.js` | lazy | 0.4 | 0.3 |
| `copy-DYvK7nCE.js` | lazy | 0.4 | 0.3 |
| `table-2-D0lj9wYd.js` | lazy | 0.4 | 0.3 |
| `rotate-ccw-NJsSXgV8.js` | lazy | 0.4 | 0.3 |
| `search-CpHXWOOT.js` | lazy | 0.3 | 0.3 |
| `plus-XR7SsjyB.js` | lazy | 0.3 | 0.2 |
| `chevron-down-CkFCQe96.js` | lazy | 0.3 | 0.2 |
| `updatesOpen-DMWl4IzI.js` | lazy | 0.2 | 0.2 |
| `tabStore-DbwvPFay.js` | lazy | 0.1 | 0.1 |
| `index-CZeni9qk.js` | lazy | 0.1 | 0.1 |
| `cls-qEtl4McZ.js` | lazy | 0.1 | 0.1 |

<!-- kit-budgets -->
## jody-kit budgets

Measured on Dec 18, 2026 (PT) with `npm run size` after `npm run build`: gzip of everything a subpath exports (`import *`), minified, peers (react, react-dom, lucide-react, three) not counted. Sizes here use size-limit's kB (1000 bytes), unlike the jody-app tables above. Each limit in `.size-limit.cjs` is the measured size plus about 10%, rounded up to 0.1 kB, and there is no default: a new export without a row fails `npm run size`. An app that imports a few names pays less than the row, because the package is tree-shakable (`sideEffects` is css only).

| Subpath | Measured kB | Budget |
| :-- | --: | --: |
| `jody-kit/primitives` | 8.88 | 9.8 kB |
| `jody-kit/forms` | 27.65 | 30.5 kB |
| `jody-kit/filters` | 19.34 | 21.3 kB |
| `jody-kit/overlays` | 12.98 | 14.3 kB |
| `jody-kit/feedback` | 9.79 | 10.8 kB |
| `jody-kit/shortcuts` | 7.14 | 7.9 kB |
| `jody-kit/navigation` | 37.47 | 41.3 kB |
| `jody-kit/icons` | 30.98 | 34.1 kB |
| `jody-kit/charts` | 17.95 | 19.8 kB |
| `jody-kit/table` | 14.96 | 16.5 kB |
| `jody-kit/chat` | 19.19 | 21.2 kB |
| `jody-kit/board` | 65.15 | 71.7 kB |
| `jody-kit/board/core` | 48.25 | 53.1 kB |
| `jody-kit/board/handles` | 46.38 | 51.1 kB |
| `jody-kit/board/boot` | 2.67 | 3 kB |
| `jody-kit/board/compat` | 2.67 | 3 kB |
| `jody-kit/board/full` | 224.30 | 246.8 kB |
| `jody-kit/items` | 71.73 | 79 kB |
| `jody-kit/widgets` | 92.86 | 102.2 kB |
| `jody-kit/exec` | 80.67 | 88.6 kB |
| `jody-kit/media/model` | 2.15 | 2.4 kB |
| `jody-kit/agent` | 7.38 | 8.2 kB |
| `jody-kit/surfaces` | 21.63 | 23.8 kB |
| `jody-kit/devtools` | 7.98 | 8.8 kB |
| `jody-kit/fixtures` | 12.61 | 13.9 kB |
| `jody-kit/fixtures/exec` | 45.45 | 50.1 kB |
| `jody-kit/tokens` | 5.41 | 6 kB |
| `jody-kit/board/boot (paint path)` | 1.06 | 1.2 kB |

What the numbers say:

- **`board/boot`** is 2.67 kB as a whole entry because it also holds the snapshot builder (`buildBootSnapshot`, which runs when the app saves, and the sticky colours it reads). The boot path is only `paintBoot` and `parseBootSnapshot`: **1.06 kB** (painter 1.1 kB raw gzip, plus the grid style it draws), measured by the extra `(paint path)` row with a 1.2 kB budget. An app that imports just those two names from `jody-kit/board/boot` gets that; the whole entry cannot go under 2 kB without removing the snapshot builder from the subpath.
- **`agent`** was 29.1 kB. `AgentCursor` drew its arrow through the `icons` barrel, whose `cursors` file also held `CursorGlyph` and its 84 path glyphs (21 kB gzip). `CursorGlyph` now lives in its own file, so the arrow no longer pulls the glyph data: 7.4 kB.
- **`icons`** (31.0 kB) is large because it ships the 84 cursor glyph paths and the brand marks; a consumer that imports a few icons pays for those only.
- **`board/full`** (224 kB) is everything: it is the lazy chunk, never the boot path. In the jody-stack consumer it is a separate dynamic chunk.
- **jody-stack consumer, boot headroom:** the app's boot + first render is 106.0 KB against the 120 KB gate, so the kit may add about 14.0 KB. `npm run test:consumers` builds a jody-app-shaped app (boot entry calling `paintBoot`, `Button` and `applyTheme` on first render) and counts only jody-kit's own code in the initial chunks (a build plugin minifies and gzips each kit module): **1.1 kB** in the boot entry and **2.2 kB** in boot + first render, so it passes with room to spare. That figure is the kit's contribution, not the consumer's total (which is mostly React).
- **Sync to jody-app 12424b6 (Dec 18, 2026 PT):** two budgets were raised to the new measured size plus 10%. `board` went from 56.83 to 65.15 kB (drag and wheel modes, pan inertia, edge pan, dock hits and presses, section drop-in, the step slot layer) and `widgets` from 83.65 to 92.86 kB (timer and music cards with their bodies, the Slack thread, inbox account tabs). The other rows keep their first measurements; every other subpath is still under its budget.
- **Executive cards, own subpaths (Dec 19, 2026 PT, JK-69):** the phase 3 foundation put the cards in `widgets`, `board/full` and `fixtures`, which broke all three budgets (115.98, 263.6 and 24.95 kB). With the cards in `jody-kit/exec` and `jody-kit/fixtures/exec` and the `exec` type out of the default registry (JK-70), the three are back under their unchanged budgets: `widgets` 96.64, `board/full` 245.27, `fixtures` 12.61 kB. The two new rows are measured with all 34 persona cards and the cross-area card registered (some persona files were still being finished), plus 10%. `board/full` has 1.5 kB of headroom left.
