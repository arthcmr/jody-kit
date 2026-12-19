// Public entry for jody-kit/surfaces: the approximated app screens (settings, updates, org, onboarding, popup, plan view).
// Everything is driven by props and callbacks; the app owns data, storage and navigation.
export { SettingsPage } from './SettingsPage';
export type { SettingsPageProps, SettingsTab, SettingsPageLabels } from './SettingsPage';
export { SettingsSection } from './SettingsSection';
export type { SettingsSectionProps } from './SettingsSection';
export { SettingsRow } from './SettingsRow';
export type { SettingsRowProps, SettingsControl } from './SettingsRow';

export { UpdatesPanel } from './UpdatesPanel';
export type { UpdatesPanelProps, UpdatesPanelLabels, UpdateItem } from './UpdatesPanel';

export { OrgPage } from './OrgPage';
export type {
  OrgPageProps,
  OrgPageLabels,
  OrgInfo,
  OrgMemberItem,
  OrgKnowledgeItem,
  OrgRole,
  OrgMemberStatus,
} from './OrgPage';
export { OrgPassphraseForm } from './OrgPassphraseForm';
export type { OrgPassphraseFormProps } from './OrgPassphraseForm';

export { Onboarding } from './Onboarding';
export type { OnboardingProps, OnboardingLabels, OnboardingTaps, OnboardingProvider } from './Onboarding';
export {
  ONBOARDING_STEPS,
  initialOnboarding,
  isOnboardingFinished,
  nextStep as nextOnboardingStep,
  completeStep as completeOnboardingStep,
  skipAll as skipOnboarding,
  backStep as backOnboardingStep,
  resumeOnboarding,
} from './onboardingState';
export type { OnboardingState, OnboardingStepId, OnboardingEvent, StepContext } from './onboardingState';

export { PopupSurface } from './PopupSurface';
export type { PopupSurfaceProps, PopupSurfaceLabels, PopupStatusLine } from './PopupSurface';

export { PlanView } from './PlanView';
export type { PlanViewProps, PlanViewLabels, PlanCardItem, PlanTask, PlanQuadrantId, PlanAction } from './PlanView';
