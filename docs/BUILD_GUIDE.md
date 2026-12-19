# Build guide for contributors and agents

Rules every unit of work in jody-kit follows. Read this first, then the plan doc and research report named in your task.

## Where things are

- Kit (you write here): `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-kit`
- jody-app (READ-ONLY, never write, never run npm in it): `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-app`, UI source in `extension/src`
- alvo-kit (READ-ONLY): `/Users/arthcmr/AIWorkspace/Coding/Jody/alvo-kit`
- Plan: `jody-kit/docs/*.md`. Research with exact classes, values and line numbers: `jody-kit/docs/research/*.md`

## Ownership

- Touch only the files and folders your task lists. Never edit `package.json`, lockfiles, root configs, `tailwind-preset.cjs`, or another module's files. If you need a dependency or a change in a shared file, say so in your final report and work around it.
- Do not start servers on 6206, 6207, 6210 or 6211. A shared Storybook dev server may already be running on 6206 and a playground on 6210; use them.
- Use Opus and Sonnet subagents wherever possible to save tokens. Delegate read-only work (diffing the app, file mapping, inventory, dependency checks) and high-volume pattern work (stories, tests, fixtures, docs) to the faster, cheaper subagents, and keep the strongest model for architecture decisions, changes to shared primitives and the board layer, and the final review.
- Do not run `git commit`.

## Stack (pinned)

React 18.3.1, Vite 6.4.6, @vitejs/plugin-react 4.7.0, Tailwind 3.4.19, lucide-react 0.460.0, TypeScript 5.9 strict, Vitest 5, Storybook 10. ESM only. Automatic JSX runtime. Zero runtime dependencies: import only `react`, `react-dom`, `lucide-react` (per-icon named imports) and kit modules.

## Hard rules for `src/`

1. No `fetch`, `XMLHttpRequest`, `WebSocket`, `chrome.*`, `indexedDB`, `BroadcastChannel`, router packages, `history.pushState`. Data arrives through props; lookups are callback props that take an `AbortSignal`.
2. No direct `localStorage` or `sessionStorage`. Use an optional `storage` adapter prop (`{ get, set, remove }`), default in-memory (`src/internal/storage.ts`).
3. No `dangerouslySetInnerHTML`, `eval`, `new Function`, `innerHTML =` with non-literal input.
4. No module-level mutable singletons for app state and no top-level side effects. Engines expose `enable()` / `dispose()`.
5. No hex or rgb color literals outside `src/tokens` and `src/styles`. Use CSS variables and Tailwind token classes. If jody-app hard-codes a color, add it to `src/tokens/palette.ts` (or ask the lead in your report) and reference it.
6. Never import from `stories/`, `playground/`, `fixtures/` or `src/devtools` inside `src/` (devtools may import anything). Respect the layering in `docs/03-architecture.md` section 4.
7. Never write the string `alvo-kit` in `src/`.
8. Everything works with no provider mounted.

## Component conventions

- TypeScript, named exports, one component per file, `forwardRef` when it renders one interactive or positioned element. Public types use `ReactNode` / `ReactElement` imported from `react`, never the global `JSX` namespace.
- Props: controlled (`value` + `onChange`), native attributes pass through, `className` merged last with `cx()` from `src/internal/cx.ts`. Variants as string unions (`variant`, `size`, `tone`).
- Root element carries `data-jk="kebab-name"`; named parts carry `data-jk-part`.
- Data components implement `loading`, `empty`, `error`, `ready` states.
- Accessibility: correct roles, a required `label` prop where there is no visible text, full keyboard support, `focus-ring` class on interactive elements, 44 px targets on coarse pointers.
- Motion honors `prefers-reduced-motion` (CSS and JS; helper `src/internal/motion.ts`).
- Every visible string is a prop or comes from a `labels` prop with English defaults. Copy: sentence case, short, no exclamation marks, no long dashes.
- TSDoc one-liner on every exported prop.

## Fidelity

Resting looks must match jody-app. Open the source file in jody-app named in the inventory (`docs/01-inventory.md`) and the matching research section, and reproduce the exact Tailwind classes, sizes, radii, colors (as tokens) and timing constants. Tailwind arbitrary values (`text-[13.5px]`) are fine. Where the plan says APPROX, approximate with kit primitives.

## Tests and stories (part of done)

- Unit test next to the source: `Foo.test.tsx` / `foo.test.ts` (Vitest, `@testing-library/react`, `@testing-library/user-event`, jest-dom matchers are set up). Port any existing `node --test` suite from jody-app for code you port.
- Story: `stories/<module>/Foo.stories.tsx`, title `"<Module>/Foo"`, one story per variant, size and state, and a `play` interaction test where the component has behavior (`import { expect, userEvent, within } from 'storybook/test'`).
- Synthetic data only: invented names, `example.com` emails, `example.org` links. Use `fixtures/` generators (seeded) where they exist. Never real names from jody-app's mocks.

## Verify before you report

```
npx tsc --noEmit -p tsconfig.json          # ignore errors in files you do not own, but list them
npx vitest run --project unit <your paths>
node scripts/shot.mjs <story-id> [--theme dark] [--out file.png]   # screenshot a story from the shared Storybook, then Read the PNG
```

## Final report format

1. Files created or changed. 2. Public exports added. 3. Commands run and their results (real output, failures included). 4. Deviations from the source look or behavior, with reasons. 5. Anything unverified. 6. Requests for the lead (shared files, deps, contracts). Keep it under 400 words.
