const assert = require('assert');
const path = require('path');
const { transformFileSync } = require('@babel/core');

const source = path.resolve(__dirname, '../src/actions.js');
const { code } = transformFileSync(source, {
  babelrc: false,
  configFile: false,
  presets: [['@babel/preset-env', { modules: 'commonjs' }]],
});

const localRequire = (moduleName) => {
  if (moduleName === '@openimis/fe-core') {
    return {
      decodeId: (value) => value,
      formatGQLString: (value) => value,
      formatMutation: () => ({}),
      formatPageQueryWithCount: () => ({}),
      formatQuery: () => ({}),
      graphql: () => ({}),
    };
  }
  if (moduleName === './reducer') return { ACTION_TYPE: {} };
  if (moduleName === './constants') return { FETCH_INDIVIDUAL_REF: '' };
  if (moduleName === './utils/utils') return { isBase64Encoded: () => false };
  if (moduleName === './utils/action-type') {
    return {
      CLEAR: (v) => v,
      ERROR: (v) => v,
      REQUEST: (v) => v,
      SUCCESS: (v) => v,
    };
  }
  throw new Error(`Unexpected module: ${moduleName}`);
};

const moduleUnderTest = { exports: {} };
// eslint-disable-next-line no-new-func
Function('exports', 'module', 'require', code)(
  moduleUnderTest.exports,
  moduleUnderTest,
  localRequire,
);

const { formatTicketGQL, REPORTER_DERIVED_FIELDS_QUERY } = moduleUnderTest.exports;

const programmePayload = formatTicketGQL({
  title: 'Programme grievance',
  benefitPlanId: '8ae63d15-3d53-4cca-a238-6ce8fd9c5bb7',
  reporterType: 'beneficiary',
});
assert.match(programmePayload, /benefitPlanId: "8ae63d15-3d53-4cca-a238-6ce8fd9c5bb7"/);

const generalPayload = formatTicketGQL({ title: 'General grievance', reporterType: 'individual' });
assert.doesNotMatch(generalPayload, /benefitPlanId:/);

assert.match(REPORTER_DERIVED_FIELDS_QUERY, /\$benefitPlanId: UUID/);
assert.match(REPORTER_DERIVED_FIELDS_QUERY, /benefitPlanId: \$benefitPlanId/);

console.log('ticketBenefitPlanPayload tests passed');
