export const BENEFIT_PLAN_ACCESS_CONTROL_MODULE = 'fe-social_protection';
export const BENEFIT_PLAN_ACCESS_CONTROL_CONFIG = 'enable_benefit_plan_access_control';

export const BENEFIT_PLAN_TYPE = {
  GROUP: 'GROUP',
  INDIVIDUAL: 'INDIVIDUAL',
  EVERY_TYPE: 'EVERY_TYPE',
};

export function isBenefitPlanAccessControlEnabled(modulesManager) {
  return modulesManager?.getConf(
    BENEFIT_PLAN_ACCESS_CONTROL_MODULE,
    BENEFIT_PLAN_ACCESS_CONTROL_CONFIG,
    false,
  ) === true;
}

export const benefitPlanRequiredForReporter = (enabled, grievantType) => (
  enabled && grievantType === 'beneficiary'
);

export function canSaveTicket({
  enabled,
  grievantType,
  benefitPlan,
  stateEdited,
  manualIndividual,
  isManualIndividual,
  isSaved,
}) {
  if (isSaved || !stateEdited.channel || !stateEdited.title) return false;
  if (benefitPlanRequiredForReporter(enabled, grievantType) && !benefitPlan) return false;
  if (isManualIndividual) {
    return !!manualIndividual.firstName && !!manualIndividual.lastName;
  }
  const needsReporter = ['individual', 'beneficiary', 'user'].includes(stateEdited.reporterType);
  return !needsReporter || !!stateEdited.reporter;
}

export const clearedProgrammeSelections = () => ({
  benefitPlan: null,
  project: null,
  household: null,
});

export const clearedBenefitPlanDependents = () => ({
  project: null,
  household: null,
});

export function benefitPlanSelectionChange(state, benefitPlan, emptySelectedLocations) {
  return {
    stateEdited: { ...state.stateEdited, reporter: null },
    benefitPlan,
    ...clearedBenefitPlanDependents(),
    selectedLocations: { ...emptySelectedLocations },
    isSaved: false,
  };
}

const AUTHORIZATION_ERROR_TRANSLATIONS = {
  'Benefit Plan access is required.': 'ticket.authorization.benefitPlanRequired',
  'General grievance access is required.': 'ticket.authorization.generalRequired',
  'Grievance access is required.': 'ticket.authorization.grievanceRequired',
  'Grievance Benefit Plan ownership is unknown.': 'ticket.authorization.ownershipUnknown',
  'General grievance ownership is invalid.': 'ticket.authorization.ownershipInvalid',
};

function errorMessages(error) {
  if (!error) return [];
  if (Array.isArray(error)) return error.flatMap((item) => errorMessages(item));
  if (typeof error === 'object') return errorMessages(error.detail || error.message);
  const message = String(error).trim();
  if (message.startsWith('[') && message.endsWith(']')) {
    const quotedMessages = [...message.matchAll(/'([^']+)'|"([^"]+)"/g)]
      .map((match) => match[1] || match[2]);
    if (quotedMessages.length) return quotedMessages;
  }
  return message ? [message] : [];
}

export function grievanceMutationError(error, fallback, translate) {
  const messages = errorMessages(error);
  if (!messages.length) return fallback;
  return [...new Set(messages.map((message) => {
    const translationKey = AUTHORIZATION_ERROR_TRANSLATIONS[message];
    return translationKey ? translate(translationKey) : message;
  }))].join('\n');
}
