// Public entry for jody-kit/devtools: inspection and tuning panels. Not for production bundles (docs/08 JK-25).
export { DevPanel } from './DevPanel';
export type { DevPanelProps, DevPanelTab } from './DevPanel';
export { JsonViewer } from './JsonViewer';
export type { JsonViewerProps } from './JsonViewer';
export { buildJsonTree, toJsonText, pathsToDepth, summarize } from './jsonTree';
export type { JsonNode, JsonKind, BuildOptions } from './jsonTree';
export { CapabilityTable } from './CapabilityTable';
export type { CapabilityTableProps, CapabilityColumn, CapabilityRow, CapabilityValue } from './CapabilityTable';
export { ProfileSwitcher } from './ProfileSwitcher';
export type { ProfileSwitcherProps, ProfileOption, SettingDef, SettingValue } from './ProfileSwitcher';
