# 04b - Widgets, task cards, connector cards, brief card: detail pass

Read-only research. Supersedes the thin parts of `04-inventory-widgets-cards.md`. Everything below was read in full from source.

Path shorthands (all under `/Users/arthcmr/AIWorkspace/Coding/Jody/jody-app/`):
- `W/` = `extension/src/newtab/widgets/`
- `T/` = `extension/src/newtab/tasks/`
- `TC` = `extension/src/newtab/cursors/TestCard.jsx`
- `CSS` = `extension/src/newtab/styles.css`
- `SH/` = `shared/`

Conventions: `file:line` citations; **(unverified)** = not confirmed by reading code. The two TestCard screenshots mentioned in the brief were not visible to me (the attachment directory only held unrelated images), so the width behaviour in section 6 is derived from CSS only.

## 0. Token and global-CSS dependencies (needed by every snippet below)

The widgets use CSS variables and global classes that are NOT in the scoped files.

| Token / class | Value (light) | Source |
|---|---|---|
| `--panel` | `#ffffff` (dark `#2c2c2c`) | CSS:27, 55 |
| `--panel2` | `#f7f7f7` (dark `#252525`; warm canvas `#f8f7f3`) | CSS:28, 56, 93 |
| `--pline` | `#e3e3e3` (dark `#3d3d3d`; warm `#e1dfd8`) | CSS:29, 57, 94 |
| `--mute` | `#5c5c5c` (dark `#ababab`) | CSS:31, 59 |
| `--acc` | `#0b99ff` (orange accent mode `#ff7e29`) | CSS:32, 77 (orange) |
| `--acc-ink` / `--acc-soft` | `#0068bd` / `#e6f4ff` (dark `#6ec2ff` / `#0e2a40`) | CSS:33-34, 61-62 |
| `--ok` / `--ok-soft` | `#1f7a45` / `#e3f3e8` (dark `#62c98f` / `#1c3324`) | CSS:35-36 (dark 64-65, approx) |
| `--sh` | `0 1px 2px rgba(0,0,0,.05), 0 8px 24px rgba(0,0,0,.07)` | CSS:41 |
| `--inkp` | `#141413` (dark `#eeede8`) | CSS:42 |
| `--viz-1` | `#257de0` (dark `#338ced`) | CSS:38 |
| `--jody` (rgb triplet) | `11 153 255`; also `--jody-soft`, `--jody-ink` | CSS:19-21 |
| Tailwind `ink`, `ink-2/3/4`, `paper`, `paper-2/3`, `line`, `loss`, `gain` | from `alvo-kit` preset (`rgb(var(--ink)) ...`): ink `10 10 10`, ink-2 `64 64 64`, ink-3 `115 115 115`, ink-4 `163 163 163`, line `231 231 229`, paper `255 255 255`, paper-2 `250 250 249`, paper-3 `245 245 244`, gain `21 128 61`, loss `185 28 28` | `node_modules/alvo-kit/dist/tokens.css:64-75`, `tailwind-preset.cjs:191-206` |
| Tailwind `jody`, `jody-ink`, `jody-soft` | `rgb(var(--jody) / alpha)` | `extension/tailwind.config.js` |
| `shadow-card` / `shadow-pop` | app overrides at CSS:43-44 (`--shadow-card`, `--shadow-pop`) | CSS |
| Font | Libre Franklin (`font-sans`) | CSS:17 |
| `.jd-btn` | `inline-flex; center; gap 6px; min-height 38px; padding 0 16px; radius 10px; border 1px var(--pline); bg var(--panel); weight 600; 14px; nowrap; color ink` ; hover border `color-mix(in srgb, ink 35%, pline)` | CSS:292-293 |
| `.jd-btn.pri` | bg/border `var(--inkp)`, color `var(--panel)` | CSS:294 |
| `.jd-btn.jody` | bg `var(--acc)`, white, no border, `inset 0 -2px 6px rgba(0,72,140,.35)`; hover brightness 1.04; orange mode uses gradient `#ff7e29 -> #ff8d29`, color `#141413` | CSS:295-297 |
| `.jd-btn:disabled`, `.jd-mini:disabled` | opacity .4, not-allowed | CSS:298 |
| `.jd-mini` | `inline-flex; gap 5px; min-height 30px; padding 0 10px; radius 8px; border 1px pline; bg panel; 13px/500; nowrap` | CSS:299 |
| `.jd-chip` | `inline-flex; gap 6px; min-height 34px; padding 0 12px; radius 999px; border 1px pline; bg panel; 13.5px/500`; `small` = mute 12px; `.on` = bg/border `--inkp`, text `--panel` | CSS:300-303 |
| `.jd-panel` | `bg panel; border 1px pline; box-shadow var(--sh)` | CSS:304 |
| `.skeleton` | linear-gradient 90deg ink@.05 -> .10 -> .05, size 600px, `shimmer 1.2s linear infinite` | CSS:236-240 |
| `.anim-pop` | `pop-in 420ms cubic-bezier(.2,.9,.25,1.2) both` | CSS:207 |
| `.anim-fade-down` | `fade-down 320ms cubic-bezier(.2,.8,.2,1) both` | CSS:210 |
| `.gsi-btn` | Google Sign-in pill, 40px high, radius 20, white, `inset 0 0 0 1px #747775`, Google Sans 14/20 500 | CSS:374-380 |
| global squircle | `*{corner-shape:squircle}`; `.rounded-full,.jd-chip,...{corner-shape:round}` | CSS:384-385 |
| `html[data-cards='lab']` | "Lab card look" overrides (radius `--rad-card:28px`, padding `--card-pad:20px`, `data-pad` attributes) that restyle every card incl. widgets; this is a large coupling the kit must decide to carry or drop | CSS:386-455 |

`data-nodrag`, `data-scroll`, `data-pad`, `data-tabdrop`, `data-docked` are DOM markers read by board/cursor engines, not styling (except `data-pad` under lab look, CSS:453-455).

---

## 1. The widget system

### 1.1 Data flow and contracts

- A widget is a record in `useBoard().widgets[id]` (`WidgetView.jsx:14-25`). Fields touched in scope: `id`, `renderer`, `recipe {key,name,renderer,empty{disconnected,empty},refresh{on_open_after_min},...}`, `settings.title`, `x,y,w,h`, `collapsed`, `pdock {side,col,row}`, `dockH`, `born`, `tabs[]`, `tab`, `inTab`, `side`, `view` (files), `added[]`, `hidden[]` (files), `page`, `shy`, `dying`, `deleted` (`addCards.js:136`).
- Per-widget runtime data: `useBoard().widgetData[id] = { status, data, data_at, error }`, with `status in ok | empty | disconnected | error | stale` (`WidgetFrame.jsx:118-124`, `shared/tools/widgets.js` header comment line 4) and `data = { view, ai, sources_at, warnings }` or on disconnect `{ view:null, missing, reason? }` (`widgets.js:90,99`; `WidgetFrame.jsx:131,147`).
- Renderer contract (comment `W/registry.js:1-3`): `Renderer({ widget, data, status, error, actions })`, where `actions = { refresh, open, ask, approve, settings, connect }` (`actions.js:114-129`). Renderers read `data.view` (deterministic) and `data.ai` (model output); model text only goes through `SafeText` (`index.jsx:1-2`).
- Registry (`registry.js`): module-level `Map`; `registerRenderer(name, C)` (:10), `hasRenderer` (:19), `rendererNames` (:20), `subscribeRenderers`/`rendererVersion` for `useSyncExternalStore` (:21-22), `getRenderer(name)` falls back to `UnknownRenderer` (:34-36).
- `UnknownRenderer` (:25-32): `div.flex.h-full.flex-col.items-center.justify-center.gap-1.px-4.text-center[data-unknown-renderer]`; title `text-[13px] font-medium text-ink-2` "Update Jody to see this widget"; sub `text-[12px] text-ink-3` "This one needs a newer version of the extension."
- Recipe schema (`SH/schema/recipe.schema.json`): required `key` (`^[a-z0-9_]{1,40}$`), `name` (<=60), `renderer` (enum of the 12 below, :11), `sources[]` (<=6 of `{tool, args}`, :12), `refresh {on_open_after_min>=1, cron, on_events[]}` (:13), `empty {disconnected, empty}` (:15), `default_size {w,h}` (:16); optional `description` (<=240), `ai {tier: planner|workhorse|classifier|judge, instructions<=2000, contract_key}` (:14), `needs[] in gdrive|gcal|gmail|page` (:17). `additionalProperties:false`.
- `SH/tools/widgets.js` (pure, injected tools/tokens/AI): `IMPLICIT_SOURCES` (:8-12: `getting_started -> onboarding.state`, `doc_in_focus -> page.last`, `priorities -> tasks.list {status:'open'}`); `shapeView(recipe, results, now)` (:23-69) builds `view` per renderer; `isEmptyView` (:71-78); `refreshWidget` (:84-111) returns `{status, data, error?}` where `status` = `disconnected` (missing token, :90, or tool error code `not_connected`/`auth`, :99), `error` (:89, :103), `empty` (:110), else `ok`.
- **Important finding:** `shapeView` only produces `view` for `timeline, meetings, inbox, files, checklist, list, brief, note`. For `kpi, progress, links, table` it returns `{ results }` (:65-67), and `isEmptyView` of that returns false (:77), so these four renderers only show content when `data.ai` supplies `kpi / rows / links / table`; `view.kpi / rows / links / table` are read by the renderers (`index.jsx:146,152,164,182`) but never produced by `shapeView` in this repo (**unverified** whether a baked recipe or worker path writes them elsewhere; `src/harness/baked.json` was out of scope).

### 1.2 The 12 renderers (`W/renderers/index.jsx`)

Registration: `ALL = {timeline, meetings, inbox, files, brief, checklist, list, note, links, kpi, progress, table}` and `registerRenderer` loop at :194-196. Local helpers: `v = data => data?.view || {}` (:7), `ai = data => data?.ai || null` (:8).
Shared text sizes: rows use CSS-var colors (`--mute`, `--pline`) and tailwind `text-ink*`. `Empty`, `Row`, `SafeText`, `KindIcon`, `fmtTime`, `fmtRel`, `domainOf` are from `parts.jsx` (section 3).

Body wrapper: the frame's body is `div[data-scroll][data-pad=rows].min-h-0.flex-1.overflow-auto` (`WidgetFrame.jsx:301`), so every renderer scrolls inside that.

#### timeline (`index.jsx:10-33`)
- Data: `view.events[] = {id, title, start(ms), end(ms), kind, label}` (`widgets.js:30`).
- Empty (no events): `<Empty text="Clear day." />` (:17).
- Logic: window starts at the hour before now (`start = floor((now-1h)/1h)*1h`), span 8h (:12-14); `pct(t)` clamps 0-100 (:15); only events overlapping the window are drawn (:16).
- Anatomy: outer `div.relative.mx-4.mb-3.mt-1.h-[calc(100%-16px)].min-h-[120px]` (:19). Hour gridlines at 0,2,4,6,8h: `div.absolute.left-0.right-0.border-t.border-line/70.text-[10px].text-ink-4` with `style.top = h/8*100%`, containing `span.-mt-2.inline-block.bg-paper.pr-1` = `fmtTime(...)` (:20-24). Event blocks: `div.absolute.left-12.right-1.overflow-hidden.rounded-md.border.border-jody/20.bg-jody/10.px-2.py-0.5.text-[12px].text-ink` with `top = pct(start)%`, `height = max(4, pct(end)-pct(start))%`, `title={e.title}`; inside `span.font-medium` title + `span.text-ink-3` start time (:25-29). Now line: `div.absolute.left-10.right-0.border-t-2.border-loss` at `pct(now)%`, `aria-label="Now"` (:30).
- Interactions: none (no click). Time is read from `Date.now()` once per render (no ticking).

#### meetings (`:35-62`)
- Data: `view.events[] = {id,title,start,end,label,kind,join(url|null),attendees[<=4 names],docs[]}` (`widgets.js:32`, limit from `sources[0].args.limit || 4`, only events ending after now); optional `ai.sections` map keyed by event id or title giving prep text (:37).
- Empty: "No more meetings today." (:38).
- Row: `li.grid.grid-cols-[auto_1fr_auto].items-center.gap-3.border-t.border-[color:var(--pline)].px-4.py-2.5.first:border-t-0` (:45).
  - Time cell `span.border-l-[3px].pl-2.5.text-[20px].font-semibold.leading-none`, border color `--acc` when `soon` (start within 1h) else `--pline` (:46); start time then `small.mt-1.block.text-[12px].font-normal.text-[color:var(--mute)]` "to {end}" (:47-48).
  - Middle `span.min-w-0`: `b.block.truncate.text-[14px]` title; `span.block.truncate.text-[12.5px].text-[color:var(--mute)]` = `preps[id] || preps[title] || first two attendees joined ", " || ''` (:50-53).
  - Join button only on the first row when `e.join`: `button[data-nodrag].jd-btn.jody.!min-h-[32px].!px-3.!text-[13px]` "Join", `onClick = actions.open(e.join)` (:54-56).

#### inbox (`:64-89`)
- Data: `view.threads[] = {id, subject, from, snippet, at(ms), unread, url}` (`widgets.js:34`, first 6); `ai.sections[threadId]` = short tag that replaces snippet (:67).
- Empty: "Inbox zero on what matters." (:68).
- Row: `li.grid.grid-cols-[36px_1fr_auto].items-start.gap-2.5.border-t.border-[color:var(--pline)].px-4.py-2.5.first:border-t-0` (:74).
  - Avatar: `span.grid.h-9.w-9.place-items-center.rounded-full.bg-[color:var(--acc-soft)].text-[13px].font-semibold.text-[color:var(--acc-ink)]` with `initials(t.from)` = first letters of first two words after stripping `<...>`, uppercased (:64, :75).
  - Body button `button[data-nodrag].min-w-0.text-left` -> `actions.open(t.url)`: `b.block.truncate.text-[14px]` (+ `font-semibold` only when NOT unread: the class is `t.unread ? '' : 'font-semibold'`, meaning read mail is bolder than unread, likely a bug; `<b>` is bold by default anyway so both render bold) with `from`; `span.line-clamp-2.block.text-[13px].text-[color:var(--mute)]` = `subject` + ` - ` + (`tags[id] || snippet`) (note the actual char is an em dash) (:76-79).
  - Time `time.whitespace-nowrap.text-[12px].text-[color:var(--mute)]` = `fmtRel(t.at)` (:80).
  - Action row `div.col-start-2.col-end-4.flex.flex-wrap.gap-1.5` with two `button[data-nodrag].jd-mini`: "Put on board" -> dynamic import `focus/planOps.js` `addToPlan("Reply to {fromName}: {subject}".slice(0,120), 'Gmail')`; "Reply with Jody" -> dynamic import `tasks/addCards.js` `replyWithJody(t)` (:69-70, :81-84). Both are app-side behaviour the kit must receive as callbacks.

