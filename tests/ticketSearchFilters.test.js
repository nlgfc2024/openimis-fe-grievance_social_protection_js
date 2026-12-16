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

const {
  buildTicketCustomFilters,
  buildTicketExportFieldsAndColumns,
  buildTicketExportParameters,
  ticketStatusLabel,
  toSnakeCase,
} = moduleUnderTest.exports;

const exportColumns = buildTicketExportFieldsAndColumns(
  [
    { key: 'status', label: 'ticket.status' },
    { key: 'formNumber', label: 'ticket.formNumber' },
    { key: 'reporterName', label: 'ticket.reporterName' },
    { key: 'daysWorked', label: 'ticket.daysWorked' },
    { key: 'duration', label: 'ticket.duration' },
    { key: 'attendingStaff', label: 'ticket.attendingStaff' },
  ],
  (label) => `translated:${label}`,
);
assert.deepStrictEqual(exportColumns.fields, [
  'status',
  'json_ext__form_number',
  'reporter_name',
  'json_ext__days_worked',
  'attendingStaff.username',
]);
assert.deepStrictEqual(exportColumns.fieldsColumns, {
  status: 'translated:ticket.status',
  json_ext__form_number: 'translated:ticket.formNumber',
  reporter_name: 'translated:ticket.reporterName',
  json_ext__days_worked: 'translated:ticket.daysWorked',
  attending_staff__username: 'translated:ticket.attendingStaff',
});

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

// The searcher reads configured json_ext columns with the same key mapping as the export
assert.strictEqual(toSnakeCase('districtName'), 'district_name');
assert.strictEqual(toSnakeCase('microCatchment'), 'micro_catchment');
assert.strictEqual(toSnakeCase('formNumber'), 'form_number');

// The list shows a status as the grievance settings name it
const statuses = [{ code: 'IN_PROGRESS', label: 'In progress' }, { code: 'CLOSED', label: 'Closed – invalid' }];
assert.strictEqual(ticketStatusLabel(statuses, 'CLOSED'), 'Closed – invalid');
assert.strictEqual(ticketStatusLabel(statuses, 'IN_PROGRESS'), 'In progress');
assert.strictEqual(ticketStatusLabel(statuses, 'RECEIVED'), 'RECEIVED');
assert.strictEqual(ticketStatusLabel(undefined, 'OPEN'), 'OPEN');
assert.strictEqual(ticketStatusLabel(statuses, null), '');

console.log('ticketSearchFilters tests passed');
