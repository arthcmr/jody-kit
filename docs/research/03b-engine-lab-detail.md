# 03b: Engine and lab detail (gap fill for 03)

Scope: `jody-app/extension/src/newtab/{cursors,lab,jody}` plus `docs/BOARD_LAB.md` and DECISIONS D-75..D-92. Paths below are relative to `extension/src/newtab/` unless stated. Line numbers are from the current working tree. Anything not verified is marked **[unverified]**.

Status of this file: written incrementally. Sections 1 and 3 first, others appended below.

## 0. Files in cursors/ (all 11 plus tests)

| File | Lines | Role |
| :-- | --: | :-- |
| engine.js | 2152 | the whole handles/cursor/selection overlay engine |
| settings.js | 203 | `S` (settings object), zoom-keyed settings (`KP`), `kv()`, keyframes, localStorage `jody.cursors.v1` |
| settings.test.js | 63 | node:test: keyframe blend, draft, pick |
| glyphs.js | 9 | `CUR` map of Figma cursor SVG path data (22 glyphs) |
| index.js | 28 | `startCursors()`, flags `cursors.jody` (default on) / `cursors.lab` (default off) |
| panel.js | 572 | the floating Cursor lab tuning panel |
| presetFile.js | 254 | preset JSON format, README writer, File System Access folder |
| presetFile.test.js | 36 | round-trip tests |
| timeline.js | 218 | zoom keyframe timeline widget used by panel (see section 3) |
| TestCard.jsx | 275 | "3 things need you" test card, state/credit/flight variants |
| addTestCard.js | 18 | adds a `testcard` item centred in view (340x440) |
| cmdIcon.js | 2 | `CMD_D`, the command-key icon path (33x33) |

## 1. cursors/engine.js structural map

Header comment (1-12): D-78. Two cursor render modes: `overlay` (a fixed div `#jc-cur` draws the glyph, page cursor rules point at a 1x1 transparent SVG tagged `#kind`) and `native` (Chrome gets a data-URL cursor image, glow trimmed to 128 px). Runs off the boot path.

### 1.1 Top-level declarations (verified line numbers)

| Lines | Name | Purpose |
| :-- | :-- | :-- |
| 1-12 | header | D-78 description |
| 13-24 | imports | `CUR`; `S, kv`; store `getState, updateItem, updateItems, checkpoint, subscribe`; camera `getCam, onCam, zoomLabel`; `design()`; `selection, editing, tool`; `makeSnapper`; `contentsOf`; lab `lab, labStore, pressed, focusId, anim, LINK_OFF_D, LOCK_D`; splits `findSplit, seamAt, seamOf, groupPatches, groupSnapshot, seamSplit, dockSplit, hasLines`; glue `members, neighbour, allOf, crossPatches`; dragAssist `stopBoxes, stopResize` |
| 25 | `DEG` | pi/180 |
| 30-50 | `KIND` | per-type table (see 1.2) |
| 51-61 | `RADIUS`, `radiusOf(type)` | lab card look radius via `design()` (`radCard`, `radSticky`, `radZone`) when `html[data-cards=lab]`; `grab` is 20 |
| 62 | `A0` (line 61), `RDIR` | corner start angles (se 0, sw 90, nw 180, ne 270); rotate-zone directions (nw 225, ne 315, sw 135, se 45) |
| 63-65 | `HOT`, `BODY`, `GROUP` | hotspots; body-colour path index; colour group per glyph (text/base/arrow) |
| 66-71 | `RZ` | resize cursor per zone per dir mode `both/out/in`: `[glyphId, rot, flip]` |
| 72-73 | `BASE`, `TRANS` | CSS-var cursor kinds; 1x1 transparent SVG |
| 76-93 | `hexA, mixWhite, look, fillOf` | colour helpers |
| 94-127 | `buildGlyph` (exported) | cursor SVG builder; `iconSvg` (128), `groupIconSvg` (130) exported |
| 132-148 | `cache`, `glyph(spec)` | memoised data-URL cursor (cache cleared past 400) |
| 150-187 | `PAGE_CSS` | injected stylesheet (section 1.5) |
| 189-208 | state | `P`, `on`, `raf`, `hover`, `drag`, `hovered`, `H`, `CM`, `curEl`, `ov`, `touched`, `offs`, `onStatus` (exported) |
| 210-213 | `$ rootEl worldOf itemOf` | |
| 216-227 | `kindOfItem` | which handle set an item gets |
| 228-230 | `canRotate, handlesOn, farOut` | |
| 237-296 | `CORNER`, `cornerOfEl`, `offCorner`, `offRect` | real corner read from DOM; selected ring path |
| 297-362 | `geo` | screen geometry |
| 363-398 | `geoDock`, `dockEls`, `dockBelow`, `dockRing`; 399 `DOCK_ZONES` | D-89/D-92 |
| 400-435 | `findDockHover` | |
| 436-447 | `toLocal`, `fromLocal` | |
| 449-450 | `AR`, `TA` | arc radius; trigger areas |
| 453-492 | `isPicture`, `zoneAt` (457), `rotZone` (473) | PURE hit tests |
| 494-586 | `boardReady`, `candidates`, `findHover` (510) | hit-test order |
| 587-617 | `labZone`, `ZONE_T`, `grabKind`, `itemUnder` | |
| 618-709 | `curveAdj`, `zoneSpec`, `geoOfDrag`, `applyVars`, `setZoneCursor`, `drawCursor`, `placeCur` | cursor choice and drawing |
| 712-770 | `halfW, linePath, roundN, sp, arcPath, rr, replay, handleTarget` | PURE path builders |
| 771-792 | `OV` template, `ensureOverlay` | |
| 793-826 | `setBody, clearBodies, markHover` | hover state written to DOM |
| 828-952 | `groupRing, cornerOn, drawCmdSeams (877), drawLockSeam (909)` | |
| 953-1086 | `fitSize, zRef, zoomK, fitK, fitS, selWid, strokeOf, ARf, roomOf, gapAt, behindMask, arcPctFor` | handle scaling rules |
| 1087-1450 | `frame(now)` | per-frame loop, with nested `cornerArc`, `figLook`, `figCorner`, `figSet`, `figStyle` |
| 1451-1480 | `HOLD`, `LASTGREY`, `bezierAt`, `sqEase` | squeeze/hold |
| 1481-1519 | `PREV`, `HELD_KEYS`, `isDarkUI`, `GREY`, `BLUE`, `HANDLE_KEYS`, labStore subscription, `QUIET`, `heldGeo`, `mixHex` | |
| 1520-1553 | `drawZones` | trigger-area debug overlay |
| 1554-1644 | `drawStates` | hover outline/fill, selected rings |
| 1645-1686 | `cursorMagnet` | |
| 1687-1712 | `ZN, TN, setStatus, kick` (exported) | |
| 1713-1741 | `FLOW`, `reflow` | |
| 1742-1787 | `MIN`, `startDrag` | |
| 1788-1993 | `dragMove` | all resize/rotate/split/dock maths and store writes |
| 1994-2023 | `endDrag` | |
| 2024-2085 | `setPointer, onMove, onDown, onOut, onOver, onKey, onBlur` | |
| 2086-2152 | `refreshLook`, `enable` (2094), `disable` (2124), `isOn`, HMR decline | |

Note: other line citations in sections 1.3 to 1.9 were taken from chunk offsets and may be off by up to ~40 lines; use the table above for exact starts.

### 1.2 The KIND table (radius, min size, flags) lines 33-53

sticky r12 rot; doc r20 rot min 260x160; media r20 rot min 160x120; widget r24 min 220x140; testcard r28 rot min 260x300; viz r20 min 360x260; table r16 min 320x200 also `{sized:true}`; web r18 min 300x300 (D-87); conn r24 min 300x160 hSet (D-88); dock r24 min 260x120 (D-89); slack r24 min 300x160 hSet; player r18 min 260x160; linkset r24 zone min 360x200 hSet flow 'links'; area r16 zone min 160x120 contain; frame r24 zone min 320x220 flow 'frame'; calendar r28 zone min 840x620 flow 'calendar'; archive r28 zone min 600x200 wSet hSet flow 'archive'. `MIN` (1775) adds `grab: {160,72}`. Sticky min is aspect-derived (`84*w/h` by 84, line ~1861). Credit cards min 140x56, flight 360x100.

### 1.3 Hit testing order (frame -> `findHover`, lines ~476-560)