#### files (`renderers/Files.jsx`, registered :194) - see section 1.3.

#### brief (`:91-116`)
- Data: `ai.headline | view.headline`, `ai.bullets[] | view.bullets[]` (max 5 rendered), `ai.ask | view.ask`, `ai.body`, `view.link` (`:92-96`). From `shapeView`: `{headline, bullets<=3, ask:null}` or, for the `page.last` source, `{headline:title, bullets:[excerpt<=200], link:url}` (`widgets.js:48-60`).
- Empty (no headline, no bullets, no `ai.body`): "Your brief shows up here." (:97).
- Card constant (:99): `rounded-[14px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-3.5 py-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)]`.
- Container: `div.space-y-2.5.px-4.pb-4.pt-3.text-[13.5px].leading-relaxed.text-ink` (:101).
  - Headline: `p.m-0.pb-0.5.text-[15px].font-semibold.leading-snug` with `SafeText` (:102).
  - Bullets: `ul.m-0.list-none.space-y-2.p-0.text-ink-2`, each `li` = card (:103-105).
  - If no bullets and `ai.body`: one card with `SafeText block` (:106).
  - Link: `button[data-nodrag].text-[12px].text-jody.hover:underline` showing `domainOf(view.link)` -> `actions.open(link)` (:107).
  - Ask: card + `flex items-center justify-between gap-3`; text `SafeText`; button `button[data-nodrag].shrink-0.rounded-[9px].bg-jody.px-3.py-1.text-[13px].font-medium.text-white` "Yes" -> `actions.ask(ask)` (:108-113).

#### checklist (`:118-131`)
- Data: `view.items[] = {id, label, done}` (`widgets.js:41-42`; onboarding items keyed by `key`).
- Empty: "Drag stickies into Now, or tell me what matters this week." (:120) (hard-coded, not from recipe).
- `ul.space-y-1.5.px-4.pb-3.pt-1.text-[13px]`; `li.flex.items-center.gap-2` + (`text-ink-4 line-through` when done else `text-ink`); box `span.grid.h-4.w-4.place-items-center.rounded.border` + done: `border-jody bg-jody text-white` with literal "✓", else `border-line-2`; label `span.truncate` (:122-128). **Read-only**: no click handler (not interactive).

#### list (`:133-137`)
- Data: `view.items[] = {id, title, meta, url}` (`widgets.js:45`, "waiting on" = sent threads, `url` to Gmail `#sent/<id>`); fallback `ai.bullets` mapped to `{id:i, title:b}`.
- Empty: "Nothing here right now." (:135).
- `ul.divide-y.divide-[color:var(--pline)]` of shared `Row` (title, meta, onClick -> `actions.open(url)` when `url`).

#### note (`:139-143`)
- Text = `ai.body || view.text`; Empty: "Tell me your focus for the week and I'll keep it here." (:141).
- `div.px-4.pb-4.pt-1.text-[13px].leading-relaxed.text-ink` containing `SafeText block` (:142).

#### links (`:145-149`)
- Data: `view.links[] | ai.links[]` = `{title?, url}` (:146). Empty: "No links yet." (:147).
- `ul.divide-y.divide-[color:var(--pline)]`, `Row title = title || domainOf(url)`, `meta = domainOf(url)`, click -> `actions.open(l.url)`. (This is NOT the board "Links section" (`linkset`); see 04 inventory.)

#### kpi (`:151-161`)
- Data: `ai.kpi | view.kpi = {value, label?, delta?}` (:152). Empty when `value === undefined`: "No number to show yet." (:153).
- `div.px-4.pb-4.pt-2`: `div.text-[32px].font-semibold.tabular-nums.text-ink` value; label `div.text-[12px].text-ink-3`; delta `div.mt-1.text-[12px]` colored `text-loss` if `String(delta).startsWith('-')` else `text-gain` (:155-158).

#### progress (`:163-179`)
- Data: `ai.rows | view.rows = [{label, pct? | value,target?}]`; `pct = clamp(0..100, Number(r.pct ?? value/(target||1)*100) || 0)` (:169). Empty: "No goals tracked yet." (:165).
- `ul.space-y-3.px-4.pb-4.pt-1`; `li.text-[12.5px]`; top line `div.flex.justify-between.text-ink` = `span.truncate` label + `span.tabular-nums.text-ink-3` `{round(pct)}%`; track `div.mt-1.h-1.5.rounded-full.bg-paper-3` with fill `div.h-full.rounded-full.bg-jody` width `pct%` (:171-175). No animation.

#### table (`:181-192`)
- Data: `ai.table | view.table = {columns?: [], rows: [][] | [{...}]}`. Empty: "No rows yet." (:183).
- `div.overflow-auto.px-3.pb-3` > `table.w-full.text-left.text-[12px]`; `thead tr th.py-1.pr-2.font-medium.text-ink-3`; `tbody` first 12 rows: `tr.border-t.border-line/60`, `td.py-1.pr-2.text-ink`; cells `String(c)`; object rows use `Object.values` (:185-190).

### 1.3 Files widget (`renderers/Files.jsx`, `files.js`)

- Widget fields: `widget.view` (`summary` default | `gallery` | `compact`) (:107), `widget.added[]` (user entries), `widget.hidden[]` (Drive file ids taken out).
- `entriesOf(w, data)` (`files.js:14-18`): user `added` first, then Drive `data.view.files` not hidden, mapped to `{id, src:'drive', title:name, kind, url, meeting, modified_at}`. Entry kinds: `src: 'drive' | 'link' | 'media'`. Link entry `{id, src:'link', url, title, kind (docKind), og, at}` (`files.js:40`); media entry `{id, src:'media', title, kind, media{fileId,size,thumb,...}, at}` (:44).
- `docKind(url)`: sheet/slides/doc/pdf/link by regex (`files.js:28`).
- Kind icons (lucide): `ICON` doc FileText, sheet Sheet, deck/slides Presentation, folder Folder, image Image, video Film, audio Music, model Box, link Link2, pdf FileText, default File (`Files.jsx:13`). Tints `TINT`: doc `#2F6FED`, sheet `#1E8E3E`, deck/slides `#E8A100`, pdf `#D93025`, image `#7C5CFF`, video `#D6336C`, audio `#0CA678`, model `#555`, link `var(--acc)`, default `var(--mute)` (:14-17).
- Meta line (`metaOf`, :19-30): drive: `"For a meeting today · "` (if `meeting`) + `edited {fmtRel}`; media: `Your file · {KB} KB`; link: hostname without `www.` or "Link".
- Preview image: `media.thumb || og.image` (:31).
- Root: `div[data-fileswidget=id].relative.min-h-full` + `bg-[color:var(--acc-soft)]` when `lit` (store `filesHover === widget.id` or native drag-over) (:113-115). Drag-over only reacts to OS `Files` (:116-122); drop -> `addBlobs(widget.id, files)` (:124-131). When lit, overlay `div.pointer-events-none.absolute.inset-1.5.rounded-[16px].border-2.border-dashed.border-[color:var(--acc)]` (:144).
- Toolbar `div[data-nodrag].flex.items-center.gap-2.px-4.pb-1.5.pt-2.5` : `ViewSwitch size="sm"` (from `links/LinkViews.jsx:34-54`: `div[role=radiogroup].flex.items-center.gap-0.5.rounded-[10px].bg-[color:var(--panel2)].p-0.5`, buttons `rounded-[8px]` 28x24, active `bg-[color:var(--panel)] text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]`, icons 15px) + counter `span.ml-auto.truncate.text-[12px].text-[color:var(--mute)]`: `Drop to add it` when lit else `{n} file(s)` (:133-136). `onChange` -> `updateItem(widget.id, {view})`.
- Empty: "Open or edit a doc and it shows up here. Or drop files and links on it." (:138).
- Lists: gallery -> `ul.m-0.grid.list-none.grid-cols-[repeat(auto-fill,minmax(150px,1fr))].gap-2.5.p-3.pt-1.5`; summary -> `ul.m-0.list-none.p-0.divide-y.divide-[color:var(--pline)]`; compact -> `ul.m-0.list-none.p-0` (no divider) (:139-143).
- Entry variants (`Entry`, :69-104), all `li[data-nodrag]` with `onPointerDown`:
  - compact: `flex h-10 cursor-pointer items-center gap-2.5 px-4 hover:bg-[color:var(--panel2)]`; Kind icon 16 + `span.min-w-0.flex-1.truncate.text-[13.5px].font-medium.text-ink`.
  - gallery: `cursor-pointer overflow-hidden rounded-[14px] border border-[color:var(--pline)] bg-[color:var(--panel)] hover:shadow-[var(--sh)]`; thumb box `grid aspect-[1.6/1] place-items-center overflow-hidden border-b border-[color:var(--pline)] bg-[color:var(--panel2)]` with `img.h-full.w-full.object-cover` (draggable false, `referrerPolicy=no-referrer`) or Kind icon 30; text block `px-3 pb-2.5 pt-2`: title `line-clamp-2 block h-[38px] text-[13.5px] font-semibold leading-[19px] text-ink`, meta `mt-0.5 block truncate text-[12px] text-[color:var(--mute)]`.
  - summary: `flex cursor-pointer items-start gap-2.5 px-4 py-2.5 hover:bg-[color:var(--panel2)]`; icon `mt-0.5`; title `block truncate text-[14px] font-semibold text-ink`; meta `block truncate text-[12.5px] text-[color:var(--mute)]`.
  - tooltip on all: `"{title}. Drag it onto the board (Option keeps it here)"`.
- Interaction (`entryDown`, :34-67): pointerdown (button 0) preventDefault+stopPropagation; moving >=5px creates a floating ghost `div.jd-panel.pointer-events-none.fixed.z-[95].max-w-[260px].truncate.rounded-[12px].px-3.py-2.text-[13px].font-semibold` (opacity .85 while Alt held) and adds `body.dragging`; on pointerup with no ghost -> `openEntry(e, ev)` (click opens; cmd/ctrl opens split view); with ghost: ignore if released over the same widget, or not over `.board-root`, or over `.jd-panel,[data-docked]`; else `takeOut(wid, e, toWorld(pt), altKey)`.
- `files.js` ops (all board-store coupled; app logic): `filesHover` store (:11), `addCards(wid, ids)` (:31, moves `link`/`media` board items into the list, `logEvent`), `addBlobs` (:56, IndexedDB `media/media.js storeFiles`), `takeOut` (:67, creates a `link` card 300x330 or the media item, hides the drive entry or removes the added one), `openEntry` (:84: media -> `fileUrl(fileId)` + `window.open`; url -> `web/split.js openLink(url, ev)`).
- Kit view: Files presentational part = list/gallery/compact entries + ViewSwitch + drop-zone styling. Drag-out, drop-in, storage, open are callbacks (`onOpen(entry, ev)`, `onDropFiles(files)`, `onTakeOut(entry, pt, keep)`, `onViewChange`).

### 1.4 Actions (`W/host/actions.js`)

All renderer-facing actions come from `makeActions(widget)` (:114-130):

| Action | Signature / payload | Behaviour | Line |
|---|---|---|---|
| `refresh` | `() => refreshWidget(widget)` | `bus.request('widget.refresh', {id: widget.id, force: true})`; guards with `refreshing` store (Set of ids); error toasts: `no_handler`/`disconnected` -> {title:"Jody is still starting", body:"Try refreshing again in a moment."}, else {title:`Couldn't refresh ${name}`, body:"Try again in a bit."}; `silent` skips toast | 19-33, 116 |
| `open` | `(url) => openUrl(url)` | `safeUrl` allows only `https:`, `http:`, `mailto:`; cmd/ctrl held -> `import('../../web/split.js').openSplit(u)`; else `window.open(u,'_blank','noopener,noreferrer')` | 96-112, 117 |
| `ask` | `(text) => ask(text, {source:'item', context:{widgetId, widget:name}})` from `newtab/jody/ask.js` | brief "Yes" button | 118 |
| `approve` | `(actionId) => bus.request('tool.approve', {actionId})` | error toast "That did not go through / Try again in a moment." (or "Jody is still starting"); **no renderer in scope calls it** | 119-126 |
| `settings` | `() => openSettings('widgets', {widgetId})` | opens Settings panel | 127 |
| `connect` | `(missing) => connectGoogle(widget, missing)` | Google sign-in flow: `bus.request('auth.status')`; if not signed in `auth.signIn {scopes:[scope]}` else `auth.grant {scopes:[scope]}` -> `{granted, error}`; then `refreshWidget` and `refreshDisconnected()` (refresh every non-`ok` widget); toasts on failure ("Google did not give access", "Could not sign in with Google"); `ms: 7000` | 66-93, 128 |

Other exports: `refreshing` store (:8), `isGoogle(c)` = `!!SOURCE_SCOPES[c]` (:37, from `worker/scopes.js`), `signedIn` store + `watchSignedIn()` (subscribes `bus.on('auth.changed')`, `bus.request('auth.status')`) (:39-46), `SOURCE_ASK` (:48-52: gmail "Allow Gmail access" / "Jody reads your mail to flag what matters. It never sends."; gcal "Allow Calendar access" / "Jody reads your calendar to show what is coming up."; gdrive "Allow Drive access" / "Jody finds the files that matter today, and asks before changing any."), `safeUrl`, `openUrl`, `refreshStaleOnOpen(widgets, widgetData, now)` (:133-142; for each widget with `recipe.refresh.on_open_after_min` older than that many minutes, quiet refresh, 150ms apart).

For the kit: renderers need only `{refresh, open, ask, settings, connect}` as props (`approve` unused). `safeUrl` is pure and should be kit-owned; `openUrl`'s split-view and `window.open` become `onOpenUrl`.

### 1.5 WidgetFrame (`W/WidgetFrame.jsx`)

Props (`:110`): `widget` (the shown widget), `frame` (host window; defaults to `widget`, :113), `tabs` (`[{id,title,renderer}]|null`), `flat` (sidebar section variant), `rec` (`widgetData[id]`), `actions`, `children`, `forceBody` (render children regardless of status, used when the renderer is unknown, `WidgetView.jsx:30`). Constants `MIN_W 220`, `MIN_H 140`, `OPEN_H 300` (:24-26). `widgetTitle(w) = recipe.name || settings.title || 'Widget'` (:28).

Flags/stores: `useFlag('cursors.jody')` (:111) -> `boardHandles = jodyHandles && !flat && !frame.pdock` (:114): when true, the in-card resize handles are NOT rendered (the cursor engine draws edge handles).

