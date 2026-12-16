const JSON_EXT_SEARCH_FIELDS = {
  formNumber: 'form_number',
  districtName: 'district_name',
  microCatchment: 'micro_catchment',
};

const UNEXPORTABLE_COLUMN_KEYS = new Set(['duration', 'slaState']);
const DIRECT_MODEL_FIELD_KEYS = new Set([
  'code', 'title', 'status', 'priority', 'category', 'wageAmount', 'dueDate', 'dateCreated', 'description', 'channel',
]);
export const toSnakeCase = (key) => key.replace(/([A-Z])/g, '_$1').toLowerCase();

// The status as the instance's grievance settings name it (e.g. "Closed – invalid"), else its code
export const ticketStatusLabel = (statuses, code) => (statuses || [])
  .find((status) => status.code === code)?.label || code || '';

export const buildTicketExportFieldsAndColumns = (columns, translateLabel) => {
  const fields = [];
  const fieldsColumns = {};

  columns.forEach(({ key, label }) => {
    if (UNEXPORTABLE_COLUMN_KEYS.has(key)) return;

    const translatedLabel = translateLabel(label);
    if (key === 'reporterName') {
      fields.push('reporter_name');
      fieldsColumns.reporter_name = translatedLabel;
      return;
    }
    if (key === 'attendingStaff') {
      fields.push('attendingStaff.username');
      fieldsColumns.attending_staff__username = translatedLabel;
      return;
    }
    if (DIRECT_MODEL_FIELD_KEYS.has(key)) {
      fields.push(key);
      fieldsColumns[toSnakeCase(key)] = translatedLabel;
      return;
    }

    const jsonExtKey = key === 'location' ? 'location_name' : toSnakeCase(key);
    const field = `json_ext__${jsonExtKey}`;
    fields.push(field);
    fieldsColumns[field] = translatedLabel;
  });

  return { fields, fieldsColumns };
};

export const buildTicketCustomFilters = (filters) => {
  const customFilters = Object.entries(JSON_EXT_SEARCH_FIELDS)
    .filter(([key]) => typeof filters[key]?.value === 'string'
      && !!filters[key].value.trim())
    .map(([key, field]) => (
      `${field}__icontains__string=${JSON.stringify(filters[key].value.trim())}`
    ));

  const advancedFilterQuery = filters.customFilters?.filter;
  if (advancedFilterQuery) {
    const prefix = 'customFilters:';
    if (!advancedFilterQuery.startsWith(prefix)) {
      return customFilters;
    }
    try {
      const advancedFilters = JSON.parse(advancedFilterQuery.slice(prefix.length).trim());
      if (Array.isArray(advancedFilters)
          && !advancedFilters.some((filter) => typeof filter !== 'string')) {
        customFilters.push(...advancedFilters);
      }
    } catch (error) {
      // A stale or malformed saved filter must not prevent the list loading.
    }
  }

  return customFilters;
};

export const buildTicketExportParameters = (parameters, lastCustomFilter) => {
  const exportParameters = parameters.filter(
    (parameter) => !parameter.trim().startsWith('customFilters:'),
  );
  if (lastCustomFilter) {
    exportParameters.push(lastCustomFilter);
  }
  return exportParameters;
};
