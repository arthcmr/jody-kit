# Changelog

All notable changes to jody-kit. Dates in US Pacific Time. Semantic versioning; `0.x` until jody-app runs on the kit.

## 0.1.0 (unreleased, Dec 18, 2026)

First complete cut of the module set. Not published; `board/full` is still in progress. Known gaps are in [docs/10-status.md](docs/10-status.md).

### Added

- Package: ESM-only library build (Vite 6.4.6, `preserveModules`, `chrome120`), `.d.ts` through `tsc`, `tokens.css`, prebuilt `styles.css`, Tailwind 3 preset. 24 JS subpaths plus the CSS files and the preset; no root barrel. Peers: React 18.3 or 19, `react-dom`, optional `lucide-react`, `tailwindcss`, `three`.
- `jody-kit/tokens`: theme helpers (`resolveTheme`, `applyTheme`, `watchSystemTheme`), palettes, design variables, motion and type scale.
- `jody-kit/primitives`: Button (alvo-compatible props), IconButton, CloseButton, ButtonGroup, Segmented, ViewToggle, Tabs, Chip, FilterChip, Tag, Badge, Count, StatusPill, Kbd, Spinner, Input, Select, Toggle, Avatar, JodyOrb, Skeleton, StreamingCaret, Progress, ProgressRing, Surface, Card, Panel, ListRow, KeyValueRow, Divider, EmptyState, InlineEdit, Markdown, ScrollArea.
- `jody-kit/forms`: Field, TextArea, SearchField, Combobox, Checkbox, Radio, Range, RangeDual, NumberStepper, color swatches and picker, DateField, TimeField, DateRange, MonthGrid, DurationField, SecretField, PassphraseField, FileDrop, `useFormState`.
- `jody-kit/filters`: FilterBar, FilterChips, SortMenu, DateRangePicker, RangeSlider, `useFilters` and the filter model.
- `jody-kit/overlays`: overlay stack, Modal, Dialog, Confirm, Sheet, Drawer, BottomSheet, Popover, Menu family, ContextMenu, Tooltip, Lightbox.
- `jody-kit/feedback`: Toaster and `toast`, Bubble, Notice, Banner, error boundaries and crash log.
- `jody-kit/shortcuts`: CommandBar and hotkey helpers.
- `jody-kit/navigation`: AppShell, TopBar and parts, Dock, Gallery, Sidebar, DockPanel, Inspector, TimerPanel, ListView, PagesPanel, ShortcutsModal, breakpoint helpers.
- `jody-kit/icons`: icon set, brand marks, cursor glyphs.
- `jody-kit/charts`: Sparkline, KpiTile, LineChart, AreaChart, BarChart, BarList, Donut, AutoChart, chart picking, table fallback, keyboard navigation.
- `jody-kit/table`: DataGrid (formulas, sort, filter row, pinned column, virtualization, copy and paste), SimpleTable, table model.
- `jody-kit/chat`: ChatPanel, ChatRail, ChatHistory, Conversation, Message, Composer, SendRow, autonomy modes.
- `jody-kit/board`: `Board` (store or controlled), `defineWidget` with the `card`, `zone`, `note` and `media` presets, memory store with undo, keymap, camera, selection, culling, touch gestures, board chrome (MiniMap, SelectionBar, ZoomControls, context menu, EdgesLayer).
- `jody-kit/board/core`, `board/handles`, `board/boot`, `board/compat`: pure board logic, the handles and cursors overlay, the boot painter, and the codec for jody-app's stored items.
- `jody-kit/items`: sticky with steps, text, drawing, sticker; Kanban frame, Links, Section, Calendar, Planning matrix, Archive; media card, player, prompt node, web window, document card, connectors.
- `jody-kit/widgets`: CardFrame, 12 data widgets (`widget` and `widget-<kind>` types), table and chart cards, BriefCard, connector and Slack cards, note, result, link, image, voice and page cards, VoiceRecorder.
- `jody-kit/media/model` (3D view), `jody-kit/agent` (AgentCursor, cursor engine), `jody-kit/surfaces` (settings, updates panel, org, onboarding, popup, plan view), `jody-kit/devtools` (dev panel, JSON viewer, capability table, profile switcher), `jody-kit/fixtures` (seeded synthetic data).
- Tooling: Storybook 10 on 6206 (152 story files), playground on 6210 with the master board, scenarios, gallery and two boards, Vitest unit and story projects, Playwright (desktop, tablet, phone), consumer test (`jody-stack`, `react19-ts`, `no-tailwind`), lint and dist gates, size budgets, scaffold scripts.
- Docs: `README.md`, `docs/FEATURE_MAP.md`, `docs/10-status.md`, decisions JK-44 to JK-49.

### Changed

- Focus rings use the accent colour; `--focus` follows the accent.
- The default interaction profile is `unified`; `parity` reproduces the app's per-type behaviour.

### Not included

- Floating UpdatesWindow, the Planning to Focus mode transition, devtools tuning panels, `KitProvider`, scenario pages for jody-app screens, golden fixtures and the matrix test (see docs/10-status.md).
- `jody-kit/board/full` (`FullBoard`, `DockLayer`, `allWidgets`): in progress; in `exports` but without stories or tests, so it is not described as part of this release.