Header `<header>` (:226-231): `data-tabdrop={frame.id} data-pad="x"`, classes `flex shrink-0 items-center gap-2 pl-4 pr-2` + height `h-[48px]` (flat) / `h-[56px]` (floating) + bottom border `border-b border-[color:var(--pline)]` unless (collapsed and not flat). `title` = `meta` text.
- Left, single widget (:254-255): logo `span.grid.h-[26px].w-[26px].flex-none.place-items-center` containing source logo (size 22, or 20 flat); title `h3.min-w-0.flex-1.truncate.font-sans.font-bold.leading-tight.tracking-[-0.01em].text-ink` + `text-[14px]` (flat) / `text-[15px]`.
- Left, tabs (:232-251): `div[role=tablist][aria-label=Tabs].-ml-2.flex.min-w-0.flex-1.items-center.gap-0.5.overflow-hidden`; each tab `button[role=tab][data-tab=id][aria-selected]` `flex h-[34px] min-w-[44px] max-w-[190px] flex-1 basis-0 items-center gap-1.5 rounded-[10px] px-2 text-[13.5px] font-semibold tracking-[-0.01em]` + active `bg-[color:var(--panel2)] text-ink` / inactive `text-[color:var(--mute)] hover:text-ink`; icon cell `span.grid.h-[18px].w-[18px]` with source logo(16); label `span.truncate`. `onPointerDown = tabDown(e, frame.id, t.id)` (click opens via `updateItem(host,{tab:id},{touch:false})`; drag >5px loads `tabOps.js` `startTabDrag`).
- Busy spinner (:258): `RefreshCw size 13 animate-spin text-ink-4 aria-label="Refreshing"` when `refreshing` store contains `widget.id`.
- Source chip (:259-262): `small.flex.flex-none.items-center.gap-1.5.text-[12px].font-medium.text-[color:var(--mute)]` with dot `i.block.h-[7px].w-[7px].rounded-full` background `#3BAA5C` (connected) / `#B4B0A8` (status `disconnected`), then source name (`Gmail|Calendar|Drive|Jody`) or "Not connected"; text omitted when tabs shown.
- Menu button (:263-272): `button[data-nodrag]` `grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] text-[color:var(--mute)] transition hover:bg-[color:var(--panel2)] hover:text-ink`, `MoreHorizontal 17`, `aria-label="{title} menu"`, `aria-haspopup=menu`, `aria-expanded`.
- Collapse chevron (:273-281): same classes without `transition`; `ChevronUp 18` + `transition-transform duration-200` and `rotate-180` when collapsed; `aria-label` = `Open {title}` or `Collapse`; always the last item so it never moves.
- Menu portal (:282-286): `{menu && <Suspense fallback={null}><Menu widget frame actions onClose/></Suspense>}` (lazy `WidgetMenu.jsx`, :68).
- Source map `SOURCE` (:31-36): `inbox: Gmail (GmailLogo)`, `timeline`/`meetings`: `Calendar` (`CalendarDays` lucide, `text-[#2F6FED]`, size `s-2`), `files`: `Drive` (`FileText`, `text-[#1E8E3E]`); default `['Jody', JodyIcon]`. `widgetSource(w)` exported.
- `meta` string (:123-124): `updated {fmtUpdated}`; on `error` with old data `couldn't refresh, updated ...` (curly apostrophe) or `couldn't refresh, showing older data`; on `stale` `updated ..., refreshing`. Shown only as header `title` tooltip (not visible text). `fmtUpdated`: `just now`, `{m}m ago`, `{h}h ago`, else `Mon D` (`lib/time.js:5-12`). A shared clock re-renders every 30 s (`useNow`, :13-22).
- Shell (:289-291): flat: `relative flex w-full flex-col border-b border-[color:var(--pline)] bg-[color:var(--panel)]`; floating: `relative flex w-full flex-col rounded-[24px] border border-[color:var(--pline)] bg-[color:var(--panel)] shadow-[var(--sh)]` + `anim-pop` when `widget.born` within 1500 ms. `<section aria-label={title}>`.
- Collapsed (:292-297): shell only (no `h-full`) containing the header; no body, no handles.
- Open (:298-325): `section` `${shell} h-full`; body `div[data-scroll][data-pad=rows].min-h-0.flex-1.overflow-auto` + `rounded-b-[23px]` (non-flat) (:301).
- Body states (:126-164): `forceBody` -> children; `!rec` -> `Skeleton` (`div.space-y-2.5.p-4[aria-hidden]` with 4 `.skeleton.h-3.5.rounded-md` bars at widths 78/92/64/84 %, :70-78); `disconnected` -> `Notice`; `empty` -> `<Notice>{recipe.empty.empty || 'Nothing here yet.'}</Notice>`; `error` with `rec.data === undefined` -> `Notice` "I couldn't refresh this one." (curly apostrophe) + `button[data-nodrag].jd-btn` "Try again" -> `actions.refresh()`; else children (including `stale`, and `error` with old data).
- `Notice` (:96-103): `div.flex.h-full.flex-col.items-center.justify-center.gap-3.px-5.py-4.text-center` > `p.max-w-[260px].text-[13px].leading-snug.text-ink-3` + action.
- Disconnected body (:129-150): `missing = rec.data.missing`; if `isGoogle(missing) && actions.connect`: `SignIn` (signed out -> `GoogleButton`; signed in -> `button[data-nodrag].jd-btn.jody` label `SOURCE_ASK[missing].label || 'Allow access'`, busy text "Asking Google…"); copy = `ask.why` when signed in and `ask` known, else `recipe.empty.disconnected || 'Connect a source to see this.'`. Non-Google -> `button.jd-btn.jody` "Connect" -> `actions.settings()`. Under the copy `small.mt-1.5.block.text-[11.5px].text-ink-4` "Google said: {reason}" shown unless `reason` matches `/not granted|not have this access|sign in to jody|not signed in/i` (:81, :147).
- Resize handles:
  - Bottom edge (:304-313), when `!flat && !boardHandles`: `div[data-nodrag].absolute.-bottom-1.left-6.right-6.z-10.h-2.5.cursor-ns-resize`, pointerdown -> `onResizeDown(e, true)` (height only); double-click -> `updateItem(id,{dockH:null})` when docked; tooltips "Drag to set its height. Double-click to share the column again" (docked) / "Drag to change the height".
  - Corner (:314-324), when `!boardHandles && !(jodyHandles && frame.pdock)`: `div[data-nodrag].absolute.bottom-0.z-10.h-5.w-5` + (`pdock.side==='right'` ? `left-0 cursor-sw-resize` : `right-0 cursor-se-resize`); flat: `absolute -bottom-1 left-0 right-0 z-10 h-2 cursor-ns-resize`, `title="Resize"`; SVG `viewBox 0 0 20 20` `h-full w-full text-ink-4 opacity-50` (hidden when flat, `-scale-x-100` when right-docked), path `M16 8 L8 16 M16 12 L12 16` stroke 1.6 round.
  - `onResizeDown` (:169-215): scale by camera zoom `getCam().z` (1 for flat); first move `checkpoint()`, `body.dragging`, `makeSnapper([frame.id])` unless docked/flat; docked: `dockH = max(120, round(boxH+dy))`, width `clamp(260, 560, boxW + dir*dx)`; flat: `h = max(140, h0+dy)`; floating: `w = max(220, w0+dx/z)`, `h = max(140, h0+dy/z)`, snapper adjusts by `size()` with cmd/ctrl override; writes `updateItem(id, {w,h}, {record:false})`.
- Collapse behavior (:220-221): `toggle` -> `updateItem(frame.id, collapsed ? {collapsed:false, ...(frame.h<140?{h:300}:{})} : {collapsed:true})`. Collapsed = header-only card (header loses its bottom border). Cursor-lab "fold" for widgets maps to the same flag (`lab/LabLayers.jsx:521`).
- Docked variant: `frame.pdock` (`{side,col,row}`) changes handle behavior only inside this file; the dock chrome (column, `data-docked` wrapper) lives outside scope. `flat` is the sidebar-section style (48px header, border-bottom only, no radius/shadow, height-only handle).
- Selected/hover styles: **none in this file**. Selection ring, hover handles and shadows come from the board's Item wrapper and lab CSS (`CSS:428-435`, 512), outside scope.
- Unused imports in the file: `useRef`, `toast`, `removeItems`, `undo` (:1,5,7).

### 1.6 WidgetMenu (`W/WidgetMenu.jsx`)

- Popup: `div[role=menu][data-nodrag].anim-fade-down.absolute.right-2.top-10.z-30.w-[184px].rounded-xl.border.border-line.bg-paper.p-1.shadow-pop` (:38). Positioned against the frame `section` (relative), 40 px below its top, 8 px from the right.
- Row (:9-22): `button[role=menuitem].flex.h-8.w-full.items-center.gap-2.rounded-lg.px-2.text-left.text-[13px].transition.hover:bg-paper-3` + `text-loss` (danger) / `text-ink`; icon `size 14` + `text-ink-3` (non-danger). Click closes then runs handler.
- Items in order (:39-57):
  1. Refresh (`RefreshCw`) -> `actions.refresh`. Always.
  2. Settings (`SlidersHorizontal`) -> `actions.settings`. Always.
  3. Details (`Info`) -> `import('../focus/panels.js').openDetails(win.id)`. Always.
  4. If `flag('plan.dockWidgets')`: if `win.pdock` -> "Float on the board" (`AppWindow`) -> `focus/itemActions.js floatOut(win.id)`; else "Dock to a sidebar" (`PanelRight`) -> `dockTo(win.id, 'right')`. `win = frame || widget`.
  5. Remove (`Trash2`, danger) -> `removeItems([widget.id])` then `toast({title:`Removed ${title}`, action:{label:'Undo', onClick: undo}})`.
- Dismiss: capture-phase window `pointerdown` outside the menu, and `Escape` (stops propagation) (:27-36).
- Kit: menu is a controlled list `[ {label, icon, onSelect, danger} ]`; the five handlers are app callbacks.

### 1.7 Tabs: `lib/tabs.js`, `W/tabStore.js`, `W/tabOps.js`

Data model (`lib/tabs.js:1-4`): the first widget is the **host** and keeps place/size/dock/collapsed. Host fields `tabs: [hostId, ...ids]` (order) and `tab` (open id). Members carry `inTab: hostId` and are not drawn on their own. Pure functions returning patch maps `{id: fields}`:
- `hostOf(ws,id)` (:7), `isTabMember(w,ws)` (:10), `tabsOf(ws,host)` (:13-19; filters stale ids; `[host]` if fewer than 2), `activeTab(ws,host)` (:22-25), `mergeTabs(ws,targetId,dragId)` (:28-36; dragged group appended; `tab` = dragged id; members get `{inTab:host,tabs:null,tab:null,pdock:null}`), `splitTab(ws,id)` (:39-70; non-host leaves cleanly; if host leaves, next tab inherits `x,y,w,h,pdock,collapsed,side` and becomes host).

`tabStore.js:5`: `tabDrop = createStore(null)`; value `{host, rect:{x,y,w,h}} | null` = the title currently hovered by a dragged widget (drives a drop highlight drawn by the top bar, outside scope).

`tabOps.js` (lazy chunk; board-coupled):
- `tabTarget(pt, dragId)` (:9-21): requires `flag('widgets.tabs')`; `document.elementsFromPoint`, `closest('[data-tabdrop]')`, ignores own group.
- `trackTab(pt, dragId)` (:24-29) sets `tabDrop`; `endTab()` clears.
- `commitMerge(host, dragId, {record=true})` (:33-39) `mergeTabs` -> `checkpoint` -> `updateItems`.
- `openTab(host,id)` (:42-44) `updateItems({[host]:{tab:id}}, {record:false})`.
- `startTabDrag(e, host, id, first)` (:51-108): >=5px starts a ghost `div.jd-panel.pointer-events-none.fixed.z-[90].rounded-[12px].px-3.py-1.5.text-[13px].font-semibold` (text = recipe name / settings.title / 'Widget') and `body.dragging`; on release: no move -> `openTab`; released over own title -> reorder by x midpoints; over another window's title -> `splitTab` + `mergeTabs` into it; elsewhere -> split and float at the world point with `{x: at.x - w/2, y: at.y - 24, pdock:null, collapsed:false, side: hostSide + 0.5}`.
- Kit: tab model = pure functions (portable as-is); drag behavior = callbacks (`onTabClick`, `onTabDrag...`).

### 1.8 WidgetView (`W/host/WidgetView.jsx`)

`WidgetView({it, flat})` (:12-22): subscribes to a compact string key of the group's tabs (`id\u0001title\u0001renderer` joined by `\u0002`, plus the active id) so it only re-renders on tab changes (:14-17); `One` (:24-34) reads `widgetData[it.id]`, resolves `getRenderer(it.renderer)` (re-resolved when a renderer registers late via `useSyncExternalStore(subscribeRenderers, rendererVersion)`), memoizes `makeActions(it)` on `[it.id, it.recipe?.name]`, renders `<WidgetFrame widget frame tabs flat rec actions forceBody={!hasRenderer(...)}><Renderer widget data status error actions/></WidgetFrame>`.

---

## 2. Renderer parts (`W/renderers/parts.jsx`)

| Export | Signature | Markup / classes | Line |
|---|---|---|---|
| `domainOf(url)` | -> hostname minus `www.` or `''` | pure | 6 |
| `fmtTime(ms)` | `toLocaleTimeString([], {hour:'numeric', minute:'2-digit'})` | pure (local TZ; project rule says PT, the kit should take a formatter/timeZone prop) | 7 |
| `fmtRel(ms)` | `just now` (<1m), `{m}m ago`, `{h}h ago`, else `Mon D` | pure | 8-14 |
| `SafeText({text, block=false})` | inline: parses `**bold**`, `*italic*`, `[label](url)` into React nodes. Block: splits on newlines; lines starting `- ` or `* ` become `div.pl-3.before:-ml-3.before:mr-1.5.before:content-['•']`, others `p`; wrapper `div.space-y-1.5` | links render as `button[data-nodrag].text-jody.hover:underline[title=url]` = `label` + `span.text-ink-4` `({domain})`, `onClick -> openUrl(safeUrl)`; unsafe URLs render just the label | 16-40 |
| `Empty({text})` | `div.grid.h-full.min-h-[80px].place-items-center.px-6.pb-4.text-center.text-[13px].text-ink-3` | 42-44 |
| `Row({title, meta, sub, icon, onClick, children, bold})` | `li.px-4.py-2.5`; clickable -> `button[data-nodrag].flex.w-full.items-start.gap-2.text-left.hover:opacity-80`, else `div.flex.items-start.gap-2`. Body: optional `span.mt-0.5.text-ink-3` icon; `span.min-w-0.flex-1`: title `span.block.truncate.text-[14px].(font-bold|font-semibold).text-ink`, meta `span.block.truncate.text-[12.5px].text-[color:var(--mute)]`, sub `span.mt-0.5.line-clamp-2.block.text-[13px].text-[color:var(--mute)]` (SafeText inline); then `children` | 46-63 |
| `KindIcon({kind})` | lucide 14px: `doc FileText`, `sheet Sheet`, `deck Presentation`, `folder Folder`, else `File` | 65-68 |

