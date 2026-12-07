const assert = require('assert');
const path = require('path');
const { transformFileSync } = require('@babel/core');

const source = path.resolve(__dirname, '../src/utils/ticketSearchFilters.js');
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

const { buildTicketCustomFilters, buildTicketExportParameters } = moduleUnderTest.exports;

assert.deepStrictEqual(
  buildTicketCustomFilters({
    formNumber: { value: 'FN-001' },
    districtName: { value: 'Karonga' },
    microCatchment: { value: 'Test Catchment' },
  }),
  [
    'form_number__icontains__string="FN-001"',
    'district_name__icontains__string="Karonga"',
    'micro_catchment__icontains__string="Test Catchment"',
  ],
);

assert.deepStrictEqual(
  buildTicketCustomFilters({
    formNumber: { value: 'FN-001' },
    customFilters: {
      filter: 'customFilters: ["location_name__icontains__string=\\"Village A\\""]',
    },
  }),
  [
    'form_number__icontains__string="FN-001"',
    'location_name__icontains__string="Village A"',
  ],
);

assert.deepStrictEqual(
  buildTicketCustomFilters({
    formNumber: { value: '  ' },
    districtName: { value: '' },
    microCatchment: { value: null },
  }),
  [],
);

assert.deepStrictEqual(
  buildTicketCustomFilters({
    districtName: { value: 'Karonga' },
    customFilters: { filter: 'unexpected filter syntax' },
  }),
  ['district_name__icontains__string="Karonga"'],
);

assert.deepStrictEqual(
  buildTicketCustomFilters({
    customFilters: { filter: 'customFilters: invalid-json' },
  }),
  [],
);

assert.deepStrictEqual(
  buildTicketExportParameters(
    ['status: "OPEN"', 'customFilters: ["stale"]', 'fields: ["code"]'],
    'customFilters: ["district_name__icontains__string=\\"Karonga\\"","location_name__icontains__string=\\"Village A\\""]',
  ),
  [
    'status: "OPEN"',
    'fields: ["code"]',
    'customFilters: ["district_name__icontains__string=\\"Karonga\\"","location_name__icontains__string=\\"Village A\\""]',
  ],
);

assert.deepStrictEqual(
  buildTicketExportParameters(['customFilters: ["stale"]', 'fields: ["code"]']),
  ['fields: ["code"]'],
);

console.log('ticketSearchFilters tests passed');
