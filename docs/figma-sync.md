# Figma sync (phase 4, JK-77 and JK-78)

The executive cards, the parts they are made of, and every kit token are published to the Figma file
[Jody_Adme](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme). Code is the source: Figma is
rebuilt from the rendered components, never edited first.

## What is in the file

| Page | What | Link |
| :-- | :-- | :-- |
| Tokens | Every variable drawn from the variable itself, in Light and Dark; the type scale; size, layer, motion and effect tokens | [Tokens](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=339-627) |
| Primitives | 14 component sets, 106 variants: pills, chips, status words, source tiles, avatars, progress bars, legend swatches, heat cells, timeline marks, skeleton shapes | [Primitives](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=343-303) |
| Components | 13 component sets, 86 variants: rows, parts, figures, the card shell in every attention level and state, and one display per `ExecView` kind | [Components](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=345-303) |
| Widgets | 70 component sets, 379 variants: every card of the eight people and the cross-area card, each with its eight variants (Take by Display) on Thursday of the fixture week, plus its loading, empty and error states; a Dark preview beside each | [Widgets](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=348-303) |

Variables: six collections (`Color` with Light and Dark, `Size`, `Layer`, `Type`, `Motion`, `Effect` with Light and Dark),
283 variables, each with its scopes and its CSS name as code syntax (`var(--state-warn)`). Aliases in
`tokens.css` are aliases in Figma where both modes agree. Text styles: the token type scale (`Type scale/...`) and
one style per size, weight and line height the cards use (`Card text/...`). Effect styles: the six kit shadows.

## How it is built

1. `node scripts/figma/export-tokens.mjs` reads `src/tokens/tokens.css` (and the preset) and writes
   `scripts/figma/generated/tokens.json` and `tokens.md`. `check-tokens.mjs` checks that every custom property is
   accounted for (a variable, a style, or listed as unresolved with the reason).
2. `stories/figma/` holds the specimens: every element wrapped with `data-fig` (the component set's name),
   `data-fig-props` (this variant's properties), `data-fig-page`, `data-fig-group` and `data-fig-desc` becomes one
   Figma component. The person stories are generated from the card registry, so a new card is published by
   adding it to the registry.
3. `node scripts/figma/run.mjs --port <storybook port> --out scripts/figma/out <story ids>` opens each story and
   serialises every marked element (`inpage.js`): flex containers become auto-layout frames with their gap,
   padding and alignment; text becomes text with its size, weight and line height; inline SVG (charts,
   sparklines) becomes vectors; anything it cannot express as auto-layout (it predicts where Figma would put
   each child and compares with the browser) falls back to fixed positions inside that one frame.
   `preview.mjs` draws the serialised trees back as HTML to check them before Figma.
4. `tokcall.mjs`, `libcall.mjs` and `chunk.mjs` write the scripts sent to Figma through the Figma MCP
   `use_figma` tool (`scripts/figma/calls/`, not committed): the builder library (`lib1.js`, `lib2.js`, stored in
   the file's shared plugin data), the variables and styles, then the components in chunks of at most 46,000
   characters. Every chunk carries a checksum of its data and refuses to run when a character differs. A set
   that already exists is skipped, so a chunk can be sent again safely.
5. `L.dark(page)`, the tidy routine (stored beside the library as `tidy`: it orders the sets of each section and puts each Dark preview beside its set) and `L.audit(page)` are small direct calls after the chunks.
6. In Figma the builder binds every solid colour to the variable with the same Light value (text prefers
   `text/`, fills `surface/` and `state/`, strokes `line/`, chart colours `viz/`), binds corner radii that match a
   radius token, applies a text style to every text, and combines the variants of one name into a component
   set laid out by its first two properties. `L.dark(page)` puts an instance of each set's first variant in a
   frame set to the Dark mode; `L.audit(page)` counts sets, variants, bound and unbound paints.

## Rules

- A change starts in code. Re-run the steps; do not hand-edit the generated components in Figma (hand edits
  are lost on the next run because a changed set is deleted and rebuilt).
- Specimen data is the invented fixture company. No real names, logos or figures. Source tiles are monograms
  with an empty logo slot.
- Colours that are not tokens (a `color-mix`, a tint over a gradient) stay raw and show up in `L.audit` under
  `unboundTop`. The audit at the time of publishing is below.

## Audit at publishing (Dec 19, 2026 PT)

| Page | Sets | Variants | Nodes | Text with a style | Solid paints bound to a variable |
| :-- | --: | --: | --: | --: | --: |
| Primitives | 14 | 106 | 388 | 61 of 89 | 287 of 321 (89%) |
| Components | 13 | 86 | 2,524 | 720 of 746 | 1,434 of 1,477 (97%) |
| Widgets | 70 | 379 | 30,900 | 9,585 of 9,740 | 18,773 of 19,116 (98%) |

- Variables: `Color` 194 (Light, Dark), `Size` 22, `Layer` 40, `Type` 13, `Motion` 10, `Effect` 4 (Light, Dark); 41 are aliases. Text styles: 29 `Type scale/...`, 38 `Card text/...`. Effect styles: 6.
- Every person has all their cards: CEO 5, CFO 5, the other six 4 each, plus the cross-area card; each card set has 8 variants (the cross-area card 2) and each states set 3. No duplicate set names.
- Text without a style is the page furniture (set titles, the "Dark" captions). Unbound paints are, in order: invisible vector fills (`#000000` at zero opacity), the component-set outline, the thumbnail placeholders, and tints made with `color-mix`.
- The Library page holds an index that links to the four pages (node `396:5825`).

Per person on the Widgets page: [CEO](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=348-304), [CFO](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=350-1263), [CRO](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=370-312), [CTO](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=374-312), [CPO](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=380-312), [CMO](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=384-312), [Head of design](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=389-313), [Head of people](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=393-313), [Cross-area](https://www.figma.com/design/V48AvVd3W0lWOWO18BfyJd/Jody_Adme?node-id=396-1099).

## Known limits

- Layers inside a card are frames and text, not instances of the Primitives and Components sets. The sets
  exist side by side; nesting them as instances is a follow-up (it needs a component per part in the
  serialiser).
- Spacing is bound only where the kit has a token (corner radii). The kit uses Tailwind's scale for gaps and
  padding, which is not in `tokens.css`, so those are numbers in Figma.
- Figma measures text slightly wider than Chromium. Text boxes get one extra pixel; a wrapping row hugs its
  height so a different line break flows instead of overlapping.
- The Dark preview shows tokens at work; colours that are not tokens stay as in Light there.
- The chunks are sent by an agent that copies each script into the `use_figma` call. Chunks of about 30,000 characters, flat item lists and plain ASCII copied reliably (the checksum caught the misses, which were resent); 45,000-character chunks with nested brackets did not. Publishing all 571 specimens took about 26 calls after the variables.
- The file keeps the builder in its shared plugin data (`jody_kit`: `lib1`, `lib2`, `tidy`); it is not visible on the canvas.
- Sending needs a session with the Figma MCP connected. HTML import (`html_to_figma`) would be faster but
  posts to a host this environment could not reach, and it does not bind variables.