Coupling: `parts.jsx` imports `safeUrl, openUrl` from `host/actions.js` (:4), which pulls in `bus`, `worker/scopes.js`, `lib/ui.js`, `jody/ask.js`. A kit should split `safeUrl` out and make `SafeText` take `onOpenLink`.

Dead/unused: `KindIcon` and `Row.bold`/`sub`/`icon` are not used by the 12 renderers (only `Row` with title/meta/onClick). `Files.jsx` has its own `Kind` icon with tints (:15-18).

---

## 3. Task cards (`T/Cards.jsx`)

Entry: `TaskCard({it})` (`:506-509`) picks by `it.type` from `OTHER = {note, link, image, voice, slack, conn, pagethumb}` (:505) else `ResultCard` (type `result`). `SlackCard` is re-exported (:503). `PageThumb` comes from `pages/PageThumb.jsx` (out of scope; **not read**). Board wiring: `Board.jsx` renders `TaskCard` for `CARD_TYPES` (`Board.jsx:320-324`, set definition not read).

Shared constants:
- `box` (:14): `w-full rounded-[20px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-[18px] py-4 text-ink shadow-[var(--sh)]` (every card). Under lab look, radius becomes `--rad-card` 28px (`CSS:423`).
- `hoverOnly` (:15): `opacity-0 transition-opacity group-hover/item:opacity-100 focus-within:opacity-100` (needs a `group/item` ancestor, which the board Item wrapper provides).
- `KIND` titles (:16): `email: Email, delegate: Delegate, options: Four options, answer: Answer, plan: Path to, schedule: Schedule, summary: Summary`.

### 3.1 Result cards (item `{type:'result', kind, state, data, section, sticky, ...}`)

`ResultCard` (:399-417) state machine on `it.state`: `done` -> `DoneCard`; `loading` -> head + `Skeleton`; `question` -> head + `Question`; else (`ready`/`countdown`) `BY_KIND[it.kind] || OptionsCard` (:397). Default widths per kind: email 460, delegate 480, options 440, plan 600, schedule 400, summary 400, answer 420 (`engine.js:17`).

Shared sub-parts:
- `Head({it,title,to,ok})` (:18-29): `div.flex.flex-wrap.items-center.gap-2.5`; `JodyIcon 24`; `b.min-w-0.flex-1.truncate.text-[16px]` title; optional status `span.whitespace-nowrap.text-[12.5px]` + (`font-semibold text-[color:var(--ok)]` when `ok` else `text-[color:var(--mute)]`); dismiss `button[data-nodrag]` `grid h-7 w-7 place-items-center rounded-md text-[16px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink` + `hoverOnly`, glyph "×", `aria-label="Dismiss task"`, `title="Dismiss the task"`, -> `E.dismiss(it.id)`.
- `Skeleton` (:31-42): `div.flex.flex-col.gap-3[aria-hidden]` = `div.grid.grid-cols-4.gap-2.5` of four `i.skeleton.block.h-[84px].rounded-[10px]` + `i.skeleton.block.h-3.w-3/5.rounded-md`.
- `Question({q, chips, onPick, placeholder='Tell Jody more…'})` (:46-88): `div.flex.flex-col.gap-2.5`; bubble `div.self-start.rounded-[18px].rounded-bl-[5px].bg-[#0B6FDB].px-3.5.py-2.5.text-[15px].font-medium.text-white`; chips `div.flex.flex-wrap.gap-2` of `button[data-nodrag].jd-chip` -> `onPick(chip)`; form `form[data-nodrag].flex.items-center.gap-2.rounded-[12px].border.border-[color:var(--pline)].bg-[color:var(--panel)].py-1.pl-3.pr-1.focus-within:border-[color:color-mix(in_srgb,var(--acc)_50%,var(--pline))]` with `input[data-typing]` `min-w-0 flex-1 bg-transparent py-1.5 text-[14px] outline-none placeholder:text-[color:var(--mute)]` (stops key propagation, `aria-label="Your answer"`) + `button[type=submit].jd-btn.pri.!min-h-0.!h-8.!px-3.text-[13px].disabled:opacity-40` "Send" (disabled when blank). Submit trims, calls `onPick(text)`, clears.
- `SendRow({it, label, extra, disabled})` (:101-138): autonomy-aware (`autonomyFor(kind, who, section.aut)`, reads `useBoard` for the section). `countdown` state: `div.relative.flex.items-center.gap-2.5.overflow-hidden.rounded-[10px].bg-[color:var(--acc-soft)].px-2.5.py-2` with `span.mr-auto.text-[13.5px].font-medium` "Sending in {n}…", `button.jd-mini` "Undo" -> `E.undo`, and a progress bar `span.absolute.bottom-0.left-0.h-[3px].bg-[color:var(--acc)]` width `(left/5)*100%`, `transition width .2s linear`. Countdown re-renders every 200 ms (`useCountdown`, :90-98). Normal: `div.flex.flex-wrap.items-center.justify-end.gap-2`; status text `span.mr-auto.text-[12.5px].text-[color:var(--mute)]` = `"{AUT[aut]}: {Jody only prepares this | sends after 5 seconds you can undo | nothing is sent without your click}"` with tooltip `AUT_HINT[aut]`; `suggest` -> `jd-btn` "Save as note" (`E.saveAsNote`) + `jd-btn pri` "Copy" (`E.copyDraft`); otherwise `jd-btn pri` `{label}` -> `E.send` (disabled prop).

Kinds (all use `${box} flex flex-col gap-3`):
- **email** (`EmailCard`, :141-179): data `{drafts:[{tone,subject,body}], pick, who:{name,email}}`. Head title `Email to {who.name}`, status `To {who.email}`. Draft tabs `div[role=tablist][aria-label=Drafts].flex.flex-wrap.gap-1.5`: `button[role=tab]` `min-h-[32px] rounded-[8px] border px-3 text-[13px] font-medium` active `border-[color:var(--acc)] bg-[color:var(--acc-soft)] text-ink`, inactive `border-[color:var(--pline)] bg-[color:var(--panel2)] text-[color:var(--mute)]`, label `tone.split(',')[0]`, click `E.pickDraft(id, i)`; `button.jd-mini.ml-auto` + `hoverOnly` "4 more like this" -> `E.moreLike(id, pick)`. Subject `label.flex.items-center.gap-2.5.border-b.border-[color:var(--pline)].pb-2` with `span.w-14.flex-none.text-[12.5px].text-[color:var(--mute)]` "Subject" + `input.flex-1.border-0.bg-transparent.py-1.text-[15px].font-semibold.outline-none` -> `E.editDraft(id,'subject',v)`. Body `textarea[data-scroll][rows=7]` `w-full resize-y rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-3 py-2.5 text-[14.5px] leading-normal outline-none`, `aria-label="Body"`. `SendRow label="Send"`.
- **delegate** (`DelegateCard`, :181-253): data `{text, verdict, reasons[], outcome, deadlines[], deadline, owner:{name,slack,role}, sendAs:'me'|'jody'}`. Head `Delegate: {text}`, status "Ready to delegate" (ok style). Check bar `div.flex.flex-wrap.items-center.gap-2.5.rounded-[10px].bg-[color:var(--acc-soft)].px-3.py-2.5.text-[13.5px]` with "Jody's check: {verdict}. {reasons[0]}." + `jd-mini` "Let Jody do it" -> `E.jodyDoes`. Field rows `grid grid-cols-[72px_1fr] items-center gap-2.5` with labels `text-[12.5px] text-[color:var(--mute)]`: Outcome (inline input `text-[13.5px] font-medium text-[color:var(--ok)]` -> `E.setField(id,{outcome})`), Deadline (`jd-chip`/`on` per `deadlines`), Who (first 4 `TEAM` as chips with `small` role, "· suggested" on the first when selected), Send as (`Me / your account`, `Jody bot / Slack app` with `JodyIcon 18 onDark`). Slack preview: label with `SlackLogo 14` + "Slack message to {owner.slack} · posted by Jody bot|from your account"; box `rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-3 py-2.5 text-[14px] leading-normal` with message text (`whitespace-pre-wrap`) and, for "me", italic "Sent from Jody". Bot note: `JodyIcon 16` + bold "Jody" + badge `span.rounded-[4px].border.border-[color:var(--pline)].bg-[color:var(--panel2)].px-1.text-[10px].font-bold` "APP" + sentence; otherwise "Added at the end: Sent from Jody". `SendRow label = Send as Jody | Send as me`.
- **options** (`OptionsCard`, :255-274; also the fallback kind): data `{text, options[4], seed, pick}`. Head title = text, status "Pick one". `div.grid.grid-cols-2.gap-2.5`; each `div.group/opt.relative` with `button[data-nodrag]` `flex h-full w-full flex-col gap-1.5 rounded-[12px] border border-[color:var(--pline)] bg-[color:var(--panel2)] p-3 text-left hover:border-[color:var(--acc)]` containing `span.text-[12.5px].font-semibold.text-[color:var(--mute)]` "Option N" + `p.m-0.text-[13.5px]`; click `E.choose(id,i)` (completes: "Going with: ..."). Hover-revealed `button.jd-mini.absolute.right-2.top-2.!min-h-[24px].!px-2.!text-[11.5px].opacity-0.group-hover/opt:opacity-100` "4 more like this" -> `E.moreLike(id,i)`.
- **plan** (`PlanCard`, :276-309): data `{text, steps:[{id,text,done,jody}], now, stuck?:{q,chips}}`. Head `Path to: {text minus leading "plan"}`, status `{left} of {n} steps left`. `ol.m-0.grid.list-none.grid-cols-[repeat(auto-fit,minmax(130px,1fr))].gap-2.5.p-0`; step `li.flex.flex-col.gap-2.rounded-[12px].border.bg-[color:var(--panel2)].p-3` + current (`data.now===id && !done`): `border-[color:var(--acc)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_25%,transparent)]` else `border-[color:var(--pline)]`; number/check button `grid h-[30px] w-[30px] place-items-center rounded-full border-[1.5px] text-[13px] font-bold` done: `border-[color:var(--ok)] bg-[color:var(--ok)] text-white` "✓", else `border-ink bg-[color:var(--panel)]` + index; click `E.toggleStep`; text `p.m-0.text-[13.5px].font-medium` (+ `text-[color:var(--mute)] line-through` when done); footer `span.mt-auto.text-[12px]` `Jody|You · {[10,15,25,20,5][i%5]} min` (the minutes are a hard-coded placeholder cycle) with `font-semibold text-[color:var(--acc-ink)]` for Jody steps. `stuck` renders a `Question`. Footer `div.flex.flex-wrap.items-center.justify-end.gap-2`: `jd-mini` "I'm stuck, pick for me" (`E.stuck`), `jd-mini` "Let Jody do its steps" (`E.doJodySteps`, only if any undone Jody step), `jd-btn pri` "Start next step" (`E.startNext`, disabled when none left).
- **schedule** (`ScheduleCard`, :311-327): data `{text, who?, self?, slots:[{at,label}], pick}`. Head `Block time: {text}` (self, status "45 minutes") or `Meet {who.name}` ("30 minutes"). Helper `p.m-0.text-[13.5px].text-[color:var(--mute)]` ("Free blocks in your calendar." / "Times you and X are both free.") + " Sample times until Jody reads your calendar." (placeholder/simulated data). Slots `jd-chip`/`on` -> `E.choose`. After a pick: `SendRow label = Block it | Send invite`.
- **summary** (`SummaryCard`, :329-348): data `{text, lines[]}`; head "Summary" + status = text; `ul.m-0.flex.flex-col.gap-1.5.pl-[18px].text-[14px]`; footer buttons `jd-btn` "Save as note" (`E.saveAsNote`), `jd-btn pri` "Done" (`E.complete(id,'Read the summary')`).
- **answer** (`AnswerCard`, :351-378): data `{text, answer, streaming, error}`; status `Answering… | Could not answer | Answer`; body `p.m-0.whitespace-pre-wrap.text-[15px].leading-relaxed` (or error `p.m-0.text-[14px].text-[color:var(--mute)]`); when not streaming: footer with ghost `jd-btn.mr-auto.!border-transparent.!bg-transparent.!px-1.text-[color:var(--mute)].hover:text-ink` "Give me options" (`E.optionsInstead`), `jd-btn` "Save as note" (if answer), `jd-btn pri` "Done" (`E.complete(id, "Answered: ...")`).
- **done** (`DoneCard`, :380-395): `${box} flex items-center gap-3`; tick `span.grid.h-8.w-8.flex-none.place-items-center.rounded-full.bg-[color:var(--ok-soft)].font-bold.text-[color:var(--ok)]` "✓"; summary `b.block.truncate.text-[14px]`; time `small.text-[12.5px].text-[color:var(--mute)]` `"{hh:mm (locale)} · logged in History"`; hover-only `jd-mini` "Clear" -> `E.dismiss`.
- **loading**: head title `KIND[kind] || 'Working'`, status "Jody is working…", `Skeleton`. **question**: head title `A quick question` (when `data.q==='context'`) else `KIND[kind] || 'Question'`, status "Needs you", `Question q=data.question chips=data.chips onPick=E.answer`, placeholder "Their name" when `data.q==='who'`.
- Approval semantics: there is no separate "writes ask first" card. Approval is the `SendRow` (Ask first = a click is approval; Just do it = 5 s undo countdown; Suggest only = copy/save, nothing sent), driven by `autonomy.js`; the "third approval in a row" prompt is a toast from `engine.send` (`engine.js:262-284`).

### 3.2 Cards from the plus menu

