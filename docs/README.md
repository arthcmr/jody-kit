# jody-kit plan

Status: **built to version 0.1.0, not published** (Dec 18, 2026 PT), brought up to jody-app commit `12424b6` (D-93 to D-123) the same day. The docs below were written as a plan before the build; where code and plan differ, [10-status.md](10-status.md) and [FEATURE_MAP.md](FEATURE_MAP.md) describe what exists. No file in `jody-app` or `alvo-kit` was changed by the plan or the build. Integration into jody-app is a later, separate step.

jody-kit is a standalone, importable npm module holding every component, widget, board primitive and UI pattern jody-app uses today, so that jody-app can delete `alvo-kit` and depend on jody-kit only.

## How to read this

| Doc | What it answers |
| :-- | :-- |
| [01-inventory.md](01-inventory.md) | Every component and every jody-app source file, where it lands in the kit, and the decision for each. |
| [02-stack-and-compatibility.md](02-stack-and-compatibility.md) | jody-app's exact stack, the kit's stack, every version difference and how compatibility is kept. Packaging (TypeScript in, JS plus type files out). |
| [03-architecture.md](03-architecture.md) | Module layout, layering rules, tokens and styling, the "no router, no data fetching" rule, responsive rules. |
| [04-board-primitives.md](04-board-primitives.md) | The unified board system: one capability registry so every widget gets resize, link, group, dock, drop-into, nesting and tabs. Before and after matrix per widget. |
| [05-alvo-kit-replacement.md](05-alvo-kit-replacement.md) | Exactly how jody-app uses alvo-kit today and how jody-kit covers 100% of it. |
| [06-testing-and-playground.md](06-testing-and-playground.md) | Unit tests, Storybook with interaction and accessibility checks, Playwright on desktop, tablet and phone, scenario pages with seeded data, the consumer test, and the browsable playground with its ports. |
| [07-build-plan.md](07-build-plan.md) | Phases, order, acceptance for each, which model does which part, risks. |
| [08-decisions.md](08-decisions.md) | Every assumption I made so the plan would not block, with the alternative. **Read section 1 first: it lists the few decisions worth your attention.** |
| [09-not-building-and-suggestions.md](09-not-building-and-suggestions.md) | What is deliberately left out, and suggestions to make the kit more robust later. |
| [10-status.md](10-status.md) | What is built against each phase of 07, what is partial or not built, known gaps and deviations from the app. |
| [FEATURE_MAP.md](FEATURE_MAP.md) | Every subpath's exports with story ids, test files and status, plus every board item and widget type. |
| [BUILD_GUIDE.md](BUILD_GUIDE.md) | Rules every unit of work follows (ownership, hard rules for `src/`, conventions, verification). |
| [size-baseline.md](size-baseline.md) | jody-app's current build sizes, the source of the size budgets. |
| [fmap/](fmap/) | Class alias table and the board's DOM contract. |
| [research/](research/README.md) | The raw research reports the plan is built on (file-level detail, exact classes, constants, line numbers). |

## The plan in one page (as written before the build)

**What it is.** One package, `jody-kit`, written in TypeScript, shipped as ESM JavaScript plus `.d.ts` files, with subpath imports (`jody-kit/primitives`, `jody-kit/board`, `jody-kit/widgets` and so on). A plain JS app imports it unchanged. Zero runtime dependencies; React, react-dom and lucide-react are peer dependencies in the exact ranges jody-app already has installed.

**What goes in.** jody-app has 222 UI source files (about 37,000 lines). Roughly three quarters of them map into the kit; the rest is app logic that stays (data, transport, persistence, platform APIs). The inventory sorts them into: foundations (tokens, Tailwind preset, icons), primitives and forms, filters, overlays, feedback and toasts, navigation, shortcuts and command bar, charts, tables, chat, the board itself (camera, pan, zoom, grid, selection, handles, cursors, the Jody cursor), all board items and widgets, and approximated app surfaces (settings, onboarding, org, popup).

**The main design decision.** Research found that the good interactions you pointed at are already generic board code. What keeps other widgets from having them is 39 separate type lists scattered over 15 files (`CARD_TYPES`, `CONNECTABLE`, `KIND`, `DOCKABLE`, `canDock`, `isCard` and so on). The kit replaces all of them with one registry: `defineWidget({ type, render, caps })`. A new widget declares its size limits and gets move, select, hover handles, resize, link and group, ungroup, fold, dock, tabs, drop-into and nesting from shared code. The four gold standards become the single implementation of each behavior:

| Behavior | Gold standard today | In the kit |
| :-- | :-- | :-- |
| Hover, link, group, ungroup, resize | The "3 things need you" card | Every card type |
| Docking | Links card | Every card the app lets dock (not stickies or things that carry cards), at most two columns |
| Smart drop inside the card | Kanban (preview) and Links (absorb) | One typed drop protocol, any widget can accept drops |
| Nesting with progress | Notes and subnotes | A generic parent and children model, any card can have sub-items |

The kit ships two interaction profiles: `unified` (the default: every type gets every applicable capability) and `parity` (exactly today's per-type behavior, used to prove nothing regressed).

**Fidelity.** Resting looks do not change. Tokens, radii, shadows, type sizes, motion constants and interaction thresholds are ported with their exact values (the research reports record them with line numbers). Settings, onboarding and org screens are approximated, as you allowed.

**Stack.** Same as jody-app: React 18.3.1, Vite 6.4.6, `@vitejs/plugin-react` 4.7.0, Tailwind 3.4.19, PostCSS 8.5.33, lucide-react 0.460.0, Node 22 or newer. jody-app has **no router and no chart library** (navigation is small stores, charts are hand-drawn SVG), so the kit has neither. Navigation components take links and callbacks from the app. Data always arrives through props.

**Proof, not assumption.** Unit tests, Storybook stories with interaction tests and accessibility checks, Playwright end-to-end and visual tests on desktop, tablet and phone, scenario pages that recreate jody-app's real screens with seeded synthetic data, and a consumer test that packs the module and installs it into a sample app with jody-app's exact stack. A second check reads jody-app's alvo-kit imports (read-only) and verifies every one resolves in jody-kit with compatible props.

**Browsing it.** `npm run dev` opens Storybook on port **6206**. `npm run play` opens the playground on port **6210**: one large board with every widget and item loaded, a scenarios gallery, device frames, and switches for theme, profile and capabilities. Neither port clashes with jody-app (5390, 5391), alvo-kit (6106, 6107, 6118, 6119) or the other local projects.

## What I need from you

Historical: written before the build. The build has run since; open items and the one pending approval (reference screenshots, JK-20) are in [10-status.md](10-status.md).

1. Read [08-decisions.md](08-decisions.md) section 1 (seven decisions, each with my recommendation).
2. Say OK, or tell me what to change.

After your OK I build the kit phase by phase as laid out in [07-build-plan.md](07-build-plan.md). The first usable milestone (alvo-kit replaceable) comes at the end of phase 2.