1. If `body.dragging` (board's own drag): nothing (`findHover` returns null).
2. `findDockHover()` (D-89/D-92): needs pointer in, not touch, tool 'select'. First seam between vertically stacked docked windows (within `max(7, gap/2+3)` px of the midline, inside overlap minus 4 px) -> zone 's' with `dockSplit`; else zones on docked windows (only inner-edge `e`/`s`/`se` for a left dock, `w`/`s`/`sw` for right; collapsed windows only the first). Returns `undefined` when not over a dock so board hit-testing continues; `null` when over a dock but not on a handle.
3. `boardReady`: pointer in, not touch, no Focus card, tool 'select', board not panning/space-held, no `jd-pen` body class, `handlesOn()` (zoom >= `minz`).
4. If `lab('selPriority')`: selected cards' zones first (skipping the one being edited). Zones `e`/`w` on a sticky are dropped when `lab('stickyPorts')`; side zones dropped on pictures; collapsed cards only keep `e`/`w`.
5. Seams: unless on input/textarea/contenteditable/`.lab-tools`: `findSplit(px,py,frames)` (template section lines) then `seamAt(px,py)` (connected cards). Result `{g, zone, split}`.
6. If target in `.lab-tools`: null.
7. Candidate list: if target is inside a `[data-id]` element only that item; else every `[data-id]` in the world sorted by z-index descending. Each candidate within `hypot(card half-diagonal) + max(O,Oc,Rs+Rr)+4` of the pointer is tested with `zoneAt` in the card's turned local frame; first hit wins (`labZone` converts a zone into a seam zone if a glued neighbour sits on that side).
8. Only if not over any card (`!uEl`): rotate zones (`rotZone`) for `canRotate` cards.

`zoneAt(x,y,r)` (447): corner square of side `C` (keyed `corner`) at each corner; inside a corner box the corner is hit when within `Oc` outside and not deeper than `Ic` inside; otherwise the edge band is `O` outside to `I` inside and the nearest side wins (`d` argmin). `rotZone(x,y,r)` (459): not inside the card; for each corner, distance in `[Rs, Rs+Rr]` and angle within `rotSpread/2` of `RDIR[k]` (angle diff normalised via atan2(sin,cos)).

`itemUnder()` (hover state target, not zone): ignores Focus card, `[data-port]` targets; docked windows -> type 'dock'; else nearest `[data-id]` with `kindOfItem` or (`lab('pressArcs')||lab('grabCursor')`) `grabKind` (everything but ZONE_T types `area frame matrix archive linkset calendar sticker edge section stroke`, locked, or docked).

`kindOfItem(it)` (220-233): null if dying/locked/archived. sticky: only if not a task step (`stepOf`) and `size !== 'small'`. doc: 'doc'. media: not audio. widget: not `pdock`. area locked: null. Any other type in KIND and not `pdock`: itself. Fallback: a glued card gets `'grab'` when `lab('seam')`.

### 1.4 Reading item geometry: DOM + store hybrid

Position and rotation come from the store item (`it.x, it.y, it.rot`); size from the DOM (`el.offsetWidth/Height`, not `it.w/h`), camera from `getCam()` (`x,y,z`). Screen centre = `cam.x + (it.x + w/2 + tx)*z`. Then it layers in DOM-derived transforms: the `.item-body` child's inline `style.scale` and `style.rotate` (hover tilt/scale written by the engine itself, lines 1010-1016 of `setBody`); `getComputedStyle(body).transform` matrix when `data-lifted` (held card shrink/tilt/translate, CSS `html.jd-joining`); computed `scale` for the hold scale; transform-origin correction for connected groups carried together (`--jd-lift-o`); computed transform of the inner "corner node" (sticky tilt). Corner radius and squircle power read from computed styles (`cornerOfEl`). `geo` returns `{id, el, body, it, type, z, w, h, cx, cy, l, r, t, b, R, N, rot, collapsed}` in board-root screen space. `geoDock` uses `getBoundingClientRect` relative to `.board-root`, no zoom or rotation.

Other DOM reads: `roomOf` (every `[data-id]` offset rect + store x/y), `behindMask` (same), `candidates`, `groupRing`, preview loop. `findHover` is run every frame while the pointer is in (no spatial index).

DOM contract the board must provide: `.board-root` > `:scope > .origin-top-left` world > `[data-id]` wrappers each with `> .item-body`; attributes `data-lifted`, `data-held`, `data-docked`, `data-port`, `data-pad`, `data-jc` (written by engine), `data-hov` (written by engine); classes `panning`, `space-held`, `cursor-grab`, `lab-focus`, `lab-tools`, `lab-clip`, `item-sel`; `html[data-cards=lab]`, `html[data-theme=dark]`; body classes `dragging`, `jd-pen`; html classes `jd-joining`, `jd-lab-grab`; CSS vars `--jd-blue`, `--jd-grey`.

### 1.5 Cursor shapes and states

Cursor glyphs are Figma exports in `glyphs.js` (`CUR`, 22 entries, `{vb, sc, p:[[fill,d]...]}`):
- 180:646 arrow (18x19), 180:651 copy (23x22, 7 paths), 180:659 pointing hand (21x22), 180:664 open hand (21x22), 180:669 closed hand/grab (20x19)
- 180:631/636/641 three I-beam text cursors (15x25); `S.text` picks one
- 180:591 ns (17x33), 180:676 ew (33x17), 180:586 nesw (26x26, flipped for nwse via flip=1)
- 180:596 (31x32, unused in RZ) and one-way arrow glyphs 180:601/606/611/616 (corners 17x17), 180:621/626 (edges 20x17)
- 184:701/707/713/731 rotate cursors per quadrant nw/ne/sw/se (13x13, scale 2.425 => ~31.5 px)

Per kind via CSS vars `--jc-arrow, --jc-point, --jc-open, --jc-grab, --jc-copy, --jc-ns, --jc-ew, --jc-nesw, --jc-nwse, --jc-text, --jc-zone`. Zone cursor chosen by `zoneSpec()` (585): `RZ[dir==='both'?'both':S.point][zone]` rotated by card rotation plus `curveAdj` (corner arrows swing up to +-45deg scaled by `sweep/90` as pointer moves around the arc); rotate zone shows the quadrant rotate glyph by pointer position relative to card centre.

How rendered:
- `native` mode: `glyph(spec).url` is a CSS `url("data:image/svg+xml,...") hx hy, auto` set directly on `--jc-*`. No overlay. Glow clipped.
- `overlay` mode (default): CSS vars hold `url(TRANS#kind) 0 0, auto`. `drawCursor` reads `getComputedStyle(target).cursor` regex `#([a-z]+)"?\)` to learn what kind the page asked for, builds the SVG, writes `#jc-cur` innerHTML only when `curKey` changes and sets `transform: translate3d(x-hx, y-hy, 0)`. `#jc-cur`: `position:fixed; z-index:2147483647; pointer-events:none; will-change:transform; opacity 0|1`. Hidden for IFRAME targets, touch pointer, or pointer out of window.
- Special overrides: `.jd-far` (zoom < `minzc`): pointer/text become arrow inside cards; `.jd-copy` (Alt held over an item, not far, no handle hovered): copy glyph; `.jd-holding` (pressed card with `lab('grabCursor')`): grab hand everywhere; `.jd-lab-grab`: open hand over `.cursor-grab`; `space-held`/`panning`: open/closed hand. Reduced motion: **none handled in this file** (`prefers-reduced-motion` is not referenced anywhere in engine.js; verified by reading in full).

Cursor magnet (`cursorMagnet`, 1657): when `S.cmag` and overlay mode, the drawn cursor eases toward the handle line/arc: exponential smoothing `1-exp(-k*dt)` with `k=22` while pulled, `34` free; pull strength `cmagS/100`; settled when within 0.6 px.

### 1.6 Handle visuals (overlay SVG `#jc-ov`, built from the `OV` template at 716)

`#jc-ov`: `position:absolute; inset 0; overflow visible; pointer-events:none; z-index:5600`, appended inside `.board-root`. Children in order: defs (filter `#jc-hglow` blur + alpha slope; radialGradient `#jc-sg` rgb(101,173,255) stops 0 / .9, .35 / .35, .7 / 0 for the spill; clipPath `#jc-clip`; mask `#jc-hmask` white rect minus path `#jc-hmaskp` for "behind other cards"), `#jc-hfill` (hover fill, evenodd), `#jc-sels` (selected rings), `#jc-seams`, `#jc-hline` (hover outline), group `#jc-g` [spill circle, `#jc-zrot`, `#jc-zband`, `#jc-zcuts` (debug), `#jc-harcs` (grey/blue corner arcs), `#jc-prevf*` and `#jc-preva` (live settings preview), `#jc-preva`, `#jc-arc` (hovered corner), `#jc-hl` (hovered edge line)], and `#jc-sarc`.
- Edge handle `#jc-hl`: a `linePath` (lens/rounded bar, flat or tapered via `S.prof`/`taper`) of length `llen` (keyed, default 70) and thickness `thick` (keyed, default 4), fill `var(--jd-blue,#65ADFF)`, enter animation `.hl`: `opacity 0->1 (.12s)`, `transform scale(.4)->none (.2s cubic-bezier(.2,.8,.2,1))`, replayed on zone change by `replay()`.
- Corner arc `#jc-arc` same `.hl` animation. Style set by `figStyle`: either Figma open stroke (`fill none`, stroke BLUE, width `strokeOf`, round caps/joins) or filled `cornerArc` path.
- Edge handle sliding modes (`handleTarget`, 700): `static` (centred), `follow` (clamped to pointer, smoothing k=30), `magnet` (k=12; displacement `lim*(1-1/((a*c)/lim+1))` with `a=max(0,|d|-m*40)`, `c=3-2.6m`, m=`mag/100`).
- Grey corners `#jc-harcs`: fill `--jd-grey #E5E5E5`; `.on` fades `opacity .15s`, off is instant (`transition:none`). Light/dark: GREY() `cColGrey` (#D7D7D7 tuned... see labState) / `cColGreyDark #4A4A4A`; BLUE() `cColHeld #65ADFF` both themes.
- Light: filter `jc-hglow` applied to `hl`/`arc` when `S.hLight==='on'` or `'press'` and pressing (stdDeviation `hGlowR/2`, alpha slope `hGlowOp/100*2.5`).
- Spill `#jc-spill`: radial gradient circle clipped to the card shape (`rr(l,t,r,b,R)`), radius `hSpillR`, opacity `hSpillOp/100` (x1.6 when pressing in 'on' mode), centred on the handle.
- Hover outline `#jc-hline` / fill `#jc-hfill`: see section 2.
- Seam overlays: section 1.8.
- ZONES debug overlay: `#jc-zband` `rgba(17,128,255,.13)`, `#jc-zcuts` `rgba(123,97,255,.16)` evenodd, `#jc-zrot` `rgba(255,140,0,.16)`.

### 1.7 The per-frame loop (`frame`, 977-1415)

Scheduled by `kick()` (rAF, coalesced). `dt = min(50ms, now-last)/1000`. Runs while `drag` is active, while `anim.until` (lab glides), `body.dragging`, magnets/offsets not settled, hold/squeeze animation not at rest (`HOLD.t !== holdTo`), or the settings preview is live (`PREV.until`). Otherwise it idles (event driven: pointer move, key, camera change, store change, selection/editing/tool/pressed/focusId/labStore change). Order each frame:
1. `ensureOverlay`; compute pointer in board-root space.
2. `hover = findHover()` unless dragging. `hg` (hovered/dragged geometry), `z` zone, `pressing`, `split`.
3. Toggle html classes `jd-far`, `jd-holding`, `jd-copy`. `zoneSpec` -> `setZoneCursor` -> `drawCursor`; `cursorMagnet` if enabled.
4. Hover state on the card body: `clearBodies`, `setBody(hovG)` (scale, tilt, filter drop-shadow written to `.item-body` inline), `markHover` sets `data-hov`.
5. Edge-handle: on zone change replay animation; compute `H.off` slide; build `hl` path (split seams centre on the split line, `Lf = min(LINE*fitK, ...)`, gap via `gapAt`).
6. Corner arc `arc` via `figCorner` or `cornerArc`.
7. Hold/squeeze timeline (`HOLD`): `t` advances linearly by `dt/dur` towards 1 (holding) or 0, eased by `sqEase`; colour mix on its own stretch; 'draw' mode for cards with no grey corners.
8. Grey corners `harcs`: decide `arcsG` with many rules (QUIET, greyHover, greyBelow, greyGroup, dock stack, split suppresses, pressing). Build corners per card or group ring.
9. Settings preview paths (`PREV`).
10. `behindMask`, ⌘ seams (`drawCmdSeams` / `drawLockSeam`), light, spill, `drawZones`, `drawStates` (hover outline, selected rings, `data-jc` flags), `setStatus`.
11. `if (again) kick()`.

Timing constants: edge slide k=30 follow / 12 magnet (exp ease); cursor magnet k=22/34; squeeze duration from `lab('sqEase').duration` (tuned 0.2 s) default fallbacks `sqMs` 160 ms; release `sqBackMs` 0; draw-in `drawEase` 0.34 s `[.35,0,.2,1]`; `PREV` window 1500 ms; corner cache 1200 ms; roomCache 150 ms bucket.

### 1.8 Drag engine (writes), lines 1771-2062

Listeners installed only during a drag: `window` `pointermove`, `pointerup`, `pointercancel`, all capture, not passive. Threshold: 2 px (|dx|+|dy|). First move: `checkpoint()` (undo boundary), `body.classList.add('dragging')`, `makeSnapper([id])` (pink guides), `stopBoxes`, per-multi `stopBoxes`, FLOW import, `contentsOf` for `contain` (24 px padding).

Store writes (all `{ record: false }`): `updateItem(id, patch)` and `updateItems(map)` from store/board.js; plus `checkpoint()` once at start; `getState()` reads; `subscribe(kick)` for change notification; end: `import('../store/board.js').then(b => b.updateItems(upd,{record:false}))` for frame cell layouts. Dock resize: `upd.w` (widget) or `upd.dockW` clamp 260..(560 widget | 640), `upd.dockH >= 120`. Rotate: `{rot}` rounded 0.1deg, Shift snaps to 15deg, wrapped to [-180,180). Resize: `{x,y,w,h}` rounded, plus `hSet`, `wSet`, `also` extras, group patches (`groupPatches`, `crossPatches`), multi-select patches. Split: `drag.split.begin/apply/end` (splits.js, section 4). Dynamic imports: `links/links.js relayoutNow`, `templates/frameOps.js resizeFlow, layoutCell`, `templates/calendar.js relayout`, `focus/itemActions.js relayoutArchive`.

Resize maths (pure, 1895-1990): pointer delta rotated into the card frame (`ux,uy` = delta / zoom); aspect keep (stickies, image/video/recording, or Shift on corner) via scale factor `f = max(fx,fy)` clamped `[max(minW/w, minH/h), hi]` with `hi = 1400/h` for stickies else `20000/max(w,h)`; Alt = from centre (multiplier 2, skipped for connected); snapper `size()` adjust (not when turned or Alt; Cmd/Ctrl disables); `contain` limit; `stopResize` (disabled by Cmd/Ctrl); multi-select cascading stop; opposite edge fixed in turned frame (centre recomputed via rotation); rounding.

End: `drag.snapper.end()`, `split.end()`, deferred flow (`setTimeout 0`), remove listeners, swallow the next click with a one-shot capture `click` listener removed after `setTimeout 0`.

### 1.9 Event listeners and lifecycle

`enable()` (2137): kills any previous instance via `window.__jdHandlesOff` and removes `#jc-ov, #jc-cur, style#jd-cursors`; creates `<style id=jd-cursors>`, `<div id=jc-cur aria-hidden>`; sets `jd-cur` on html. Listeners:
- `window pointermove` capture, passive (`onMove`)
- `window pointerdown` capture (`onDown`, not passive: calls `preventDefault` and `stopImmediatePropagation` when over a handle, so board drags never see it)
- `document pointerover` capture; `document mouseout` capture (pointer left window when `!relatedTarget`)
- `window keydown`/`keyup` capture (tracks Meta/Control, Alt/Shift; Space/Meta/Control queue an extra rAF kick)
- `window blur`
- subscriptions: `onCam(kick)`, `subscribe(kick)` (board store), `selection.sub`, `editing.sub`, `tool.sub`, `pressed.sub`, `focusId.sub`, `labStore.sub`.
`disable()` (2188) mirrors all of this, ends any drag, clears bodies, removes html classes `jd-cur jd-ovl jd-zone jd-far jd-copy jd-pad`, `data-jc` attrs, style/cursor/overlay nodes. HMR: `import.meta.hot.decline()`.

Touch/pen: `setPointer` sets `P.touch = pointerType==='touch'`. When touch, `boardReady` is false (no handles), `findDockHover` returns undefined, drawn cursor hidden. The engine has no touch resize path at all (**handles are mouse/pen-only**). Pen: only the body class `jd-pen` (set elsewhere, **[unverified: grep for who sets it]**) disables handles. `onDown` only acts on `button === 0`. No `setPointerCapture`; drags use window capture listeners.

### 1.10 Settings/preset object (`S`, settings.js DEF, lines 9-48) in full

Persisted under localStorage `jody.cursors.v1` (debounced 120 ms), `pick()` keeps only DEF keys. Keyed (zoom keyframed) keys in `KP`. Flags `cursors.jody` default on, `cursors.lab` default off (index.js).

| Key | Default | Meaning / use in engine |
| :-- | :-- | :-- |
| arrowCol / arrowHex / arrowSize | 'black' / '#7B61FF' / 1 | colour (black, blue, or custom hex) and scale of the resize/rotate arrows (group 'arrow') |
| textCol / textHex / textSize | 'black' / '#7B61FF' / 1 | text cursor |
| baseCol / baseHex / baseSize | 'black' / '#7B61FF' / 1 | arrow, hand, grab, copy |
| cGlow, cGlowOp | true, 100 | glow under non-black cursors, % |
| render | 'overlay' | 'overlay' or 'native' |
| dir | 'both' | 'both' two-way arrows, else one-way |
| point | 'out' | one-way arrows point 'out' or 'in' |
| curve | true | corner arrows swing with the pointer around the corner |
| sweep | 90 | swing amount, degrees |
| text | '180:631' | which I-beam |
| mode | 'static' | edge handle: static / follow / magnet |
| mag | 60 | magnet pull % |
| cmag, cmagS | false, 70 | drawn cursor sticks to the handle, strength % |
| prof, taper | 'flat', 35 | line profile flat or taper; end width % |
| hLight, hGlowR, hGlowOp | 'off', 10, 60 | blue glow around handle: off/on/press |
| hSpillMode, hSpillR, hSpillOp | 'off', 140, 35 | light spilling into the card |
| pinch | 2.5 | trackpad pinch speed (consumed via `setPinchSpeed`, not engine) |
| padOn, padX, padY | false, 20, 20 | global card inner padding via `html.jd-pad` and `--jc-pad-x/y` and `[data-pad]` |
| arcPct | 100 | corner arc length % of quarter |
| arcMatch | true | arc radius = card corner radius, else keyed `arcR` |
| hovScaleOn, hovTiltOn, hovTilt, hovShadow, hovArcs | false, false, 1, true, true | hover scale on/off, tilt, drop shadow (only when `data-cards` is not 'lab'), grey arcs |
| hovLine, hovLineCol, hovLineOp, hovLineGap, hovLineW | false, '#65ADFF', 60, 4, 3 | hover outline |
| hovFill, hovFillCol, hovFillOp | false, '#65ADFF', 15 | fill between card and outline |
| selStyle | '1' | '1' ring hugs the card, '2' ring `selGap` away |
| rotSpread | 90 | rotate wedge width, degrees |
| minz, minzc | 35, 35 | real-zoom % below which handles (`minz`) / pointer+text cursors (`minzc`) turn off |
| zones | false | show trigger areas |
| Keyed (KP) | out 16, inn 10, corner 44, cout 16, cinn 10, rotStart 16, rotr 18, llen 70, thick 4, gap 14, hovScale 3, arcR 24, selW 4, selGap 3.5 | edge zone out/in; corner box size; corner out/in; rotate start/depth; line length; thickness; gap to card; hover scale %; arc radius; selected width; selected gap |
| kfEase | 'linear' | 'linear' or 'smooth' (smoothstep) between keyframes |
| kf | null | `[{id,'min'|'one'|'max'|custom,z,v:{KPkeys}}]`; three always exist, min hovScale doubled |

Keyed blend (`blendAt`, 118): log-zoom `u = ln(z/a)/ln(b/a)`, optionally smoothstep; hold beyond ends. `kv(k)` = draft (unsaved edit at current zoom) else blend at `getCam().z`. Zoom bounds from `lib/cameraMath` `minZ/maxZ/fullZ` (flag `canvas.deepZoom`: 0.1..1.35, full = 0.9; else 0.35..2, full 1). `shownZoom(z)` (presetFile): `z>0.9 ? 100z/0.9 : 100*ln(z/0.1)/ln(9)`.

The second settings object `lab` (labState.js) holds the other ~170 keys the engine reads; see section 4.

### 1.11 Portability classification

Pure math (framework-free core candidates): `zoneAt`, `rotZone`, `toLocal/fromLocal`, `offCorner/offRect` (given R,n), `arcPath`, `linePath`, `rr`, `roundN/sp`, `halfW`, `handleTarget`, `curveAdj`, `bezierAt`, `sqEase`, `mixHex/hexA/mixWhite`, `buildGlyph` (string output), `blendAt`/`kv` (given z), `fitSize/zoomK/fitK/fitS/strokeOf/ARf/arcPctFor/gapAt` (given room and cam), the resize solver inside `dragMove` (lines 1895-1990, if extracted), `figCorner` and `cornerArc` (path from geometry + lab values; currently closures inside `frame`), `selWid`.
DOM rendering: `PAGE_CSS`, `OV` overlay, `drawCursor/placeCur`, `drawStates`, `drawZones`, `drawCmdSeams/drawLockSeam`, `setBody/clearBodies/markHover`, `ensureOverlay`.
App coupling (need adapters): store (`getState,updateItem(s),checkpoint,subscribe`), `lib/camera`, `lib/ui` stores (`selection, editing, tool`), `lib/designVars`, `board/dragExtras makeSnapper`, `board/areas contentsOf`, all of `lab/*` (glue, splits, dragAssist, labState), flow imports (links, frameOps, calendar, itemActions), item type taxonomy (`kindOfItem`, `ZONE_T`, `KIND`), DOM contract in 1.4, `flag()`.


## 2. Selected ring, hover look, handle visuals (D-86, D-88, D-89, D-91, D-92 and the Dec 15 log)

### 2.1 Selected ring (engine `drawStates`, lines 1554-1644)

Drawn in the overlay `#jc-sels` as one SVG `<path>` per selected card, in board-root screen space, `fill none`:
- stroke colour `BLUE()` = `lab('cColHeld')` (light, tuned `#65ADFF`) or `lab('cColHeldDark')` (dark, `#65ADFF`); `stroke-linejoin round`.
- stroke width `selWid()` (`lab('selStroke')` if a number else `kv('selW')`, min 0.5): tuned `selStroke` 3 px, screen px, same at every zoom (not scaled by zoom).
- geometry `offRect(g, o)` with `o = (S.selStyle==='2' ? max(0, kv('selGap')) : 0) + sw/2`: the card's own outline pushed outward by `o` along the normal (superellipse corner of radius `g.R` and power `g.N`, 24 segments per corner; N=4 is the CSS squircle every card uses, D-74). Style '1' (default) hugs the card; style '2' is `selGap` (3.5 px) away. Rotated by `rotate(g.rot cx cy)`.
- `g.R` comes from the card's real computed `border-top-left-radius` + `corner-shape` (`cornerOfEl`), times zoom times body scale; falls back to `radiusOf(type)`.
- Skipped while the card is held/lifted (`pressed.id === id`, `data-lifted`, or same glue group as the pressed card): "a selected card you hold shows only its blue corners, not the outline" (BOARD_LAB Dec 15 21:54).
- Skipped while any item is being edited (`editing.get()`).
- A fully selected connected group (`lab('seam')`, not turned, all members selected) gets ONE outline from `groupRing`, not one per card.
- A selected `media` card draws its connector dot over the ring: circle at `(g.r, g.t + max(20z, 20% of height))`, r = 8z, `fill var(--panel,#fff)`, stroke BLUE 2z; inner circle r 3z BLUE.
- The board's own ring (`.item-sel`) is hidden for these cards: `[data-jc] > .item-sel {display:none}` (PAGE_CSS), the engine sets `data-jc` on selected wrappers and removes it when no longer selected. The same attribute is set on docked windows.
- `KIND`-less types: ring also appears on "grab" kinds (any pickable card) when `lab('pressArcs') || lab('grabCursor')` (D-91 / BOARD_LAB "every card gets the same selected ring").

Docked sidebar windows (D-89, lines 1621-1632): ring is a plain `rr(g.l-o, g.t-o, g.r+o, g.b+o, g.R+o)` rounded rect (no squircle power), same colour/width/offset rule, no rotation, no zoom (docked windows do not zoom). `g.R = radiusOf('widget') || 24` (so `design().radCard` when lab card look is on). The ring is drawn on `[data-docked]` elements read via `getBoundingClientRect` relative to `.board-root`.

### 2.2 Hover look

Two layers, both on by default after D-91:
1. Engine-written, per-card body (`setBody`, 793): on the hovered `.item-body` inline `scale` = `1 + min(0.4, kv('hovScale')/100)` when `S.hovScaleOn` (default off), inline `rotate` = `S.hovTilt` deg when `S.hovTiltOn` (default off), `filter: drop-shadow(0 22px 21px rgba(0,0,0,.06))` only when `S.hovShadow` is on AND `data-cards !== 'lab'` (with lab card look on, the design library draws the hover shadow instead). Cleared via `clearBodies` when pointer leaves.
2. CSS (styles.css 525-545, 611, 614-617) driven by `data-hov` (set by `markHover`, but not while on a sizing/rotate/split handle area) and `data-held`:
   - `.item-body` transition: `opacity 200ms ease, scale var(--jd-hold-out,220ms) var(--jd-hold-eout), filter var(--jd-hov-ms,120ms) ease`.
   - rest: no drop shadow when `html.jd-restns` (`restShadowOff`, tuned true).
   - hover: `[data-hov]:not([data-held]) > .item-body { filter: var(--jd-hov-sh); scale: var(--jd-hov-scale,1) }`; `--jd-hov-sh = drop-shadow(hovShX hovShY (hovShBlur/2) rgba(0,0,0,hovShOp/100))` tuned `0 12px 16px rgba(0,0,0,.04)` (hovShBlur 32 /2); `--jd-hov-scale = 1 + hovUp/100` (tuned 0); transition `scale var(--jd-hov-in) var(--jd-hov-ein)` tuned `0.05s cubic-bezier(.09,.85,.33,1.01)`; filter `hovShMs` 0 ms. Disabled by `html.jd-nohov` (`hovShadow` false).
   - held: `[data-held] > .item-body { scale: var(--jd-hold-scale); filter: var(--jd-hold-sh) }`; `--jd-hold-scale = 1 + holdUp/100` (tuned 1.018); in `holdInMs` 150 with curve `holdEaseIn` `[.52,.12,.46,.94]` 0.1 s; out `holdEaseOut` `[.2,.8,.2,1]` 0.22 s; held shadow `drop-shadow(2px 20px 16px rgba(0,0,0,.04))` (`holdShX 2, holdShY 20, holdShBlur 32, holdShOp 4`). Off with `jd-nohs`.
   - hovered card gets `--card-out: 0 0 0 transparent` (the design library's own hover shadow is muted so it does not double), sticky `box-shadow:none`, inner light `::after` hidden on hover/held ("no inner shadow on hover", Dec 15 22:32).
   - z-lift: `body:not(.dragging) .board-root [data-id][data-hov]:not([data-zone]) { z-index: 5300 !important }` so a hovered card's buttons are never covered.
   - joining: `html.jd-joining .board-root [data-lifted] > .item-body { transform: translate(var(--jd-join-x), var(--jd-join-y)) scale(var(--jd-join-s,.96)) rotate(var(--jd-join-r,-3deg)) }` with `joinScale` 0.85, `joinTilt` -1.5 deg, `joinTiltMs` 0 (tuned), `joinSnap` 100%.
   - Optional engine-drawn hover outline `#jc-hline` (`S.hovLine`, default off): `rr` with gap `hovLineGap`(4) * zoom, width `hovLineW`(3) * zoom, colour `hexA(hovLineCol #65ADFF, hovLineOp 60%)`; optional fill `#jc-hfill` between card and outline (`hovFill` off, `#65ADFF` 15%). Both off by default.
3. Hover is suppressed on "zone" kinds (`KIND[type].zone`: linkset, area, frame, calendar, archive; no scale/shadow lift) and when `!handlesOn()` (zoom < `minz`).
4. Cards inside cards (D-86): `design/zoneHover.js` marks innermost `data-zhov` for templates (most of a template takes no pointer); engine `markHover` marks `data-hov` on the wrapper. D-86 text (cards inside cards: subtle outline, a little bigger, turned -0.5 deg) is CSS lines 438-440 (`--in-ou...`, `:hover`) **[exact values truncated in my read, unverified]**.

Grey hover corners (`#jc-harcs`): shown only when `S.hovArcs` and (`handlesOn() || greyLow || greyGrp`) and `lab('greyHover')` or zoom label <= `greyBelow` (60 tuned) or the card belongs to a connected group (`greyGroup` true) and not over a handle area (`onHandle`), not within QUIET (card just released). Tuned grey `#D7D7D7` light (BASE default `#E5E5E5`... tuned `cColGrey` is `#D7D7D7`; CSS fallback is `#E5E5E5`) / `#4A4A4A` dark.

### 2.3 Handle geometry per card kind (corner sets, `figSet` line ~1250)

Corner look 'auto' (tuned): `figSet(r)` picks one of four param sets by card: sticky -> `cGap/cExt/cGapHeld/cExtHeld`; folded (`collapsed`/`labFold`) or short side < `foldShort` 70 board px -> `f*`; short side >= `bigCard` 200 -> `b*`; else `m*`. Tuned values (screen px, hover then held):

| Set | gap | ext (trim) | held gap | held ext | stroke | held stroke | roundness (grey/blue) |
| :-- | --: | --: | --: | --: | --: | --: | :-- |
| big `b*` | 22 | -23.5 | 3 | -5.5 | 4 | 5 | 100/100 |
| mid `m*` | 20 | -24.5 | 0 | -17.5 | 4 | 5 | 100/95 |
| small/folded `f*` | 24.5 | -30 | 1.5 | -28.5 | 4 | 5 | 100/100 |
| sticky `c*` | 26 | -14 | 2.5 | -4.5 | 4 (cWid) | 5 | 100/100 |

Curve is a superellipse corner of size `Lc = R + gap + ext` (clamped by half the short side + 2 gap - sep), 48 points, power n = `roundN(roundness%)` = `2 + (1 - r/100)*8`. Colours: grey `#D7D7D7`, held blue `#65ADFF`. Fit and zoom rules: `handleFit` on, `fitRef` 400, `fitMin` 0.65; `zoomRef` 150%, `zDist` 1 (min 0.3), `zLen` 1 (min 0.2), `zStroke` 0.3 (min 0.5). Held-colour mix over `sqColFrom` 30 to `sqColTo` 100 % of squeeze progress. Squeeze: `sqEase` bezier `[.55,-.35,.3,1.35]` 0.2 s; `sqBackMs` 0 (blue corners vanish at once on release); draw-in `drawEase` `[.35,0,.2,1]` 0.34 s.

Edge handle (blue line `#jc-hl`): length `llen` 70 (keyed), thickness `thick` 4, gap `gap` 14 (from the card, scaled by `fitK`, pulled in by `gapAt`/`roomOf` when another card is within two gaps: sits `roomPct` 5% across the room, never under `roomMin` 3 px), colour `--jd-blue`. Docked windows never use fit/room scaling (`fitSize` returns 1 for `dock`).

Dock specifics (D-89, D-92): handles only on the sidebar's inner edge (width), bottom edge (height) and the corner joining them; collapsed dock windows only the inner edge; a stack of >= 2 windows in a column shows ONE grey-corner ring round the whole stack (`dockRing`, drawn when `greyGroup`), and the line between two stacked windows is a seam (`dockSplit`, min height 120 each, hit band `max(7, gap/2+3)` px). Resize writes `w` (widgets, 260..560) or `dockW` (others, 260..640) and `dockH` (>=120), not `x/y`.

## 3. cursors/panel.js, presetFile.js, timeline.js (user-facing or not?)

**Not user-facing.** `index.js` gates the panel behind flag `cursors.lab` (default off; the `Settings > Updates` switch, D-78). The engine itself is behind `cursors.jody` (default on). So users get the cursor set and handles; they do not get the tuning panel unless they flip the Updates switch. After D-91 the Board lab, Handles and Hover & hold panels open in the Design area only; the Cursor lab panel is still the floating panel from `cursors/panel.js` [it is separate from lab/LabPanel; verified in index.js].

`panel.js` (572 lines): floating panel in a Shadow DOM root (`:host{all:initial}`; `.pn` fixed 316 px wide, z-index 2147483000, radius 18, white card) draggable by title (position in `localStorage jody.cursors.panel.v1`), collapsible. Sections (h2): Presets, Cursors, Resize arrows, Text cursor, Board (trackpad pinch speed), Handle behaviour, Line profile, Zoom keyframes, Card states, Trigger areas (plus Cards padding, Show trigger areas, status line from `onStatus`, Add test card button). Every keyed setting carries a diamond; clicking opens the zoom timeline (`timeline.js`, 560x150 SVG: zoom on a log x-axis, value on y, diamonds draggable; double-click adds a keyframe; Delete removes except min/one/max). Presets: in `localStorage jody.cursors.presets.v1` (`[{name, settings, at, file}]`), Copy settings / Paste settings (text, accepts a preset file or plain settings), and a chosen folder.

`presetFile.js`: preset JSON format `jody-cursor-preset` version 1:
```
{ format, version:1, name, saved, howToRead, changedFromDefault:[keys],
  settings:{non-keyed DEF keys}, zoomKeyframes:[{id, zoom:'100% (100% as Jody shows it)', realZoom, values:{KP keys}}],
  legend:{key:'Group: meaning'} }
```
`toFile`, `fromFile` (also accepts bare settings), `readme()` (writes `cursor-presets/README.md` with the blend formula `t = ln(z/z1)/ln(z2/z1)`, smooth: `t*t*(3-2t)`), `slug`, `LEGEND` (one line per DEF key; the test enforces coverage). File System Access API: `chooseFolder` (`showDirectoryPicker`, handle kept in IndexedDB `jody-cursors/kv`), `savedFolder`, `writePreset`, `readPresets`. Tests: round trip, plain settings, legend coverage, slug.

Kit implication: the preset schema and `LEGEND` are the best existing documentation of the tunable surface; reuse the format (`jody-kit-preset`) with `settings` + `zoomKeyframes` and ship `toFile/fromFile/blendAt` in the pure core. The panel and folder picker should be a separate dev-tools package, not part of the runtime.

## 4. lab/*: state, panels, hints, layers, splits, ports, tabs

### 4.1 labState.js (221 lines)

Storage: `localStorage['jody.boardlab.v1']` (whole object, written on every `setLab`; load only accepts saved keys whose `typeof` matches default). `LAB_DEF = {...BASE, ...TUNED}`: BASE (lines 8-165) has the original lab defaults, `TUNED` (line 168, 198 keys) is Guile's Dec 15 22:41 backup applied in D-91 and overrides every real BASE key I could find (script check: no BASE key outside TUNED besides comment noise). Side effects of `setLab`: toggles `html.jd-lab-grab` (grabCursor) and `jd-lab-space` (spaceHand). Live stores exported: `focusId`, `pressed {id, at}`, `lifted` (Set of ids being dragged), `joinPreview`, `lastInput`, `anim {until}`/`bumpAnim(420)`. Constants: `SNAP_STEP 8`, `LINK_D`, `LOCK_D`, `LINK_OFF_D` (lucide paths).

Effective defaults (TUNED wins). Classification is MY inference from D-91 and what the in-app panels expose; "stable" = shipped behaviour users see, "dev" = tuning knob only reachable in the Design-area lab panels, "experimental" = off by default or declared unfinished.

| Group | Keys and effective defaults | Gates | Class |
| :-- | :-- | :-- | :-- |
| Cursors | spaceHand true, grabCursor true, pressArcs true | Space shows open hand; open/closed hand over cards; blue arcs squeeze on press | stable |
| Select | dropDeselect true, selPriority true, holdNoSel 300 ms, selStroke 3 | no select after drag; selected card's handles win overlaps; long hold does not select; ring width | stable (selStroke dev tuning) |
| Arrange | safeArea true, safe 24, resizeStop true, connect true, friction 40, joinReach 0, joinCardRef 300, joinCardK 0, joinCardMin .5, joinCardMax 2, joinZoomRef 100, joinZoomK 0, joinShow false, boardRoom 75, snap 'free' | 24 board-unit safe distance; resize stops at next card; push 40 screen px to connect; area modifiers; grid snap 8 units optional | stable (reach/K = experimental, neutral) |
| Seams | seam true, splitHandles true | connected-card seam handle and template-section lines use card handles | stable |
| Fold / expand | fold true, foldMinH 220, focusBtn true | fold arrow only on cards >= 220 high; Expand (E) | stable |
| Input | anyPartDrag true, panThrough true, edgePan true, pinchBoost 2.5, showInput true, panel true | drag from anywhere; pan over cards; pinch speed | stable (showInput dev) |
| Handle room/fit | handleRoom true, roomPct 5, roomMin 3, handleFit true, fitRef 400, fitMin .65, zoomRef 150, zDist 1, zDistMin .3, zLen 1, zLenMin .2, zStroke .3, zStrokeMin .5, arcsBehind true | handle scaling | dev tuning, shipped values |
| Corner look | cornerLook 'auto', arc*, bGap.. mGap.. fGap.. cGap.. (table in 2.3), bWid/mWid/fWid/cWid 4 (+Held 5), cStroke 4.5, cStrokeHeld 5, cHeldScale 1.3, cColGrey #D7D7D7, cColGreyDark #4A4A4A, cColHeld/Dark #65ADFF, greyHover false, greyGroup true, greyBelow 60, bigCard 200, foldShort 70, arcLen 74, arcGapAdd 8.5, arcHeldGap 2, arcHeldRad 0, arcHeldPct 100, arcHeldW 1.25 | handle visuals | dev tuning, shipped values |
| Squeeze/draw | sqMs 160, sqBackMs 0, sqCurve 'smooth', sqOver 1.35, sqColFrom 30, sqColTo 100, sqEase, drawEase | press animation (note `sqEase` object wins over sqCurve/sqMs in code) | dev tuning |
| Hover/hold | restShadowOff true, hovShadow true, hovSh*, hovUp 0, hovEase, holdUp 1.8, holdInMs 150 (unused when ease object present), holdOutMs 220, holdEaseIn/Out, holdShadow true, holdSh* | CSS vars (2.2) | dev tuning, shipped |
| Connect preview | joinLook 'figma', joinAnim 'instant', joinEase, joinFrom 16, joinFade true, joinGlow true, joinNear 12, joinFar 28, joinOnTop 'link', joinScale .85, joinTilt -1.5, joinTiltMs 0, joinWash 0, slotRad 28, settleMs 260, joinSnap 100, showZones false, joinMid 64 | connect visuals | dev tuning (showZones debug) |
| Safe area look | safeStyle 'strip', strip* (stripCol #FF9257, stripFill #FFD5A1, ...), glowOn true, glowCol #ffac80, glowOp0 69 -> 100, glowW 8, glowBlur 15, glowLen 95, glowClipR 24, safePad 12, safeRad 28, safeDash 'dashed', safeCol/safeFill #F77C39 | push-against-card strip + glow | dev tuning |
| Guides | guideLook 'figma', guideCol #FFD5A1, guideMark #65ADFF | alignment guides (Shift shows, D-91) | stable |
| Tools | hoverTools false, toolsGap 48 | floating buttons only in selection bar | stable |
| Sticky arrows | stickyPorts true, portGap 14, portMinZoom 70, portCorner 28, portReach 22, portDot 9, arrowW 2, arrowHead 11, arrowCol #adadad (note: StickyPorts uses `--jd-blue`, not `arrowCol`) | arrows from stickies | **conflict**, see 4.6 |
| Tabs | tabsOn **false** | drop in the middle makes tabs | experimental, disabled (4.7) |

(Counting: BASE lists about 228 identifier-like tokens including comment noise; the real count of settings is the 198 TUNED keys plus a few BASE-only dev keys, **exact count unverified**.)

### 4.2 LabPanel.jsx and dialpanel.js

`dialpanel.js` (589 lines): the "DialPanel" dependency-free live-parameter panel from Guile's dial-panel skill, copied unchanged plus one ES export. API `DialPanel.create(name, config, {onChange,onAction,bindCSS,theme,persist,format})`, controls: slider, toggle, segmented, select, text, color (hex + alpha), pad, easing curve graph (cubic-bezier, spring helpers `springSolve`, `css`), action buttons, folders. Dark glass panel, 272 px wide, top-right, z 2147483000. Dev tool.
`LabPanel.jsx` (539 lines): builds `CONFIG` for "Board lab" (folders: Cursors and holding, Selecting, Handles, Arranging, Sticky arrows, Safe area look, Connect area, Connect preview, Alignment guides, Components, Moving around, Backup, Test), `HCONFIG` "Handles" (left column 12/72, folders All cards, Zooming out, Big/Mid/Small/Sticky card), `GCONFIG` "Hover & hold" (left 296/72; Holding a card, Corners: grey to blue, Hovering a card). Mirrors values to `setLab`. Backup actions (`jody.boardlab.backup`, downloads JSON of keys `jody.boardlab.v1, jody.cursors.v1, jody.cursors.presets.v1, jody.cursors.panel.v1, jody.design.presets.v1, jody.design.panel, jody.prefs, jody.chatui.v1`). Test-card buttons add cards. Mounted only when `mode==='design'` (App.jsx:85-95, wrapped in `Safe` and lazy). Pure dev/design tool; not for end users.

### 4.3 labHints.js (608 lines)

Hover pictures for the lab panel. `HINTS` has 123 entries (`key: {t: text, pics}`), `ICONS` (line 412: a group icon per folder), `CSS` (line 435), `decorate(panel, config, {reset,isDefault,sub})` (line 473) that: adds group icons (`.lab-ficon`), per-row reset arrows (`.lab-rst`, row class `lab-dirty` when differing from default), a fold-all/open-all header button, and a hover card to the side of the panel with looping SMIL animation (pairs "Without/With", or a wide scene for sliders). Scenes are inline SVG built from a small drawing kit (cards, arcs, pills, crosses, `T = 2.8 s` loops, 120x84 or 252x84 viewBox, colours `#65ADFF`, `#1180FF`, `#CFCFCF`, `#1d1d1d`, `#FFD5A1`). Trigger: pointer hover on a setting row in the dev panel. Visual: floating tooltip card. Not part of the runtime board. **I did not read every scene body; the full list of the 123 keys is `grep "^  [a-zA-Z0-9]*: {" labHints.js`.**

### 4.4 LabLayers.jsx (755 lines), every layer

All coordinates are in board (world) units inside the world transform unless noted; z-indices as in the source.
1. `JoinPreview` (line 42): drives html vars `--jd-join-s/r/t/x/y`, class `jd-joining`, and `applyParting` for inserts. Renders, by state:
   - `pv.pressing` (pushing a card's safe room): strip mode (`safeStyle !== 'outline'`): glow bars inside both cards' facing edges (`gz = 5702 + order.length`, `glowCol`, blur `glowBlur`px, width `glowW`, length `glowLen`% of the strip; opacity lerp `glowOp0`->`glowOp` by push k); a dashed SVG strip only while Shift is held (z 5400; stroke `stripCol` mixed to `stripOp0`->`stripOp`% , fill `stripFill`; dash `stripDash/stripGap` / zoom; radius `stripRad`; height `stripH0`=23% of the shared edge, fixed). Outline mode: dashed or solid rounded rect `safePad` out, radius `safeRad+pad`, behind the card.
   - `pv.mid` (tabs): blue 2.5/z border rect + "lab-ftab" preview row; unreachable now since `tabsOn` false.
   - `pv.insert`: `InsertSlot` (line 247): dashed blue slot `rgba(57,126,247,.45)` 2.5/z border, radius `slotRad` 28, gradient fill, plus a 32x24/z `#65ADFF` pill with link icon at its top centre (z 99000).
   - `look==='figma'` boxes: `JoinFigma` (line 281): the slot behind every card (z 0): border 2/z dashed `rgba(57,126,247,.35)`, gradient `rgba(57,146,247,.10)->(.01)` + `rgba(157,203,255,.05)`, corner radii `[near,far,far,near]` rotated by side (12/28); optional expand animation `clipPath inset()` from `joinFrom`% with `joinEase` bezier `[.26,1.17,.42,1.08]` 0.66 s and opacity fade, but tuned `joinAnim` is 'instant'; glow inside the target card (z 5440, `rgba(101,173,255,.3)` blur 37px, 66 wide bar, 13 inside, radius 60); seam line 4/z `#65ADFF` radius 10 and a 30x22 (or 22x30) pill, radius 10/z, with the link icon 14/z (rotated 90deg for horizontal seams), z `zl` = 99000 (`joinOnTop:'link'`, tuned) else 5450.
   - classic: `.lab-ghost` boxes (z 5400) and `.lab-seam`.
2. `JoinZones` (line 380, debug, `showZones`): polygons per side coloured Right `#65ADFF`, Left `#7B61FF`, Top `#16A34A`, Bottom `#F59E0B`, middle box `#E11D48`, black dot at the held card's middle; uses the pure `clip()` half-plane polygon clipper (lines 355-369).
3. `TabRow` (line 490): folder-tab row on a card with `tabg`; unused while tabs are off.
4. Fold/expand tools: `toggleFold` (line 520, `labFold` on a row together, `bumpAnim`, relayout of columns), `ItemTools` (hover buttons `.lab-tools`: disconnect, Expand, fold; 28 px round white buttons, icons 15 px; hidden unless `jd-hovtools` or selected), `LabBarButtons` (same three in the selection bar, 28x28 rounded-lg), `canFoldItem`, `NO_FOLD = {sticky,image,media,link,voice,pagethumb,sticker,widget}`, `NO_TOOLS = {sticker,edge,section,stroke,matrix,archive,text}`, `ZONE = {frame,linkset,area,calendar}` (Focus flies the camera to these instead of isolating; `BAR_OWN = {sticky, area}` keep buttons over the card).
5. CSS var writer `put()` (line ~540) writes `--jd-tools-gap`, `--jd-hold-*`, `--jd-hov-*`, `--jd-grey-l/d`, `--jd-blue-l/d`, `jd-hovtools/jd-nohs/jd-restns/jd-nohov` classes; also a `jd-far` toggler by camera zoom vs `CUR.minz` (module-level, guarded by `window.__jdFarOn`).
6. Focus: `openFocus`, `closeFocus`, E key listener (module-level, `window.__jdFocusKey`), `FocusLayer({Item, root})` portal `.lab-focus` with bar "Expand" + "Exit Esc", stage sized by ResizeObserver, renders the board's real `Item` with `focusBox`.
Exports `FOLD_H`.

### 4.5 splits.js (382 lines): split and seam resize algorithm

Common interface of a split: `{kind:'seam'|'frame', ax:'x'|'y', id, other?, locate() -> {at,a,b} screen coords of the line, begin(minFn), apply(dx, dy, lock?), end()}`; engine passes board-unit deltas (screen delta / zoom).
- `seamSplit(aId,bId,ax)` (line 140): between connected A (left/top) and B. `begin`: snapshot A, B, mins `min(o)` (engine `MIN[KIND[type]] || {200,120}`), and `past` cards. `apply` free: `d = clamp(dx, minA.w - A.w, B.w - minB.w)`; writes `A.w += d`, `B.x += d, B.w -= d` (rounded). Column: same with heights and `hSet` for conn/slack; abort if A or B folded (`labFold`). With `lock` (Cmd/Ctrl): B keeps size, moves by `d = max(dx, minA.w - A.w)` and pushes every card past it; then `crossPatches` keeps the card across at the group's length. All via one `updateItems(upd, {record:false})` per move.
- `crossSplit(g, crossId)` (line 205): seam between a row/column and the card across it; sizes all main cards one way and the cross card the other; lock keeps the cross card's size.
- `frameSplit(frId,ax,i)` (line 55): template section lines. `frameLines(fr)` computes lines from `colFr/rowFr` fractions with `PAD=12`, `GAP=12`, `HEAD`. `apply` moves fraction `d/total` between neighbours clamped `[lo - a[i], a[i+1] - lo]` where `lo = sectionMin(ax,total) = min(.45, max(.06, (MIN_W|MIN_H + 12)/total))` (D-92), writes `colW` or `rowH` arrays (4 decimals), then a flow step; `end` lays out cells.
- `dockSplit` (line 112): stacked docked windows, screen px, min 120 each, writes `dockH` on both.
- `findSplit(px,py,frames)` (hit test, only with `lab('splitHandles')`, tolerance 8 px, along > a+4 and < b-4), `seamAt(px,py)` (tolerance `max(7, JOIN_GAP*z/2+3)`, `JOIN_GAP = 8`), `seamOf(id, zone)` (converts a card zone into the seam zone when a glued neighbour exists, strips the seam side from corner zones), `groupPatches(id, upd, k0, ks)` (outer-edge resize of a row shares height/y, column shares width/x), `groupSnapshot`, `hasLines`.
Tests (`splits.test.js`, 12 lines, 1 test): only `sectionMin` is tested (values for 1200, 600, 100000, 200). The seam, cross and frame solvers have NO tests; they read store/camera so tests need fakes. `glue.js`/`glueBase.js` constants: `JOIN_GAP 8`, `FOLD_H 52`, `FOLD_H_JODY 72`, `MIN_W 160`, `MIN_H 72`.

### 4.6 StickyPorts.jsx (162 lines)

One blue dot appears when the pointer is outside a sticky's left or right side: `spotAt(p)`: rotation within +-2 degrees only, not task steps, not in tab, x within `portReach` 22/z outside or 8/z inside the side, y clear of corners by `max(14/z, portCorner 28/z)`. Dot: `portDot` 9/z diameter circle `--jd-blue`, 1.5/z white border, shadow `0 1/z 4/z rgba(0,0,0,.15)`, centred `portGap` 14/z off the side at the pointer's height, hit area `max(dot, 26/z)`, `cursor: crosshair`, `data-port` (engine ignores presses on `[data-port]`), z 5450. No dots below zoom label `portMinZoom` 70 or while editing. Drag (>4 px) pulls a curved arrow (`arrowCurve`, `arrowHead(.., arrowHead 11)`, width `arrowW` 2, stroke `--jd-blue`, round caps; the target card gets a 2/z outline radius 16, z 5440): release on a card creates an `edge` item `{from, fs:'e'|'w', fa (0..1 along side), to, ts: facing(...)}`, on empty board `{tx,ty}`; wrapped in one `checkpoint()`. The sticky's left/right zones are removed from the engine when `lab('stickyPorts')` (engine lines ~540 and ~555).
**Conflict, flagged:** D-91 says the sticky dots "stay in the lab" but `Board.jsx:1230` renders `<StickyPorts />` for canvas boards and `stickyPorts` is true in `TUNED`; so in the current tree the arrows are on everywhere the Board renders. Verify before the kit decides.

### 4.7 cardTabs.js (121 lines): disabled tabs

Data model: items carry `tabg` (group id), `tabi` (order), `tabOn` (the showing one); max 2 tabs (`MAX_TABS`); only the showing card is drawn, others are hidden (`hidTab` in Board.jsx) and occupy the same box. API: `tabMembers`, `isHiddenTab`, `canTab(ids,target)` (one card, neither glued, not same group), `makeTabs(dragId,targetId)`, `showTab`, `takeOut`, `watchTabs(subscribe)`, `tabTitle`. Disabled because `tabsOn: false` in TUNED (Guile's Dec 15 backup) and D-91 explicitly: "tabs inside a card... stay in the lab". `dragAssist.js:143` only offers tabs when `lab('tabsOn')`. `TabRow` is exported but I found no caller outside LabLayers itself, and `watchTabs` has no caller **[unverified: grep found none]**. The reason it is "disabled" is not stated beyond "stays in the lab"; BOARD_LAB says the Show areas middle box is "for dropping two cards into one card with tabs, which is not built yet". Kit: do not extract.


## 5. jody/** (7 files, 7 incl. test) and the Jody AI cursor

Files: `cursor.js` (271), `player.js` (73), `events.js` (29), `ask.js` (82), `answer.js` (19), `speech.js` (67), `jody.test.js` (68). The visible cursor component is NOT in this folder: it is `overlays/Overlays.jsx` `JodyCursor` (line 84), styles in `styles.css` 195-202, 255-275.

### 5.1 cursor.js: the physics (`CursorEngine`, singleton `cursor`)

World-space position `pos`, rendered through `toScreen(pos, getCam())` so the cursor sits on the board and pans/zooms with it (not a screen-space overlay). rAF loop writes `el.style.transform = translate3d(...)` directly, no React per frame.
- Spring toward `aim`: `K = 150`, `D = 20.5` (underdamped, "settles like a hand"); semi-implicit Euler: `vel += (K*(aim-pos) - D*vel)*dt; pos += vel*dt`; `dt = min(0.034, elapsed)`.
- Path: `moveTo(pt, {duration, curve = 0.2, speed = 1})` builds a cubic bezier from `pos` with control points at 0.3 and 0.72 of the way, offset normal to the line by `b1 = dist*curve*rand(.5,1.1)*side` and `b2` (75% same side, 25% an S-curve: `-b1*rand(.3,.6)`), start direction biased by current momentum (`mom = min(dist*.25, speed*.12)`); a fading sine wobble perpendicular to the path (`wob = min(dist*.025, 7)*rand(.4,1)`, frequency 0.8-1.6, random phase); duration `clamp((380 + sqrt(dist)*38)/speed, 420, 1700)` ms; easing `easeReach(t) = minJerk(t^0.8)` (minimum jerk `t^3(10-15t+6t^2)`, skewed so landing is longer than launch); `curve === 0` uses smoothstep and no wobble. A watchdog timer (`dur + 900`) resolves the promise and snaps if rAF is paused (background tab). A new `moveTo` resolves the previous promise.
- Tilt: smoothed acceleration (`f = 1 - exp(-12 dt)`), lateral acceleration `lat`, `target = clamp(clamp(lat*.007,-9,9) + clamp(vx*.005,-5,5), -11, 11)` degrees, eased with rate 7; applied as `rotate()` to `.jody-rot` only (pivot at the tip, label stays level).
- Breathing jitter in screen px: `jx = sin(1.7t)*.9 + sin(3.1t+1.3)*.5`, `jy = cos(1.3t)*.9 + sin(2.6t+.4)*.5`.
- Idle behaviour when not busy, not holding, enabled: wander near `anchor` (`r = rand(6,30)`, speed .4-.6, curve .25, pauses 1.6-3 s or 40% of time 3.2-5.2 s "reading"); every 12-20 s an `idleProvider()` may return `{pt, status}` to drift elsewhere (nothing sets `idleProvider` in the app: it is always null **[verified by grep]**); `setFocus(pt)` hovers within 2-7 px of a spot (no caller found).
- Visibility: hidden for the first `HIDE_MS = 2000` ms of a tab (`ready()` promise resolves when visible), `setEnabled(on)` from pref `showCursor`.
- `click()`: adds class `pressed` on the element (arrow scales .84 over 140 ms, `cubic-bezier(.3,.7,.4,1.4)`), spawns `.jody-ripple` at screen pos for 600 ms, waits 150 ms then 90 ms.
- `begin(status)` / `end()` reference-counted `busy`; `status(text)`; `greet()` (shows "I'm here, go ahead." for 2600 ms, holds position).
- `useCursorUI()` external store `{visible, status:'Getting my bearings', active, greet, hidden}` for the React label.

### 5.2 Visuals (`JodyCursor`, Overlays.jsx 84-135; CSS)

Layer `fixed inset-0 z-[55] pointer-events-none`. Inner `.jody-cursor` absolute, opacity 0/1 with 700 ms transition, enter keyframes `cursor-in 800ms ease`: `opacity 0->1, blur 6px->0`. Arrow: inline SVG 25x26, viewBox `-8 -8 136 141` (a purple arrow path, fill not read here), `drop-shadow(0 3px 5px rgba(84,56,214,.35))`, wrapped in `.jody-rot` with origin 2px 2px. A 24x24 invisible `<button aria-label="Jody">` hit area (click: `cursor.greet()` and `dock.focus()`). Active label (while `busy`): pill at `left 22px, top 26px`, `rounded-[10px] bg-[#1C1C1C] px-3 py-1.5 text-[14px] font-semibold text-white`, ring `0 0 0 2px var(--canvas)`, content `<JodyIcon 16>` + bold "Jody" + status in `#C9C9C9` medium; fade-up animation. Idle hover bubble: above the cursor, `rounded-xl bg-ink text-paper text-[12px] font-medium shadow-pop`, "Now: {status}" (or greeting). Ripple: 46 px circle, 2 px border `rgb(var(--jody)/.7)`, bg `/.12`, animation `click-ripple 560ms ease-out` (scale .2->1, opacity .55->0). Reduced motion: styles.css 255-259 sets all animation/transition durations to 1 ms and `.jody-cursor {transition:none}`, but the JS spring still runs (it is rAF-driven; **no reduced-motion check in cursor.js**).

### 5.3 How it is driven (not a script: three sources)

1. Data-change feed (`player.js`): `playExternal(result, getItems)` for every external store change; plays only if `result.kind` is put/patch, `record.by === 'jody'` and `born`/`anim` within 6000 ms (`FRESH_MS`), the target point is on screen (20 px margin, 90 px bottom), at most 4 queued (`pending >= 4` drops). Target: record centre (`x + w/2, y + h/2`; widgets 12% down; stickers on their parent + 15). Sequence: new item -> `moveTo(near target +-5)` then `click()`; moved item -> go to its previous centre, `click()`, then `moveTo(to, {duration:820, curve:0})` (a straight drag), then `wait(250)`. Status label "Adding to your board" / "Moving things". Serial queue (promise chain).
2. Bus run events (`events.js`): `run.progress` -> `cursor.begin(label)` first time then `cursor.status(label)` (label trimmed to 44 chars, default "Working on it"); `run.done` -> `cursor.end()`.
3. Direct choreography: `tasks/engine.js` (reads a note: moveTo, click, status "Reading the notes around it", etc.), `ask.js` (`begin('Thinking')`, `end()` in finally), Onboarding, Dock (`status('Listening')`).
`ask.js`: `ask(text,{source:'dock'|'chat'|'item'|'page', context})`; streams `bus.stream('ask', ...)` chunks into a bubble (`say`, `updateBubble`), keeps the chat (`chat/chats.js`), adds brain context (`board/areas.brainContext`), friendly error mapping `friendlyError` (never shows raw error text); `answer.js`: `answerQuestion(stickerId, answer)` updates a question sticker and asks Jody with the answer; `speech.js`: `listen({onInterim,onDone,onFail,maxMs=14000,lang})` Web Speech API wrapper with 1.6 s silence stop. Tests: friendly errors, ask streaming, failure bubble, output fallback, `shouldPlay` freshness, `targetPoint`.

### 5.4 Kit API proposal

Extract only `cursor.js` physics + `player.js` target/queue logic + the `JodyCursor` visuals; drop `ask/answer/speech/events` (app coupling: bus, chats, chat UI). Proposed:
```
<AgentCursor ref cam={{x,y,z}|getCam} label status visible theme? reducedMotion? />
handle: moveTo(pt,{duration,curve,speed}): Promise; click(): Promise; hold(ms); say(text) / status(text);
        begin(status)/end(); greet(); wander({anchor}) ; setFocus(pt); setEnabled(bool); ready(): Promise;
        playMove({from,to,dragged}) (the player's visit) ; type(text) is NOT in the current code (new API, would need a design)
props for constants: spring {K:150,D:20.5}, jitter, tilt limits, hideMs 2000, label colours.
```
Gaps to fix when extracting: `Math.random` use makes motion non-deterministic (inject an RNG for tests), no reduced-motion path, the world->screen mapping depends on `getCam/toScreen/toWorld`, and the module-level singleton must become an instance per `<AgentCursor>`.

## 6. BOARD_LAB.md and decisions D-75..D-92

### 6.1 BOARD_LAB.md summary

A change log (189 lines) of the Dec 10 to Dec 18 board lab, kept as history after D-91 moved it into the app. Numbered items 1-12 (Dec 10): 1 panel; 2 Space = open hand; 3 grab cursors and held arcs; 4 dragged card is not selected on drop; 5 safe area 24 units; 6 push-through connect with friction 36 (later tuned 40), glide; 7 seam handle sizes both connected cards; 8 selected card's handles win; 9 template section lines use card handles; 10 fold arrow; 11 Focus (renamed Expand, E); 12 grid snap (8 units). Plus: drag from anywhere, pan over cards, pinch boost 2.5. Dec 15 rounds: room-aware handles, handle fit, Figma connect preview, guides, test cards, DialPanel, tabs (built then disabled), ring/curve work, Hover & hold panel, corner sets, grey-to-blue squeeze, zoom-out rules, sticky arrows, safe strip and glow, group handling (cross cards, group ring, ⌘ lock), insert-between, backup, board size 75%, unlink gap. Dec 17: glow z fix. Dec 18 (D-92): dock/templates behave like connected cards.
Settled vs open (BOARD_LAB header and D-91): SETTLED, shipped with Guile's Dec 15 22:41 tuning: hover look, grey corners rule, press look, guides on Shift, sticky bar, 40% min zoom, board size 75%, Expand on E, connect/seam/fold behaviours, ⌥-click picks one card of a group, resizing several = one undo. LEFT OUT / OPEN: tabs inside a card ("not built yet"), the test-card buttons, and sticky dots (but see conflict 4.6), "Dec 15 Notes for porting" items that were later reverted (selected cards pushing each other: reverted; grey corners over controls: reverted; corners next to close card: reverted; several earlier saved defaults dropped on load).
Contradictions inside the doc: Big-card threshold `bigCard` is stated as 300, then 120, then 200 at different times (final: 200 in TUNED); held blue is `#3A92F7` in early notes, `#65ADFF` later; grey `#D7D7D7` -> `#E5E5E5` -> `#D7D7D7` (TUNED). Treat `labState.js` TUNED as the source of truth, not the doc.

### 6.2 D-75..D-92 (all Guile, PT)

| ID | Date | Decision | Kit meaning |
| :-- | :-- | :-- | :-- |
| D-75 | 12-07 | Error boundaries: per item (dashed placeholder with Try again / Remove), per chrome part, one app-level Reload screen; old-build chunk failures reload once per 20 s; crash log `jody.crash.v1` last 20, no content | Kit components should export an item-level error boundary slot; no kit impact on engine |
| D-76 | 12-07 | Google scopes asked one widget at a time; sign-in asks identity only; backup to Drive its own switch (drive.appdata, drive.file) | Out of scope (app auth) |
| D-77 | 12-07 | Slack card photos and Important ranking (rules, no model; score >= 3, 7 days, answered detection) | Out of scope |
| D-78 | 12-07 | Jody cursors, edge handles and Cursor lab on the real board: Figma glyphs, overlay vs native render, engine with window capture listeners and one SVG overlay, zoom keyframes (min, 100%, max + added; log-zoom blend), settings in `jody.cursors.v1`, presets; rotation real on sticky/doc/file/test card only, Shift 15 degrees; cursor chunk 34 KB gz | Core of the kit; DEF/KP/keyframes/CUR glyphs are the settings schema and assets |
| D-79 | 12-07 | Zoom timeline per setting; presets as files in `cursor-presets/` (format `jody-cursor-preset` v1, README, File System Access); fixes (resize does not select; guides work while resizing; Shift keeps proportion; `arcR`/`arcMatch`; test card; same padding `padOn/padX/padY` via `data-pad`; selected outline `selW/selGap`; Links handles, min 360x200, `hSet`) | Preset format + padding hook are kit-level |
| D-80 | 12-07 | Import table -> table card + visual card with deterministic profile (`tables/profile.js`), model picks 2-4 numbers, charts per dataviz method | Out of scope (app feature) |
| D-81 | 12-07 | Plan: Linear/GitHub/Notion/Docs/Sheets widgets; pages My/Global/Shared; live sync | Out of scope |
| D-82 | 12-07 | Drag any part of a card (6 px threshold on `data-nodrag`); trackpad pan continues over cards (220 ms gap), pinch = ctrl-wheel without Control key, 2.5x; edge handles on all resizable kinds (one `KIND` table); only sticky/doc/file/test card rotate; `selW/selGap` keyed per zoom keyframe (default 4 and 3.5) | `KIND` table, pinch constants, drag-anywhere rule belong in kit board interaction |
| D-83 | 12-07 | Connector widgets (`conn` type) for Linear, GitHub, Notion, Docs, Sheets with pasted keys | Out of scope; kit needs only the `conn` KIND entry (r24, min 300x160, hSet) |
| D-84 | 12-07 | Lab card look across the board (tokens `--rad-card 28, --rad-small 20, --rad-zone 32, --rad-sticky 16, --rad-chrome 20, --rad-pop 18, --card-pad 20, --card-in`), switch `look.labCards` (`data-cards='lab'`) | Kit design tokens; handle radii follow the look |
| D-85 | 12-07 | Planning pages (My/Global/Shared), e2e encrypted, live push 400 ms / pull 3 s | Out of scope |
| D-86 | 12-08 | Design area (third mode `design`), design library vars (`jody.design.v1`), rest/hover states table, cards inside cards hover (outline, bigger, -0.5 deg), link hint, `data-hov` | Hover/state tokens; kit must provide `data-hov`/`data-card` conventions |
| D-87 | 12-08 | Web windows with device sizes; templates white, resize from new handles only | Out of scope except `web` KIND r18 min 300x300 |
| D-88 | 12-08 | Conn and Slack cards get handles, selected ring and hover from the lab; height you set sticks (`hSet`) | `conn`/`slack` KIND entries |
| D-89 | 12-08 | Docked windows use the same handles (`[data-docked]`, kind `dock`, screen px) | dock geometry path in the kit |
| D-90 | 12-09 | Teams widget with Microsoft OAuth (PKCE, no secret, Origin header removed by DNR) | Out of scope |
| D-91 | 12-16 | Board lab into the app with Guile's Dec 15 22:41 tuning as defaults; conflicts decided: lab hover look, grey corners off except <= 60% zoom and groups, press lifts 1.8%, guides only on Shift, sticky bar, min zoom 40%, flat Jody card, board size 75%, ⌥-click picks one of a group, panels only in Design area, Expand on E, connections stay local, undo = one step for multi-resize/connect/unlink/fold; tabs, test-card buttons and sticky dots stay in the lab; main chunk +6.5 KB gz | Defines which lab behaviours are shipped |
| D-92 | 12-18 | Dock and templates size like connected cards: connect preview for docking, one grey-corner ring per dock stack, dock seam (min 120), template `sectionMin`, corners round a template with lines | Dock stack ring, `sectionMin` pure function, `hasLines` |

Settled vs open (from D-91 and D-92): settled = everything shipped by D-91 incl. TUNED values; still open per decisions text: D-76 (full Drive vs picker), D-84 "Guile tunes the values then they become defaults" (resolved by D-91), D-86 "a saved preset becomes the built-in look" (unclear whether done **[unverified]**), D-85 realtime push later. For the kit: the lab behaviours of tabs and (arguably) sticky arrows are the open ones.

## 7. Proposed decomposition of engine.js into kit modules

Principle: a framework-free `@jody/handles-core` of pure functions plus an `Overlay` renderer plus a `settings` schema, with the board supplying an adapter. Risk = likelihood of visual regression when moved.

| Module | Contents (current lines) | Notes / risk |
| :-- | :-- | :-- |
| `settings/schema` | `DEF`, `KP`, `LEGEND`, `pick`, `blendAt`, `kv(k, zoom)`, keyframe ops, `toFile/fromFile/readme/slug` (settings.js, presetFile.js) | Make `zoom` an argument instead of reading `getCam()`; `S` becomes a store object. Low risk (already tested). Also merge the lab store keys into one typed schema. |
| `core/geometry` | `toLocal/fromLocal`, `zoneAt`, `rotZone`, `isPicture`, `A0/RDIR`, `offCorner/offRect`, `rr`, `linePath`, `arcPath`, `roundN`, `bezierAt`, `sqEase`, `handleTarget`, `curveAdj`, `cursorMagnet` step | Pure; parameterise by explicit `{TA, S, lab}` config instead of globals. Low risk. |
| `core/scaling` | `fitSize/zoomK/fitK/fitS/strokeOf/ARf/arcPctFor/gapAt` (take `room`) | Pure after removing `getCam()`. `roomOf`/`behindMask` split into a pure rect math function and a DOM reader. Medium. |
| `core/figCorner` | `figCorner`, `figSet`, `cornerArc` (currently closures in `frame` at ~1200-1300) | Biggest hidden coupling: closures capture `lab()` and `getCam()`; move out and pass a `look` object. Medium-high; golden tests are essential. |
| `core/resize` | the solver inside `dragMove` (1895-1990): rotated delta, aspect lock, min sizes, snapper, contain, stops, multi-select cascade, centre recompute | Pure with injected `snapper`, `stop`, `contain`. Medium-high (many branches). |
| `core/splits` | `seamSplit`, `crossSplit`, `frameSplit`, `dockSplit`, `groupPatches`, `sectionMin`, `seamOf`, `findSplit`, `seamAt` | Currently read the store and camera; refactor to take a `BoardModel` interface. Medium. |
| `core/hit-test` | `findHover` ordering, `candidates`, `kindOfItem`, `KIND` | Order matters (dock, selPriority, seams, z-sorted cards, rotate last); keep as one function with a `BoardModel` adapter. High (order-sensitive). |
| `adapter/BoardModel` | `getItem(id)`, `items()`, `elementFor(id)`, `cam()`, `rootRect()`, `selection`, `editing`, `tool`, `design()` radii, `updateItem(s)`, `checkpoint`, `subscribe` | The app coupling contract; document it. DOM reads in `geo()` (`offsetWidth`, `.item-body` transforms, computed corner) go in `adapter/domGeometry`. |
| `render/CursorOverlay` | glyph building (`buildGlyph`, `glyph` cache), PAGE_CSS, `#jc-cur`, `applyVars`, `drawCursor` | DOM, SVG data URLs; both overlay and native modes. Medium (pixel fidelity). Keep glyph data in an assets file. |
| `render/HandleOverlay` | `OV` template, `frame` drawing portions, `drawStates`, `drawZones`, `drawCmdSeams`, `drawLockSeam`, hover body styles | DOM; imperative. Medium-high; keep the exact SVG ids/structure at first. |
| `engine/controller` | listeners, `startDrag/dragMove/endDrag`, `enable/disable`, rAF scheduler `kick`, HOLD/QUIET/PREV state | Keep the "one instance" guard; add a `dispose()`; replace `window.__jdHandlesOff`. Medium. |
| `lab-visuals` (separate, optional) | `JoinPreview`, `JoinFigma`, `InsertSlot`, `ItemTools`, `FocusLayer` | React, store coupled; keep outside core. |

Prerequisite cleanups to schedule: (a) `lab()` is read ~200 times inside `frame()` per frame; fold it into one resolved `look` object per frame; (b) `import.meta.hot.decline()` and `window.__*` guards must go; (c) engine writes `data-hov/data-jc`, inline `scale/rotate/filter` on `.item-body`, and html classes (`jd-*`); document them as the DOM contract (1.4).

### 7.1 Golden test plan (record from the current implementation)

1. **Hit-test table**: for 3-4 fixture boards (single sticky, doc, rotated 30 degrees card, connected row of 3, row + cross card, template with 2x2 lines, dock stack), sweep a grid of pointer positions at zooms 0.35, 0.9, 1.35 and save `{px,py} -> {zone|rot|split.kind, ownerId}`. Compare exactly. Uses `zoneAt`, `rotZone`, `findSplit`, `seamAt`, `seamOf`.
2. **Resize solver**: record pointer-move sequences (start, series of dx,dy, modifier flags Shift/Alt/Meta) per `KIND` and per zone including turned cards; snapshot the `updateItems` payload sequence (`{x,y,w,h,hSet,...}` per move). Include group (`groupPatches`), cross card, multi-select with stops, dock (`dockW/dockH`). Run against the old engine headlessly with a stubbed store and a stubbed `geo`.
3. **Splits**: `seamSplit.apply` over dx in [-300,300] step 25 for unlocked/locked, row/column, with min sizes; `crossSplit`; `frameSplit` (`colW/rowH` result); `sectionMin` table (exists). Snapshot output maps.
4. **Path strings**: for each of the four `figSet` sets, 4 corners, held 0/0.5/1, zoom 0.4/0.9/1.35, card sizes 40..600, radius 12..28, n 2 and 4: snapshot `figCorner` / `cornerArc` / `offRect` / `linePath` / `arcPath` `d` strings (rounded to 2 decimals). Visual check with a screenshot test (Playwright) of the overlay on a fixed board for the same states (light/dark).
5. **Cursor glyph SVGs**: snapshot `buildGlyph` output for every `RZ` entry in both render modes, plus `curveAdj` angles for pointer positions around a corner.
6. **Settings**: keyframe blend table over zoom, `kv` with draft, preset round-trip (exists), plus a saved real preset file from `cursor-presets/` as a fixture **[the folder exists only on Guile's machine; unverified whether one is committed]**.
7. **Animation timelines**: `bezierAt`/`sqEase` sample tables; `HOLD` state machine stepped with fixed `dt` (16.67 ms) through press, release, QUIET, draw mode.
8. **Jody cursor**: seeded RNG; snapshot `moveTo` path samples (positions at t = 0, .1 ... 1) for several distances; spring step response with fixed dt; `shouldPlay`/`targetPoint` (tests exist).

Capture technique: add a recorder at the `updateItem/updateItems/checkpoint` boundary and at `setPointer` in the existing engine (dev build only) to log `{event, modifiers, camera, store diffs}`, then replay in the kit's headless harness against the new core with the same fixtures.

## 8. Items I could not verify or that remain open

- Exact line numbers inside sections 1.3-1.9 may be off by tens of lines; section 1.1 table is authoritative.
- `jd-pen` body class (who sets it), `watchTabs` and `TabRow` callers, committed `cursor-presets/` files, whether D-86's "saved preset becomes built-in look" was done: unverified.
- StickyPorts: D-91 says out, code says in (Board.jsx:1228-1232, `stickyPorts: true`).
- `labHints.js` per-hint trigger text for all 123 keys not enumerated; `LabPanel.jsx` option lists for each control not enumerated; `dragAssist.js`, `glue.js`, `parting.js` not read (outside scope) but the engine depends on `stopBoxes/stopResize`, `members/neighbour/allOf/crossPatches`.
- `cursors/TestCard.jsx` and `timeline.js` bodies only skimmed.
- Reduced motion: engine.js and jody/cursor.js contain no `prefers-reduced-motion` handling; only a global CSS rule (styles.css 255-259) shortens CSS transitions.