- **note** (`NoteCard`, :420-427): item `{title?, text}`; `box`; title `div.mb-1.5.flex.items-center.gap-1.5.text-[12px].font-semibold.text-[color:var(--mute)]` (default "Note"); body `p.m-0.line-clamp-6.whitespace-pre-wrap.text-[14px].leading-relaxed.group-hover/item:line-clamp-none` (expands on hover).
- **link** (`LinkCard`, :431-442): if not editing and (`inSet || og || card`) renders `LinkView` (from `links/LinkViews.jsx`, **not read**) with `view` = parent linkset's `view` or `gallery`, and `onShowPreview` (dynamic import `links/og.js askPreview` then `links/links.js preview([id])`) when no `og`/not loading/not in set; else `PillLink`.
- **PillLink** (:444-477): `div.flex.w-full.items-center.gap-3.rounded-[40px].border.border-[color:var(--pline)].bg-[color:var(--panel)].py-3.pl-3.pr-[22px].shadow-[var(--sh)]`; badge `span.grid.h-[50px].w-10.flex-none.place-items-center.rounded-[9px].bg-[color:var(--acc)].text-[11px].font-black.text-white` "URL"; editing: `input` `min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none` placeholder "Paste a link, then Enter", Enter or blur-with-text commits via `addCards.setLink` (normalizes `https://`, sets host title, then link-preview); display: `b.block.truncate.text-[15px]` title + `button[data-nodrag].block.max-w-full.truncate.text-left.text-[12.5px].text-[color:var(--mute)].hover:underline` url -> `web/split.js openLink(url, e)`. (The `rounded-[40px]` class is used as a CSS selector exclusion for the lab shadow rules, `CSS:428+`.)
- **image** (`ImageCard`, :479-486): `${box} !p-2`; `img.block.w-full.rounded-[10px]` (`it.src` a data URL, downscaled to 900 px JPEG .84 in `addCards.pickImage`, :52-77) + caption `div.truncate.px-1.pt-1.5.text-[12px].font-semibold.text-[color:var(--mute)]` = `it.label`.
- **voice** (`VoiceCard`, :488-500): `box`; header `div.mb-1.5.text-[12px].font-semibold.text-[color:var(--mute)]` `"Voice note · {dur}"`; fake waveform `div.my-1.mb-2.flex.h-7.items-center.gap-[3px]` of 34 `i.block.w-[3px].rounded-[2px].bg-[color:var(--acc)]` with `height = 5 + (((i+1) * ((seed||7)+13)) % 22)` px; transcript `p.m-0.text-[14px]` in curly quotes. (This `voice` type is the legacy card; the current voice flow creates a `media` audio item, `addCards.js:104-128`, so `VoiceCard` may be reachable only for old boards: **unverified**.)
- **slack / conn**: section 5/4. **pagethumb**: `pages/PageThumb.jsx`, not read.
- **section** items (`type:'section'`) are drawn by `Sections.jsx`, not `TaskCard`.

### 3.3 Sections (`T/Sections.jsx`)

A **task section** is the dashed frame Jody draws around a sticky and its context cards while she works on it (`:1-2`). Item `{type:'section', title, kind, members:[ids], stage: working|needs|review|done, aut: auto|ask|suggest, shy?, x,y,w,h}`.
- `STAGE` labels (:10): working "Jody is working", needs "Needs you", review "Ready for you", done "Done". `PAD=26`, `HEAD=42` (:11-12).
- `sectionBounds(items, sec)` (:15-27) is **pure**: bounding box of members (default member height 120, width 0), expanded by `PAD` left/right/bottom and `HEAD` on top; returns `{x,y,w,h}` or null.
- `Frame` (:29-109): memoized; subscribes to the section, its geometry string, focus inputs (`currentFocus`, `useHideShy`, `useFocusInputs` from `focus/state.js`) and `selection`; self-heals stored `x,y,w,h` via `queueMicrotask(updateItem(..., {record:false, touch:false}))` if they differ (:43). Hidden when `sec.shy && hide`. Faded (`opacity-[0.28] hover:opacity-100`) when a focus set exists and excludes it.
- Outer: `div.group/item.absolute.left-0.top-0.transition-opacity.duration-200` `transform: translate(x,y)`, `width,height`, `pointerEvents:none`, `data-section`.
- Dashed rect: `div.absolute.inset-0.rounded-[24px].border-2.border-dashed`, border color = `var(--ok, #1F7A45)` when done else `rgb(var(--jody))`; background `rgb(31 122 69 / 0.05)` (done) / `rgb(var(--jody) / 0.04)`; selected adds `box-shadow: 0 0 0 3px rgb(var(--jody) / 0.25)` (:84-87).
- Tab (the label chip, pointer-events auto): `div.pointer-events-auto.absolute.-top-[15px].left-5.flex.max-w-[calc(100%-40px)].cursor-grab.items-center.gap-2.rounded-[10px].border-[1.5px].border-ink.bg-paper.py-1.pl-3.pr-1.5.text-[13px].shadow-card`, `title="Drag to move the task, click to focus it"` (:88-92). Contents: dot `span.h-2.w-2.shrink-0.rounded-full` (+ `animate-pulse` while working) in the stage color; title `b.truncate.font-semibold.text-ink`; stage `span.shrink-0` `· {STAGE}` (`font-semibold text-jody-ink` for needs/review, else `text-ink-3`); autonomy button (hidden when done) `button[data-nodrag].h-6.shrink-0.rounded-md.border.border-line.bg-paper-2.px-2.text-[11.5px].font-medium.text-ink-2.hover:bg-paper-3` label `AUT[aut||'ask']` -> `updateItem(id,{aut: AUT_NEXT[...]})` (cycles ask -> suggest -> auto -> ask), tooltip "Autonomy for this task: {hint}. Click to change."
- Tab pointerdown (:50-76): selects the section, then a >=4px drag moves all members (`moveItems(members, dx/z, dy/z)`, `checkpoint`, `body.dragging`, `markDragEnd`); a click selects (and focuses via the selection effect elsewhere).
- Default export `Sections()` (:112-115) renders a `Frame` for every `type==='section'` item.
- Kit view: `SectionFrame` presentational (stage, title, aut, selected, faded, done, onTabPointerDown, onAutClick) plus pure `sectionBounds`; everything board-store/selection/camera is app glue.

### 3.4 Logic modules: UI-pure vs app logic

- `engine.js` (454 lines): app logic, stays in the app. A simulated Jody task engine: `runTask(stickyId, opts)` reads a sticky, creates a `section` and a `result` item, animates Jody's cursor (`jody/cursor.js`), calls `understand()` (model) else keyword rules, fills the result with `content.js` generators or a streamed model answer (`bus.stream('ask')`), and exposes the card callbacks (`pickDraft, editDraft, setField, send, undo, copyDraft, saveAsNote, choose, toggleStep, doJodySteps, startNext, stuck, unstick, complete, dismiss, setSendAs, jodyDoes, optionsInstead, answer, moreLike`). Result `state` values: `loading | question | ready | countdown | done`. Send actions are previews (toast "Preview: nothing left the board."). The kit needs only the callback names as props on the card components.
- `needs.js` (14 lines): pure. `needsMore(kind, who)` (schedule/email/delegate without a person) and the `CHOICES` list + `askWhat(text)` string builder. Keyword-rule fallback copy; stays with the engine (app), trivial to carry.
- `autonomy.js` (53 lines): mostly pure constants `AUT`, `AUT_HINT`, `AUT_NEXT` (the kit's `SendRow`/`Sections` need these, so the constants and `autonomyFor`'s resolution rule should be pure kit exports); the persistence half (`localStorage 'jody.trust.v1'`: `defaultAutonomy`, `setDefaultAutonomy`, `recordApproval`, `trust`) is app state. `autonomyFor(kind, who, cardAut)` reads localStorage, so the kit should receive the resolved `aut` as a prop.
- `breakdown.js` (74 lines): app logic. "Break it down" flow: a `breakdown` store (`phase: loading|ask|steps|nokey|error|empty`), prompt builder, `parseSteps` (pure, testable), `bus.stream('ask')` with 30 s timeout, `accept(list)` -> `board/steps.js addSteps`. Its UI lives elsewhere (not in scope).
- `understand.js` (47 lines): app logic with a pure core. `KINDS`, prompt builder, `parse(raw)` (pure) and `understand(text, notes, answers)` calling `bus.stream('ask')` with a 25 s timeout.
- `content.js` (187 lines): pure but demo/simulated content (hard-coded `PEOPLE`: Karan, Daniel, Priya, Tom, Sofia, Marcus, Elena, Rachel; keyword intent detection; email drafts by tone; options sets; plan steps; slots; summary; `kanbanColumn`). `TEAM` is imported by `DelegateCard` (`Cards.jsx:9`). Not kit material except as story/demo data.
- `addCards.js` (282 lines): app logic (board placement, `place`, `addLink/setLink`, `pickImage`, `startVoice`, `stickyForJody`, `addVoiceNote`, `findWidget/goToWidget/addWidget` via `bus 'widget.create'`, `addConn`, `addSlack`, `tidy`, demos, `replyWithJody`).
- `paste.js` (152 lines): app logic (`usePasteNotes` hook handles board paste; `noteFromText` is pure).

---

## 4. ConnCard (`T/ConnCard.jsx`)

### 4.1 The CONN table (`:14-21`)

Confirmed: **Teams exists** (added by D-90), and there is NO Gmail, Calendar, Drive, or Slack entry in CONN (Slack has its own file; Gmail/Calendar/Drive are widget sources, not conn cards). The six entries:

| key | name | icon (lucide) | views `[id,label]` | connect mode | origins / key info | reads copy |
|---|---|---|---|---|---|---|
| `linear` | Linear | `ListTodo` | `issues` "My issues", `projects` "Projects" | personal key | origin `https://api.linear.app/*`; key where "Linear: Settings, Security & access, Personal API keys"; url `https://linear.app/settings/account/security`; placeholder `lin_api_…` | "Reads the issues assigned to you and your projects"; "Never changes anything in Linear" |
| `github` | GitHub | `GitPullRequest` | `reviews` "Reviews for you", `mine` "My pull requests", `issues` "Issues" | personal key | `https://api.github.com/*`; `https://github.com/settings/personal-access-tokens`; placeholder `github_pat_… or ghp_…` | "Reads pull requests waiting on you, yours, and issues assigned to you"; "Never comments, merges or changes anything" |
| `notion` | Notion | `NotebookText` | `recent` "Recently edited", `database` "Database" | personal key | `https://api.notion.com/*`; `https://www.notion.so/my-integrations`; placeholder `ntn_… or secret_…` | "Reads only the pages you share with the integration"; "Never edits a page" |
| `gdocs` | Google Docs | `FileText` | `recent` "Recent", `shared` "Shared with you" | `google: true` (Drive scope) | none | "Lists your recent docs and the ones shared with you" |
| `gsheets` | Google Sheets | `Sheet` | `recent`, `shared` | `google: true` | none | "Lists your spreadsheets; put one on the board as a table with key numbers and charts" |
| `teams` | Teams | `MessagesSquare` | `important` "Important", `mentions` "Mentions", `all` "All" | `oauth` (Microsoft) | origins `https://login.microsoftonline.com/*`, `https://graph.microsoft.com/*`; provider "Microsoft" | "Reads your Teams chats from the last week: what people asked you, and @mentions"; "Never sends or changes anything in Teams"; "Needs a work or school Microsoft account" |

Logo: `<img src="brand/{source}.png">` 22px `block shrink-0 object-contain`, on error falls back to a `span.grid.shrink-0.place-items-center.rounded-[7px].bg-[color:var(--panel2)].text-ink` with the lucide icon at 62% size (`:56-68`; failures memoized in a module `Set`). `ConnLogo` is exported.

### 4.2 Item shape and state

Item `{type:'conn', source, view, args:{id,title}?, hSet?, w:380, h:300}` (`addCards.js:198`). Resolved: `source = CONN[it.source] ? it.source : 'linear'`; `view` falls back to first of `c.views` (:394-396); `args` only for `view==='database'` (:399).
Module-scoped `createStore({})` shared by all cards (:24): keys `st:{source}` -> `{v: status}` and `{source}:{view}:{args.id}` -> `{r, at, loading, error}`. `EVERY = 5 min` (:25).
`conn.status` response (`st.v`) fields used: `connected`, `dev` (no worker = preview), `error`, `connect` ('key'|'oauth'|...), `who {name|org|login}`, `configured` (Teams) (:99, :420, :435).
`conn.read` response `r`: `{items[], total, pick[] (notion database picker)}`.

### 4.3 Anatomy and classes

- Shell (:419): `bare` -> `w-full pb-1.5 text-ink`; else `w-full overflow-hidden rounded-[24px] border border-[color:var(--pline)] bg-[color:var(--panel)] pb-1.5 pt-3.5 text-ink shadow-[var(--sh)]` + `flex h-full flex-col` when `sized` (`it.hSet`, user set a height). `bare` is used by the docked panel (`focus/ItemPanel.jsx:157`) where the header is `hidden`.
- Header `h3.mx-4.mb-2.mt-0.flex.items-center.gap-2.whitespace-nowrap.text-[15px]` (+ `hidden` if bare) (:423): `Logo`; title `span.truncate` (= `args.title` for a chosen database else `c.name`); status `small.ml-auto.flex.min-w-0.items-center.gap-1.5.truncate.text-[12px].font-medium.text-[color:var(--mute)]` with dot `i.block.h-[7px].w-[7px].flex-none.rounded-full` `#3BAA5C|#B4B0A8` + text `who || 'Connected'` / "Not connected"; when connected: refresh `button[data-nodrag]` `grid h-7 w-7 flex-none place-items-center rounded-lg text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink` with `RotateCw 14` (`animate-spin` while loading) `aria-label/title "Refresh"` -> `load(..., force)`; and, if `st.connect` is `key` or `oauth`, "Disconnect" `button` `flex-none rounded-lg px-1.5 py-1 text-[12px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink` (tooltip "Sign out of X on this computer" / "Forget the X key on this computer") -> `bus 'conn.forget' {source}` then clears the store entries and reloads status.
- Tabs (:83-94) `div[role=tablist].mx-4.mb-2.flex.w-fit.max-w-[calc(100%-32px)].gap-0.5.overflow-x-auto.rounded-[10px].bg-[color:var(--panel2)].p-0.5`; tab `button[role=tab][data-nodrag]` `flex h-7 flex-none items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium` active `bg-[color:var(--panel)] text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]`, inactive `text-[color:var(--mute)] hover:text-ink`; count `span.text-[11.5px].text-[color:var(--mute)]` from `r.total ?? r.items.length` per cached view; click `updateItem(it.id,{view})`.
- Notion database: link "Change database" `div.-mt-1.mb-1.5.px-4.text-[12px].text-[color:var(--mute)]` > `button.underline.underline-offset-2.hover:text-ink` -> `updateItem(id,{args:{}})` (:452-458); picker (:319-335) `div.border-t.border-[color:var(--pline)].px-4.py-3` with copy "Pick the database to show:" and `jd-mini` buttons (`{icon} title`) -> `updateItem(id,{args:{id,title}})`; empty copy "No databases are shared with the integration yet. In Notion, open a database, ••• , Connections, and add it."
- List scroller (:473): `div` `min-h-0 flex-1 overflow-y-auto` (sized) else `max-h-[460px] overflow-y-auto`, `data-scroll`, `onWheel` stops propagation unless ctrl/meta (so the board does not zoom/pan). Max 20 items rendered (`items.slice(0,20)`, :337).
- Footer (:475-484): `div.border-t.border-[color:var(--pline)].px-4.py-2.text-[12px].text-[color:var(--mute)]` `"{n} of {total}. "` + (if first item has url) `button.inline-flex.items-center.gap-1.underline.underline-offset-2.hover:text-ink` "See all" + `ExternalLink 11` -> opens `https://github.com/pulls` for github else the first item's url.
- Row (`Row`, :279-306): `div.grid.grid-cols-[28px_1fr].gap-2.5.border-t.border-[color:var(--pline)].px-4.py-2.5`; icon cell `span.grid.h-7.w-7.place-items-center`; title `button[data-nodrag].block.w-full.truncate.text-left.text-[14px].font-medium.text-ink.hover:underline.disabled:no-underline` (disabled without url; click `window.open(url,'_blank','noopener,noreferrer')`); meta `p.m-0.truncate.text-[12.5px].text-[color:var(--mute)]`; chips `div.mt-1.flex.flex-wrap.gap-1` of `span.flex.items-center.gap-1.rounded-full.bg-[color:var(--panel2)].px-2.py-[1px].text-[11px].font-medium.text-[color:var(--mute)]` (optional leading icon); actions `div[data-nodrag].mt-1.5.flex.flex-wrap.gap-1.5` of `jd-mini`.
- `MessageRow` (Teams, :242-277): same grid with a 28px avatar: `img.h-7.w-7.rounded-full.object-cover` (`x.photo`) or initials `span.grid.h-7.w-7.place-items-center.rounded-full.bg-[color:var(--panel2)].text-[11px].font-semibold.text-[color:var(--mute)]`; header `p.m-0.flex.min-w-0.items-baseline.gap-1.5.text-[12.5px].text-[color:var(--mute)]` = `b.truncate.text-[13.5px].font-semibold.text-ink` who + `span.truncate` where + `span.ml-auto.flex-none` `ago(at)`; text `p.m-0.mt-0.5.line-clamp-3.text-[13.5px].leading-[1.4].text-ink` (tooltip full text); reason chips (same pill style; first "Answered" if `x.answered`); actions `jd-mini` "Open in Teams" (if url) and "Put on board".
- Per-source rows (`Items`, :311-377): Linear issues (`Dot` 10px colored by `x.color`; meta `key · state · where · Due {day}`; chip = `priorityLabel` for priority <=2; action "Put on board"); Linear projects (`ListTodo` icon; meta `state · lead · Target {day}`; chip `"{pct}% done"` with a 40x5 px progress track `relative block h-[5px] w-10 overflow-hidden rounded-full bg-[color:var(--pline)]` and fill `var(--viz-1)`); GitHub (26px avatar `rounded-full` or `GitPullRequest`; meta `key · by {author} (reviews only) · {ago}`; chips: Draft, `Checks {passing|failing|running}` with `Check|X|CircleDot` 11px, review, labels; action "Put on board"); Notion (emoji icon 16px or `NotebookText`; meta `state · who · Due · edited {ago}`; "Put on board"); Docs (`FileText`; meta shared: `Shared by {from}`/`From {owner}` + ago, recent: `Edited by {by}` + ago); Sheets (`Sheet`; action "Put on board as a table" -> `tables/linked.js addSheet(x)`); Teams -> `MessageRow`.
- `ago(t)`: `now`, `{m}m`, `{h}h`, `{d}d` (no "ago"; note the different style from `fmtRel`) (:70-78). `day(d)`: `Intl 'en-US' {month:'short', day:'numeric', timeZone:'UTC'}` (:79).

