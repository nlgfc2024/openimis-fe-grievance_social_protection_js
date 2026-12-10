const assert = require('assert');
const path = require('path');
const { transformFileSync } = require('@babel/core');

const source = path.resolve(__dirname, '../src/utils/benefitPlanAccess.js');
const { code } = transformFileSync(source, {
  presets: [['@babel/preset-env', { modules: 'commonjs' }]],
});
const moduleUnderTest = { exports: {} };
// eslint-disable-next-line no-new-func
Function('exports', 'module', 'require', code)(
  moduleUnderTest.exports,
  moduleUnderTest,
  require,
);

const {
  benefitPlanSelectionChange,
  benefitPlanRequiredForReporter,
  canSaveTicket,
  clearedBenefitPlanDependents,
  clearedProgrammeSelections,
  grievanceMutationError,
  isBenefitPlanAccessControlEnabled,
} = moduleUnderTest.exports;

const enabledModulesManager = {
  getConf: (module, key, fallback) => {
    assert.strictEqual(module, 'fe-social_protection');
    assert.strictEqual(key, 'enable_benefit_plan_access_control');
    assert.strictEqual(fallback, false);
    return true;
  },
};

assert.strictEqual(isBenefitPlanAccessControlEnabled(enabledModulesManager), true);
assert.strictEqual(isBenefitPlanAccessControlEnabled({ getConf: () => false }), false);
assert.strictEqual(benefitPlanRequiredForReporter(true, 'beneficiary'), true);
assert.strictEqual(benefitPlanRequiredForReporter(true, 'individual'), false);
assert.strictEqual(benefitPlanRequiredForReporter(false, 'beneficiary'), false);

const completeTicket = {
  channel: 'PHONE',
  title: 'Missing wages',
  reporterType: 'beneficiary',
  reporter: { id: '1' },
};
const baseSaveArgs = {
  grievantType: 'beneficiary',
  stateEdited: completeTicket,
  manualIndividual: {},
  isManualIndividual: false,
  isSaved: false,
};

assert.strictEqual(canSaveTicket({ ...baseSaveArgs, enabled: true, benefitPlan: null }), false);
assert.strictEqual(canSaveTicket({ ...baseSaveArgs, enabled: true, benefitPlan: { id: 'plan' } }), true);
// Feature-disabled compatibility: the pre-existing reporter/channel/title rules
// remain sufficient and do not impose a new Benefit Plan requirement.
assert.strictEqual(canSaveTicket({ ...baseSaveArgs, enabled: false, benefitPlan: null }), true);

assert.deepStrictEqual(clearedBenefitPlanDependents(), { project: null, household: null });
assert.deepStrictEqual(clearedProgrammeSelections(), {
  benefitPlan: null,
  project: null,
  household: null,
});

const changedPlan = { id: 'new-plan', type: 'INDIVIDUAL' };
assert.deepStrictEqual(
  benefitPlanSelectionChange(
    {
      stateEdited: { reporter: { id: 'old-reporter' }, title: 'Keep me' },
      benefitPlan: { id: 'old-plan' },
      project: { id: 'old-project' },
      household: { id: 'old-household' },
      selectedLocations: { district: { id: 'old-district' } },
      isSaved: true,
    },
    changedPlan,
    { district: null, micro_catchment: null },
  ),
  {
    stateEdited: { reporter: null, title: 'Keep me' },
    benefitPlan: changedPlan,
    project: null,
    household: null,
    selectedLocations: { district: null, micro_catchment: null },
    isSaved: false,
  },
);

const translate = (key) => `translated:${key}`;
const fallback = 'fallback error';

assert.strictEqual(
  grievanceMutationError(
    {
      message: 'Localized or changed backend text',
      extensions: { code: 'BENEFIT_PLAN_ACCESS_REQUIRED' },
    },
    fallback,
    translate,
  ),
  'translated:ticket.authorization.benefitPlanRequired',
);
assert.strictEqual(
  grievanceMutationError(
    { detail: { code: 'GRIEVANCE_ACCESS_REQUIRED', message: 'Different text' } },
    fallback,
    translate,
  ),
  'translated:ticket.authorization.grievanceRequired',
);
// Backward compatibility for backend versions that only return English messages.
assert.strictEqual(
  grievanceMutationError(
    "['General grievance access is required.']",
    fallback,
    translate,
  ),
  'translated:ticket.authorization.generalRequired',
);
// Unknown structured codes must not be classified by broad message keywords.
assert.strictEqual(
  grievanceMutationError(
    {
      message: 'Benefit Plan maintenance failed.',
      extensions: { code: 'UNRELATED_FAILURE' },
    },
    fallback,
    translate,
  ),
  'Benefit Plan maintenance failed.',
);
assert.strictEqual(
  grievanceMutationError(
    { extensions: { code: 'GENERAL_GRIEVANCE_OWNERSHIP_INVALID' } },
    fallback,
    translate,
  ),
  'translated:ticket.authorization.ownershipInvalid',
);
assert.strictEqual(grievanceMutationError(null, fallback, translate), fallback);

// eslint-disable-next-line no-console
console.log('benefitPlanAccess tests passed');
