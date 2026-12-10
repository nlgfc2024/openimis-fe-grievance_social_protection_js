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

const AUTHORIZATION_ERROR_CODE_TRANSLATIONS = {
  BENEFIT_PLAN_ACCESS_REQUIRED: 'ticket.authorization.benefitPlanRequired',
  GENERAL_GRIEVANCE_ACCESS_REQUIRED: 'ticket.authorization.generalRequired',
  GRIEVANCE_ACCESS_REQUIRED: 'ticket.authorization.grievanceRequired',
  GRIEVANCE_BENEFIT_PLAN_OWNERSHIP_UNKNOWN: 'ticket.authorization.ownershipUnknown',
  GENERAL_GRIEVANCE_OWNERSHIP_INVALID: 'ticket.authorization.ownershipInvalid',
};

function errorDetails(error, inheritedCode) {
  if (!error) return [];
  if (Array.isArray(error)) {
    return error.flatMap((item) => errorDetails(item, inheritedCode));
  }
  if (typeof error === 'object') {
    const code = error.extensions?.code || error.code || inheritedCode;
    const nested = error.detail ?? error.message;
    if (nested !== undefined && nested !== null) return errorDetails(nested, code);
    return code ? [{ code }] : [];
  }
  const message = String(error).trim();
  if (message.startsWith('[') && message.endsWith(']')) {
    const quotedMessages = [...message.matchAll(/'([^']+)'|"([^"]+)"/g)]
      .map((match) => match[1] || match[2]);
    if (quotedMessages.length) {
      return quotedMessages.map((quotedMessage) => ({ code: inheritedCode, message: quotedMessage }));
    }
  }
  return message ? [{ code: inheritedCode, message }] : [];
}

export function grievanceMutationError(error, fallback, translate) {
  const details = errorDetails(error);
  if (!details.length) return fallback;
  return [...new Set(details.map(({ code, message }) => {
    const translationKey = AUTHORIZATION_ERROR_CODE_TRANSLATIONS[code]
      || AUTHORIZATION_ERROR_TRANSLATIONS[message];
    if (translationKey) return translate(translationKey);
    return message || fallback;
  }))].join('\n');
}