### 4.4 States (per `ConnCard`, :443-488)

1. No status yet (`!st`): `Empty "Checking {name}…"`.
2. `st.dev`: `Empty "{name} works in the extension, not in this preview."`
3. Not connected, by mode: `google` -> `GoogleConnect`; `oauth` -> `OAuthConnect`; else `KeyForm`.
   - `KeyForm` (:96-158): container `div[data-nodrag].flex.flex-col.gap-2.5.border-t.border-[color:var(--pline)].px-4.pb-4.pt-3.5`; bullet list `ul.m-0.flex.flex-col.gap-1.pl-[18px].text-[13px].text-[color:var(--mute)]` = `c.reads` + "The key stays on this computer, sealed"; label `text-[12.5px] text-[color:var(--mute)]` "Paste a personal key from <a class='text-ink underline underline-offset-2'>{where}</a>"; password input `h-9 rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-3 font-mono text-[13px] text-ink outline-none focus:border-[color:color-mix(in_srgb,var(--acc)_50%,var(--pline))]`, `data-typing`, Enter submits; error `p.m-0.text-[12.5px].text-ink`; button `jd-btn jody self-start` with `KeyRound 14` "Connect {name}" / "Checking…". Flow: `chrome.permissions.request({origins:[c.origin]})` else error `Jody needs to reach {name} to read it`; `bus 'conn.setKey' {source, key}`; `loadStatus`; toast `{name} connected: {who.name}` (2600 ms); `focus/state logEvent('Connected X')`.
   - `GoogleConnect` (:160-196): `p.m-0.text-[13.5px].text-ink` `reads[0]` + "."; signed out: `GoogleButton`; signed in: `jd-btn jody self-start` "Allow Drive access" / "Asking Google…"; hint `small.text-[12px].text-[color:var(--mute)]` "Jody finds the files that matter, and asks before changing any." Flow: `bus 'auth.status'`; `auth.signIn {scopes:[drive scope]}` or `auth.grant {scopes:[...]}` (`https://www.googleapis.com/auth/drive`, :170); toast "Google did not give access" unless cancel-like.
   - `OAuthConnect` (:199-238): same list + "Sign-in stays on this computer, sealed"; if `st.configured === false`: `p.m-0.text-[12.5px].text-[color:var(--mute)]` "{name} sign-in is not set up in this build yet (JODY_MS_CLIENT_ID, docs/TEAMS_SCOPE.md)." else `jd-btn jody self-start` `LogIn 14` "Sign in with Microsoft" / "Waiting for Microsoft…"; flow: `chrome.permissions.request({origins: c.oauth.origins})`, `bus 'conn.signIn' {source}`, ignores `code 'cancelled'`.
4. Connected, load error without data: `div[data-nodrag].flex.flex-col.gap-2.border-t.border-[color:var(--pline)].px-4.pb-4.pt-3.5` with `p.m-0.text-[13.5px]` error + `jd-mini.self-start` "Try again".
5. Connected, loading first time: skeleton `div.flex.flex-col.gap-2.5.border-t.border-[color:var(--pline)].px-4.py-3.5` with 3 `.skeleton.h-3.5.rounded-md` widths 78/92/64 %.
6. Empty list: `Empty({text})` = `div.border-t.border-[color:var(--pline)].px-4.py-4.text-[13.5px].text-[color:var(--mute)]` with the `EMPTY` map (:378-390) keyed `source:view`:
   - `linear:issues` "Nothing open is assigned to you."; `linear:projects` "No active projects."; `github:reviews` "No pull requests are waiting on your review."; `github:mine` "You have no open pull requests."; `github:issues` "No open issues are assigned to you."; `notion:recent` "No pages are shared with the integration yet. In Notion, ••• on a page, Connections, and add it."; `gdocs:shared` "No docs were shared with you lately."; `gsheets:shared` "No spreadsheets were shared with you lately."; `teams:important` "Nothing waiting on you in Teams this week."; `teams:mentions` "Nobody @mentioned you in Teams this week."; `teams:all` "No Teams messages to you this week."; fallback "Nothing here right now." (`gdocs:recent`, `gsheets:recent` have no entry and use the fallback).
7. Items list.

### 4.5 Refresh policy and network calls

- `loadStatus(source)` on mount (`bus 'conn.status' {source}`; catch -> `{connected:false, dev: code==='no_handler', error}`) (:29-35, :402-404).
- `load(source, view, args, force)` (:36-52): per key cache of 5 minutes; in-flight dedupe via `Map`; `bus 'conn.read' {source, view, args}`; on `code === 'not_connected'` reloads status. While connected: initial load + `setInterval(5 min)` forced reload (:405-410).
- Kit must receive as props/callbacks: a `status` + `items` provider per source/view (or `useConnector(source, view)` adapter), `onConnectKey(source, key)`, `onConnectGoogle()`, `onConnectOAuth(source)`, `onDisconnect(source)`, `onRefresh`, `onOpenUrl`, `onPutOnBoard(text, sourceName)`, `onAddSheet(item)`, `onViewChange(view)`, `onPickDatabase(id,title)`, `requestPermissions(origins)` (replaces `chrome.permissions.request`), `toast`, `logEvent`, `brandLogo(source)` (replaces `brand/{source}.png` image URLs), and `GoogleButton`.

---

## 5. SlackCard (`T/SlackCard.jsx`) and how it differs

- Shared module store `cache` `{status, items, at, error, loading}` and `tabStore` (`'important' | 'all'`, :52) across all Slack cards (:13, :52); `EVERY = 5 min` (:14).
- Network: `bus 'slack.status'`, `'slack.mentions' {count:30}`, `'slack.connect'`, `'slack.disconnect'`, `'slack.send' {channel, ts, thread, isDm, text}`, `bus.stream('ask', {text, source:'item', context})` for drafting a reply; `chrome.permissions.request({origins:['https://slack.com/*']})` (:101-104). Photos `img[referrerPolicy=no-referrer]`.
- Shell/header: identical shell string to ConnCard (`:123`), same `bare`/`sized` logic; `h3` shows `SlackLogo 22`, title "Mentions", status text `st.team || 'Slack'` / "Not connected", refresh icon is an inline SVG (`viewBox 0 0 24 24`, `h-[14px] w-[14px]`, stroke 2.2, path `M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5`), "Disconnect" always available when connected (ConnCard only for key/oauth modes), tooltip "Disconnect Slack from Jody".
- Differences from ConnCard: (1) one fixed source and one global cache, no view/args routing; (2) two tabs with counts (`Important` n = items with `m.important`, `All mentions` n), same tab classes as ConnCard `Tabs` (`Tabs`, :62-82, identical visuals: `mx-4 mb-2 flex w-fit gap-0.5 rounded-[10px] bg-[color:var(--panel2)] p-0.5`, tab `h-7 ... rounded-[8px] px-2.5 text-[12.5px] font-medium`, count `text-[11.5px]`); (3) rows are interactive messages with inline reply (draft with Jody, edit, Send); (4) list height cap `max-h-[520px]` (ConnCard 460); (5) its own states below; (6) no footer "See all"; (7) no `EMPTY` map.
- States: `!st` -> `div.border-t.border-[color:var(--pline)].px-4.py-4.text-[13px].text-[color:var(--mute)]` "Checking Slack…"; `st.configured === false` -> `p.m-0.text-[14px]` "Slack works in the extension, not in this preview." (dev) or "Slack is not set up in this build yet." + small "Add the Slack app's Client ID to .env as JODY_SLACK_CLIENT_ID, then build again."; not connected -> `p.m-0.text-[14px]` "Connect Slack to see the messages that mention you, and answer them from here." + bullets ("Reads the messages where you're mentioned", "Sends a reply as you only when you press Send", "Your messages stay on this computer") + `jd-btn jody self-start` "Connect Slack"/"Connecting…"; error without items -> message + `jd-mini` "Try again"; loading -> 3 skeleton bars; empty -> "Nobody has mentioned you lately."; important tab empty -> "Nothing needs you right now. See all mentions" (underline button switches tab).
- Mention row (`Mention`, :204-314): `div.grid.grid-cols-[36px_1fr].gap-2.5.border-t.border-[color:var(--pline)].px-4.py-2.5`; `Avatar` 36px photo `rounded-full object-cover` (fallback initials chip `bg-[color:var(--acc-soft)] text-[13px] font-semibold text-[color:var(--acc-ink)]`); header `b.block.truncate.text-[14px]` `{who}` + `span.font-normal.text-[color:var(--mute)]` ` · {where} · {ago}`; text `p.m-0.line-clamp-3.whitespace-pre-line.text-[13px].text-[color:var(--mute)]`; on Important tab reason pills (same pill style as ConnCard chips); on All tab "You replied" `text-[11.5px]` when `answered`. Actions: `jd-mini` "Reply", "Put on board" (-> `focus/planOps.js addToPlan("{who}: {text}".slice(0,280),'Slack')`), `a.jd-mini` "Open in Slack" (`permalink`, `target=_blank rel="noopener noreferrer"`). Reply composer: `textarea[data-typing][rows=3]` `w-full resize-none rounded-[10px] border border-[color:var(--pline)] bg-[color:var(--panel)] px-2.5 py-2 text-[13.5px] outline-none focus:border-[...]` (Escape cancels), buttons `jd-mini` "Jody, draft it" / "Jody, polish it" / "Jody is drafting…", `jd-btn pri !min-h-0 !h-8 !px-3 text-[13px] disabled:opacity-40` "Send"/"Sending…"/"Sent" (tooltip "Sends it to Slack as you"), `jd-mini` "Cancel". After sent: toast `Sent to {where==='DM' ? who : where}`, auto-close after 1.2 s. Sort for Important: `b.score - a.score || b.at - a.at`.
- Kit relevance: Slack card = a connector-card variant. A single `ConnectorCard` layout (header/status/tabs/list/rows/footer/states) can cover both; the reply composer + draft is a Slack-specific row extension.

---

## 6. TestCard (`cursors/TestCard.jsx`) - "3 things need you"

Item `{type:'testcard', variant?, state?, labFold?, id, w, h}`; default create size `TEST_CARD = {w:340, h:440}` (`cursors/addTestCard.js:8`); cursor-engine KIND `testcard: {r:28, rot:true, min:{w:260,h:300}}` (`cursors/engine.js:35`); fold height `FOLD_H_JODY = 72` for the plain variant (`lab/glueBase.js:17`), `FOLD_H = 52` for the others (`:5`). Header says it is a lab/test card "Not part of Jody" (`:1-4`). `TestCardSwitch` (:197-203) selects `variant` = `flight | credit | state | buttons | undefined (default)`. The default is the brief card. The rest are Cursor-lab design studies; they are listed at the end.

### 6.1 Default card JSX (`TestCard`, :205-275)

State: `tab` ('All' | 'Email' | 'Calendar'), `done` map by row title, `brief` boolean. Static `ROWS` (:42-46):
1. `Budget sign-off` / `From Arthur · Finance` / action `Approve` / kind `Email`
2. `Investor update draft` / `Ready for review` / `Open` / `Email`
3. `Thursday 1:1 clash` / `Two meetings at 3pm` / `Fix` / `Calendar`
`left = ROWS.length - Object.keys(done).length` (counts all rows regardless of tab).

```
<section class="jd-tc" data-card="feature" aria-label="Test card">
  <style>{CSS}</style>                       // inline scoped CSS, injected on every instance
  <div class="wh">
    <span class="av"/>
    <div><b>Jody</b><small>Today · 9:41</small></div>
    <a href="#see-all" data-nodrag>See all</a>
    <button class="ex" data-nodrag title="Fold" aria-label="Fold" aria-expanded="true"> chevron-up svg 16px </button>
  </div>
  <h3>{left} things need you</h3>            // always plural "things"
  <div class="chips"> All | Email | Calendar  (button[aria-pressed]) </div>
  <ul> <li class="{done?'done'}"><p>{title}<span>{subtitle}</span></p><button class="act">{done?'Done':action}</button></li> ... </ul>
  <button class="main">{brief?'Brief started':'Start my brief'}</button>
</section>
```

Interactions: chips filter rows (`aria-pressed`); an action button marks its row done (row gets opacity .45, button label "Done"; clicking again is a no-op); the CTA toggles its label; "See all" calls `preventDefault`; Fold button `onPointerDown/click stopPropagation` and, if `it.id`, dynamically imports `lab/LabLayers.jsx` and calls `toggleFold(it.id)` (:245). The "Today · 9:41", row data and avatar orb are hard-coded.

### 6.2 Scoped CSS (`CSS`, :9-40) - values verbatim

Root `.jd-tc`: `position:relative; height:100%; width:100%; box-sizing:border-box; border-radius:var(--rad-card,28px); padding:var(--jc-pad-y,var(--card-pad,20px)) var(--jc-pad-x,var(--card-pad,20px)); background:var(--panel,#fff); box-shadow:none; display:flex; flex-direction:column; gap:14px; overflow:hidden; color:var(--inkp,#111); font-family:'Libre Franklin',system-ui,sans-serif; user-select:none`.
`.jd-tc::after`: inset 0, `border-radius:inherit`, `pointer-events:none`, `box-shadow:var(--card-in)` (= `inset 0 1.5px 2px #fff, inset 0 2.5px 2px rgba(158,158,158,.05), inset 0 -1px 1px #fff, inset 0 -1px 3px rgba(0,0,0,.11)`, `CSS:399-400`), `opacity:0`; `:is([data-hov],[data-held]) .jd-tc::after {opacity: var(--card-in-op,1)}` (the inner light only shows while the board marks the card hovered/held).
- `.wh` header row: `flex; align-items:center; gap:10px`.
- `.av` (avatar orb): `34x34`, `border-radius:50%`, `background: radial-gradient(circle at 35% 30%, #FFD08A, #CB8118 70%)`, `flex:none`.
- `.wh b`: `font:600 15px/1.2 Libre Franklin; display:block` ("Jody"). `.wh small`: `400 13px/1.2`, color `var(--mute,#8b8b8b)`.
- `.wh a` ("See all"): `margin-left:auto; font:500 13px Libre Franklin; color:#1180FF; text-decoration:none; padding:6px 2px`.
- `.wh .ex` (round fold chevron): `.jd-tc .ex {flex:none; width:36px; height:36px; border-radius:999px; border:1px solid var(--pline,#e2e2e2); background:var(--panel,#fff); color:var(--inkp,#111); display:flex; align-items:center; justify-content:center}` overridden in the header by `.jd-tc .wh .ex {width:30px; height:30px; margin-left:2px}` (higher specificity) so the header chevron is 30x30; hover `background:var(--acc-soft,#EEF6FF); border-color:#b9d8ff`. Icon: 16px stroke 2.2 round, path `M6 15l6-6 6 6` (up; folded variant uses `M6 9l6 6 6-6`, down).
- `h3` (title): `margin:0; font:700 24px/1.15 Libre Franklin; letter-spacing:-.3px`.
- `.chips`: `display:flex; gap:6px; flex-wrap:wrap`; `.chips button`: `border:1px solid var(--pline,#e2e2e2); background:var(--panel,#fff); border-radius:999px; height:30px; padding:0 12px; font:500 13px Libre Franklin; color:var(--inkp,#111)`; pressed: `background:var(--inkp,#111); color:var(--panel,#fff); border-color:var(--inkp,#111)`.
- `ul`: `list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:8px`.
- `li` (row): `display:flex; align-items:center; gap:10px; padding:10px 10px 10px 12px; border-radius:max(6px, calc(var(--rad-card,28px) - 12px)); background:var(--panel2,#F6F6F6); transition:opacity .2s` (radius = 16px at the default 28); `li.done {opacity:.45}`.
- `li p`: `margin:0; flex:1; min-width:0; font:400 14px/1.3 Libre Franklin` (title; wraps, no ellipsis); `li p span`: `display:block; font-size:13px; color:var(--mute,#8b8b8b)` (subtitle).
- `.act` (row pill button): `border:1px solid var(--pline,#e2e2e2); background:var(--panel,#fff); border-radius:999px; padding:0 14px; height:34px; font:600 13px Libre Franklin; white-space:nowrap; color:var(--inkp,#111)`; hover `background:var(--acc-soft,#EEF6FF); border-color:#b9d8ff`.
- `.main` (black CTA): `border:0; background:var(--inkp,#111); color:var(--panel,#fff); border-radius:999px; height:46px; font:600 15px Libre Franklin; flex:none; margin-top:auto`; hover `background:#1180FF; color:#fff`.
- `:is(.av,.act,.main,.chips button,.ex){corner-shape:round}` (kills the global squircle on these).
- Folded (`.jd-tc.fold`): `flex-direction:row; align-items:center; gap:12px; padding:0 14px 0 16px`; `.av` 38x38; `.ft {flex:1; min-width:0; display:flex; flex-direction:column; gap:1px}`; `.ft b {600 13px/1.2; color:var(--mute,#8b8b8b)}` ("Jody"); `.ft span {700 17px/1.2; letter-spacing:-.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}` text `"{left} thing needs you" | "{left} things need you"` (the folded form handles singular, the open form does not); chevron `.ex` 36x36 (down chevron, `aria-expanded=false`, `onClick` -> `toggleFold`). Rendered when `it.labFold` is truthy (:213-231). Fold height fixed by the engine to 72px.

Note: `font-family` is hard-coded to 'Libre Franklin' in the scoped CSS rather than `var(--font-sans)`; colors fall back to literals when the app tokens are missing (`#fff`, `#F6F6F6`, `#e2e2e2`, `#111`, `#8b8b8b`, `#EEF6FF`), making this the one component already near-standalone. Fixed literals: `#1180FF` (link, CTA hover), `#b9d8ff` (hover border).

### 6.3 Width and collapse behavior

- No `@media`, no container queries, no JS measurement. It fills the item box (`height:100%; width:100%`), so all responsiveness is plain flexbox: header row `.wh` (orb + text block + "See all" with `margin-left:auto` + 30px chevron) is a single non-wrapping row; chips wrap (`flex-wrap`); row titles wrap and the row grows (`.act` is `nowrap` so at narrow widths the title column squeezes via `min-width:0`); heading `h3` wraps at 24px; the CTA is pinned to the bottom with `margin-top:auto`, so extra height becomes space between the list and CTA; `overflow:hidden` clips content if the box is shorter than the content (no scroll). Minimum size is enforced by the cursor engine (260x300), not by CSS.
- Two widths: the screenshots were not available to me, so I cannot confirm which two widths they show. From CSS alone: at the default 340 px the content width is 300 px (20 px padding); wider cards only make rows and the CTA wider (no layout change, text sizes fixed); narrower than ~300 px the heading and row titles wrap more, nothing reflows to a different layout. **(unverified against the screenshots)**.
- Collapse: item flag `labFold` swaps the component to the single-row bar (above); toggled by the header chevron, the lab tool/selection-bar chevron (`lab/LabLayers.jsx:517-528` `toggleFold`, which for this item toggles `labFold` and animates via `labAnim`), height from `foldHOf` (72). The data-card attribute `data-card="feature"` exempts it from the generic card-shadow rules (`CSS:421`, rule selectors exclude `[data-card='feature']`) and forces `border-radius: var(--rad-card)` under the lab look (`CSS:435`). The comment at `CSS:421` says it "keeps its drop shadow and inner light always", but `.jd-tc` itself sets `box-shadow:none`; where its resting drop shadow comes from is **unverified** (the `.jd-st[data-st=hover|pressed] .jd-tc` rule applies `var(--card-out)` in the state studies, `:55`).

### 6.4 Other variants in this file (Cursor-lab studies; low priority for the kit)

- `StateCard` (`variant:'state'`, `state: default|hover|pressed`, :84-106, SCSS :51-72): same card with a label above (`.lbl` 13px 600 mute, `b` blue `#1180FF`) and grey/blue corner arcs drawn with `cornerArc()` (gap 14 or 3, stroke `#D7D7D7` 4 or `#1180FF` 5); pressed scales `.985`.
- `ButtonCard` (`variant:'buttons'`, `hover` 4|5|6, :108-126; `.jd-bt`, `.jd-fb` rest designs 1-3 and hover designs 4-6; font `DM Sans`).
- `CreditCard` (`variant:'credit'`, `tone: white|grey`, :146-157, CRCSS :132-145): 240x76, radius 18, "Add Credit" DM Sans 600 24px `#434343`, states default/hover/pressed with inset shadows.
- `FlightCard` (`variant:'flight'`, `rest`, `hover`, :182-195, FLCSS :162-181): 592x148-ish white card radius 32 with a 76px button radius 18 ("Find me a cheap flight", `CMD_D` icon 33px); rest designs 1-3 x hover designs 1-3. Uses `cursors/cmdIcon.js` (not read).
These all inject their own `<style>` and are self-contained (couplings: `pressed` store from `lab/labState.js` for `CreditCard`).

---

## 7. VoiceRec (`T/VoiceRec.jsx`)

Modal recorder opened from the + menu / launcher / gallery (`voiceRec` store in `focus/state.js`, set by `addCards.startVoice`; rendered by `App.jsx:45`).
- APIs: `navigator.mediaDevices.getUserMedia({audio:true})`; `MediaRecorder` (mime preference `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4`, started with 250 ms timeslice); `window.SpeechRecognition || webkitSpeechRecognition` (lang = `navigator.language || 'en-US'`, `continuous`, `interimResults`, auto-restarts 120 ms after `onend` until Done); window `keydown` capture: Escape = cancel, Enter = done (stops propagation of all keys while open).
- States (`state`): `starting` (spinner copy "Starting the microphone…", grey dot) -> `on` ("Listening…", red `#E5484D` pulsing dot) | `blocked` ("The microphone is blocked", helper "Allow the microphone for Jody in Chrome's site settings, then try again."; no waveform, no transcript).
- Timer: `setInterval 250ms`, `m:ss` `tabular-nums`; waveform = 28 bars, heights `6 + ((i*37 + sec*13) % 30)` px while `on`, else 6 (fake animation, not audio-reactive), `transition height .3s`.
- Anatomy/classes: overlay `div.fixed.inset-0.z-[85].grid.place-items-center.bg-[rgba(20,20,19,.35)]` (stops pointerdown); dialog `div[role=dialog][aria-modal][aria-label="Voice note"].flex.w-[min(400px,calc(100%-32px))].flex-col.items-center.gap-3.5.rounded-[20px].bg-[color:var(--panel)].p-6.text-center.shadow-[0_20px_60px_rgba(0,0,0,.25)]`; dot `span.h-3.5.w-3.5.rounded-full` (`animate-pulse bg-[#E5484D]` or `bg-[color:var(--mute)]`); title `b.text-[16px]`; waveform `div.flex.h-10.items-center.gap-[3px]` with `i.block.w-[3px].rounded-[2px].bg-[color:var(--acc)]`; transcript `p.m-0.max-h-[120px].min-h-[22px].w-full.overflow-y-auto.text-[14px].leading-snug.text-ink-2` (placeholder `span` mute "What you say shows here."); buttons `jd-btn` "Cancel", `jd-btn pri` "Done" (disabled while `starting`).
- Finish (`finish(keep)`): stops recognition, awaits `MediaRecorder.onstop` for a `Blob`, stops tracks, waits 450 ms for trailing words, clears the `voiceRec` store, and when `keep` dynamically imports `./addCards.js` `addVoiceNote({blob, seconds, transcript})` (creates an audio media card and starts Jody on the transcript). Unmount cleanup stops everything.
- Kit: a `VoiceRecorder` presentational dialog taking `{state, seconds, transcript, onCancel, onDone}` plus an optional `useVoiceRecorder()` hook with the browser APIs; `addVoiceNote`, the store, and Jody are app side.

---

## 8. Consolidated visual atoms (this scope)

Near-duplicates are flagged. "Where" cites representative lines.

### 8.1 Buttons

| Atom | Class string / CSS | Where |
|---|---|---|
| Default button `jd-btn` | CSS:292 (38px high, r10, 600 14px) | WidgetFrame Try again/Connect (:156,:140); VoiceRec Cancel (:128); Cards ghost/save/note buttons |
| Primary ink `jd-btn pri` | CSS:294 | Cards Send/Done/Start next step/Copy; VoiceRec Done; SendRow |
| Blue accent `jd-btn jody` | CSS:295 | Allow/Connect/Join/Key connect (`WidgetFrame:90,140`, `index.jsx:55`, `ConnCard:153,189,231`, `SlackCard:162`) |
| Compact send `jd-btn pri !min-h-0 !h-8 !px-3 text-[13px] disabled:opacity-40` | 32px variant | `Cards.jsx:82` (Question Send), `SlackCard:289` |
| Join small `jd-btn jody !min-h-[32px] !px-3 !text-[13px]` | | `index.jsx:55` |
| Mini `jd-mini` | CSS:299 (30px r8 13px/500) | Inbox actions, Cards secondary actions, ConnCard/Slack row actions |
| Mini tiny `jd-mini !min-h-[24px] !px-2 !text-[11.5px]` | | `Cards.jsx:266` |
| Ghost text button `jd-btn mr-auto !border-transparent !bg-transparent !px-1 text-[color:var(--mute)] hover:text-ink` | | `Cards.jsx:363` |
| Yes pill (brief) `rounded-[9px] bg-jody px-3 py-1 text-[13px] font-medium text-white` | not `jd-btn`; near-dup of `jd-btn jody` | `index.jsx:111` |
| Icon button 34px `grid h-[34px] w-[34px] ... rounded-[10px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink` | frame menu/chevron | `WidgetFrame.jsx:266,276` |
| Icon button 28px `grid h-7 w-7 ... rounded-lg text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink` | refresh (ConnCard/Slack), dismiss uses `rounded-md` | `ConnCard:432`, `SlackCard:136`, `Cards.jsx:24` |
| Text button "Disconnect" `rounded-lg px-1.5 py-1 text-[12px] text-[color:var(--mute)] hover:bg-[color:var(--panel2)] hover:text-ink` | | `ConnCard:436`, `SlackCard:141` |
| Google `gsi-btn` | CSS:374 | `brand.jsx:25` via WidgetFrame/ConnCard |
| TestCard pill `.act` 34px / `.main` 46px black / `.ex` round | scoped CSS | `TestCard.jsx:24-39` |
| Menu row `flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] hover:bg-paper-3` | | `WidgetMenu.jsx:17` |

### 8.2 Chips, pills, badges

| Atom | Classes | Where |
|---|---|---|
| Choice chip `jd-chip` (+`.on` ink-filled) | CSS:300-303 | Cards Question/delegate/schedule |
| Draft tab chip `min-h-[32px] rounded-[8px] border px-3 text-[13px] font-medium` (acc-soft active) | | `Cards.jsx:155` |
| Reason/meta pill `rounded-full bg-[color:var(--panel2)] px-2 py-[1px] text-[11px] font-medium text-[color:var(--mute)]` (+`flex items-center gap-1` in ConnCard Row) | duplicated 4x | `ConnCard:263,265,291`, `SlackCard:262` |
| APP badge `rounded-[4px] border border-[color:var(--pline)] bg-[color:var(--panel2)] px-1 text-[10px] font-bold` | | `Cards.jsx:243` |
| Source status dot `h-[7px] w-[7px] rounded-full` `#3BAA5C / #B4B0A8` | triplicated | `WidgetFrame:260`, `ConnCard:427`, `SlackCard:131` |
| Segment tabs `rounded-[10px] bg-[color:var(--panel2)] p-0.5` + tab `h-7 rounded-[8px] px-2.5 text-[12.5px] font-medium` (active panel + `shadow-[0_1px_2px_rgb(0_0_0/0.08)]`) | near-identical ConnCard/Slack/`ViewSwitch` | `ConnCard:85-87`, `SlackCard:63-77`, `LinkViews.jsx:37-46` |
| Frame tab `h-[34px] rounded-[10px] px-2 text-[13.5px] font-semibold` | | `WidgetFrame:244` |
| Stage chip (section tab) `rounded-[10px] border-[1.5px] border-ink bg-paper py-1 pl-3 pr-1.5 text-[13px] shadow-card` | | `Sections:90` |
| Autonomy mini `h-6 rounded-md border border-line bg-paper-2 px-2 text-[11.5px] font-medium text-ink-2 hover:bg-paper-3` | | `Sections:100` |
| TestCard chips `.chips button` 30px | scoped | `TestCard:29` |

### 8.3 Avatars and icons

| Atom | Classes | Where |
|---|---|---|
| Initials avatar 36px `rounded-full bg-[color:var(--acc-soft)] text-[13px] font-semibold text-[color:var(--acc-ink)]` | duplicated in Inbox and SlackCard `Avatar` | `index.jsx:75`, `SlackCard:59` |
| Photo avatar 36px `h-9 w-9 rounded-full object-cover` (bg `--panel2`) | | `SlackCard:58` |
| Teams initials 28px `bg-[color:var(--panel2)] text-[11px] font-semibold text-[color:var(--mute)]` / photo `h-7 w-7` | | `ConnCard:246-250` |
| GitHub avatar `h-[26px] w-[26px] rounded-full` | | `ConnCard:350` |
| Logo fallback tile `rounded-[7px] bg-[color:var(--panel2)] text-ink` | | `ConnCard:64` |
| TestCard orb `34x34 radial-gradient(circle at 35% 30%, #FFD08A, #CB8118 70%)` | | `TestCard:14` |
| Jody icon `JodyIcon` (png `brand/jody-icon.png`) | sizes 16/18/20/22/24 | brand.jsx:7 |
| Done tick `h-8 w-8 rounded-full bg-[color:var(--ok-soft)] font-bold text-[color:var(--ok)]` | | `Cards.jsx:383` |
| Step number `h-[30px] w-[30px] rounded-full border-[1.5px]` | | `Cards.jsx:285` |
| Checklist box `h-4 w-4 rounded border` (jody filled when done) | | `index.jsx:125` |

### 8.4 Rows

| Row | Classes | Where |
|---|---|---|
| Generic `Row` (title/meta) | `li.px-4.py-2.5` + 14px/12.5px | `parts.jsx:46` |
| Meetings row | `grid-cols-[auto_1fr_auto] gap-3 border-t px-4 py-2.5` | `index.jsx:45` |
| Inbox row | `grid-cols-[36px_1fr_auto] gap-2.5 border-t px-4 py-2.5` | `index.jsx:74` |
| Conn/Teams/Slack row | `grid-cols-[28px_1fr]` (28) or `[36px_1fr]` (Slack) `gap-2.5 border-t px-4 py-2.5` | `ConnCard:244,281`, `SlackCard:252` |
| Files rows | summary `px-4 py-2.5 hover:bg-[color:var(--panel2)]`; compact `h-10 px-4` | `Files.jsx:74,94` |
| TestCard row | `li` radius 16, bg `--panel2`, pad `10 10 10 12` | scoped |
| Borders: `border-t border-[color:var(--pline)]` (with `first:border-t-0` in widgets) or `divide-y divide-[color:var(--pline)]` | | |

### 8.5 Cards and containers

| Atom | Classes | Where |
|---|---|---|
| Task card box (r20) | `Cards.jsx:14` | all result cards |
| Connector card shell (r24) | `ConnCard:419`, `SlackCard:123` | |
| Widget shell (r24) | `WidgetFrame:291` | |
| Brief point card (r14, `shadow-[0_1px_2px_rgb(0_0_0/0.04)]`) | `index.jsx:99` | |
| Files gallery tile (r14) | `Files.jsx:82` | |
| Option / plan step tile (r12, `bg --panel2`) | `Cards.jsx:262,284` | |
| Pill link (r40) | `Cards.jsx:452` | |
| TestCard (r `--rad-card` 28) | scoped | |
| Section frame (r24 dashed) | `Sections:85` | |
| Voice dialog (r20, shadow `0 20px 60px rgba(0,0,0,.25)`) | `VoiceRec:111` | |
| Menu popup (r12 `border-line bg-paper p-1 shadow-pop`) | `WidgetMenu:38` | |

Radius ladder used: 4 (APP badge), 7, 8, 9, 10, 12, 14, 16, 18, 20, 24, 28, 40, full: the cards use three near-identical corners (r20 task, r24 connector/widget, r28 lab card) that the lab look unifies to `--rad-card` (CSS:423).

### 8.6 Progress, checkboxes, menus, headers

| Atom | Classes | Where |
|---|---|---|
| Progress track (widget) `mt-1 h-1.5 rounded-full bg-paper-3` + fill `h-full rounded-full bg-jody` | `index.jsx:173` |
| Progress mini (Linear) `h-[5px] w-10 rounded-full bg-[color:var(--pline)]` + fill `var(--viz-1)` | `ConnCard:343` |
| Countdown bar `h-[3px] bg-[color:var(--acc)]` | `Cards.jsx:113` |
| Waveform bars `w-[3px] rounded-[2px] bg-[color:var(--acc)]` (34 bars in card, 28 in recorder) | `Cards.jsx:494`, `VoiceRec:117` |
| Skeleton bars `.skeleton h-3.5 rounded-md` (78/92/64[/84]) | `WidgetFrame:74`, `ConnCard:469`, `SlackCard:176`; `Cards.jsx:37` uses 4 `h-[84px] rounded-[10px]` tiles |
| Header (widget) 56px/48px, `h3` 15px bold | `WidgetFrame:229-255` |
| Header (connector) `h3 text-[15px]` no explicit weight (Tailwind preflight resets h3 to inherit, so normal weight unless a global rule sets it: unverified) `mx-4 mb-2` | `ConnCard:423` |
| Empty text variants: widget `Empty` (13px ink-3 centred) vs connector `Empty` (13.5px mute, left, bordered) | `parts.jsx:42`, `ConnCard:391` |
| Menu | `WidgetMenu:38` |
| Notice (disconnected/empty/error) | `WidgetFrame:98` |

### 8.7 Color-literal inventory (hard-coded, not tokenized)

`#2F6FED` (calendar tint) `WidgetFrame:33-34`, `Files:14`; `#1E8E3E` (drive/sheet) `WidgetFrame:35`, `Files:14`; `#3BAA5C / #B4B0A8` (status dot); `#0B6FDB` (Jody question bubble, `Cards.jsx:55`); `#E5484D` (recording dot); `#E8A100 #D93025 #7C5CFF #D6336C #0CA678 #555` (Files tints); `#1180FF`, `#b9d8ff`, `#FFD08A`, `#CB8118` (TestCard); `rgba(20,20,19,.35)` overlay; `#1F7A45` section done fallback.

---

## 9. Couplings per component (what must become props/callbacks)

| Component / file | Imports and effects | Kit seam |
|---|---|---|
| `WidgetFrame.jsx` | `../brand.jsx` (GmailLogo, JodyIcon, GoogleButton images `brand/*.png`); `lib/time.js fmtUpdated`; `lib/ui.js useStoreValue, toast`; `lib/camera.js getCam`; `store/board.js checkpoint, updateItem, removeItems, undo`; `host/actions.js refreshing, isGoogle, SOURCE_ASK, signedIn, watchSignedIn`; `board/dragExtras.js makeSnapper`; `../flags.js useFlag('cursors.jody')`; lazy `WidgetMenu`, `tabOps` | props: `title`, `source {name, logo}`, `status`, `updatedAt`, `busy`, `collapsed`, `onToggle`, `onMenu` + menu slot, `tabs`, `onTabClick/Drag`, `onResize(dx,dy,mode)` or resize handles slot, `handlesOn`, `disconnected {missing, copy, onConnect, onSettings, signedIn}`, `onRetry`, `copy.empty/disconnected`, `flat`, `docked`, `fresh` |
| `WidgetMenu.jsx` | `lib/flags.js flag('plan.dockWidgets')`, `lib/ui.js toast`, `store/board.js removeItems/undo`, lazy `focus/panels.js openDetails`, `focus/itemActions.js floatOut/dockTo`, imports `widgetTitle` from WidgetFrame (circular) | `items[]` prop |
| `registry.js` | none (pure React); is portable as-is | |
| `tabStore.js` / `tabOps.js` | `lib/ui.js createStore`; `store/board.js getState, updateItems, checkpoint`; `lib/camera.js toWorld`; `lib/flags.js`; DOM `elementsFromPoint` | model in `lib/tabs.js` is pure; ops are callbacks |
| `host/WidgetView.jsx` | `store/board.js useBoard`; registry; `actions.makeActions`; `lib/tabs.js` | app wiring, not kit |
| `host/actions.js` | `lib/bus.js bus.request/on` (`widget.refresh`, `auth.status`, `auth.signIn`, `auth.grant`, `tool.approve`, event `auth.changed`); `worker/scopes.js SOURCE_SCOPES`; `lib/ui.js toast, openSettings`; `jody/ask.js ask`; dynamic `web/split.js openSplit`; `window.open`; `store/board.js getState` | whole file is app glue; the kit owns `safeUrl` and the `Actions` interface type |
| `renderers/index.jsx` | `registry`, `parts`, `Files`; dynamic `focus/planOps.js addToPlan` and `tasks/addCards.js replyWithJody` (Inbox only) | Inbox gets `onPutOnBoard(thread)`, `onReply(thread)` |
| `renderers/parts.jsx` | `host/actions.js safeUrl, openUrl` | `SafeText` gets `onOpenLink` |
| `renderers/Files.jsx` | `store/board.js updateItem`; `lib/ui.js useStoreValue`; `lib/camera.js toWorld`; `links/LinkViews.jsx ViewSwitch`; `../files.js` (`entriesOf, takeOut, openEntry, addBlobs, filesHover`); DOM `.board-root`, `.jd-panel,[data-docked]`; native drag events | callbacks listed in 1.3 |
| `files.js` | `store/board.js`, `lib/ui.js`, `shared/ids.js newId`, `focus/state.js currentBoard, logEvent`, `media/media.js storeFiles/fileUrl`, `web/split.js` | app |
| `tasks/Cards.jsx` | `store/board.js useBoard, updateItem`; `brand.jsx`; `./SlackCard`, `./ConnCard`; `pages/PageThumb`; `./content.js TEAM`; `./autonomy.js`; `./engine.js * as E` (every button); `links/LinkViews.jsx LinkView`; dynamic `links/og.js`, `links/links.js`, `./addCards.js setLink`, `web/split.js openLink` | each card takes `{it, ...callbacks}`; `E.*` become a `handlers` object; `useBoard(section)` becomes a prop (`aut`) |
| `tasks/Sections.jsx` | `store/board.js` (several), `lib/ui.js selection, useStoreValue, markDragEnd`, `lib/camera.js getCam`, `focus/state.js`, `./autonomy.js` | `SectionFrame` presentational; keep `sectionBounds` |
| `tasks/ConnCard.jsx` | `lib/bus.js` (`conn.status`, `conn.read`, `conn.setKey`, `conn.signIn`, `conn.forget`, `auth.status`, `auth.signIn`, `auth.grant`); `chrome.permissions.request`; `window.open`; `lib/ui.js toast, createStore, useStoreValue`; `store/board.js updateItem`; `brand.jsx GoogleButton`; dynamic `focus/state.js logEvent`, `focus/planOps.js addToPlan`, `tables/linked.js addSheet`; `brand/{source}.png` | see 4.5 |
| `tasks/SlackCard.jsx` | `lib/bus.js` (`slack.status/mentions/connect/disconnect/send`, `bus.stream('ask')`); `chrome.permissions.request`; `lib/ui.js`; `brand.jsx SlackLogo`; dynamic `focus/state.js`, `focus/planOps.js` | see section 5 |
| `tasks/VoiceRec.jsx` | `focus/state.js voiceRec`; browser media APIs; dynamic `./addCards.js addVoiceNote` | section 7 |
| `cursors/TestCard.jsx` | `lib/ui.js useStoreValue`; `lab/labState.js pressed` (CreditCard only); `./cmdIcon.js CMD_D` (FlightCard only); dynamic `lab/LabLayers.jsx toggleFold` (fold buttons) | default card: `onFold(it.id)` callback + data props (rows, counts, labels); CSS is self-contained |
| `engine.js` | board store, `lib/geom`, `lib/camera`, `jody/cursor.js`, `shared/ids`, `focus/state.js`, bus (dynamic), `Sections.sectionBounds`, `content`, `autonomy`, `needs` | app |
| `addCards.js`, `paste.js`, `breakdown.js`, `understand.js` | store/bus/camera/focus state/DOM | app |

CSS/global couplings the kit must supply: the tokens in section 0, `.jd-btn/.jd-mini/.jd-chip/.jd-panel/.skeleton/.anim-*/.gsi-btn` classes, the alvo-kit Tailwind preset (`ink`, `paper`, `line`, `loss`, `gain`, `shadow-card`, `shadow-pop`), the `jody` color, and brand images (`brand/*.png`).

## 10. Open items (not verified)

- `pages/PageThumb.jsx`, `links/LinkViews.jsx LinkView`, `board/Board.jsx CARD_TYPES`, `focus/planOps.js`, `lab/LabLayers.jsx` (beyond `toggleFold`), `cursors/cmdIcon.js` and `src/harness/baked.json` (recipes) were not read; they are out of this scope.
- Which widget recipes ship `ai` output for `kpi/progress/links/table` (see 1.1).
- TestCard screenshots (two widths) were not available; width notes are from CSS.
- Where the TestCard's resting drop shadow is applied (see 6.3).
- Whether legacy `voice` item cards still occur (see 3.2).
- Test files (`registry.test.js`, `actions.test.js`, `safe.test.js`, `content.test.js`, `understand.test.js`) were not read.
