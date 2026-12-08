const JSON_EXT_SEARCH_FIELDS = {
  formNumber: 'form_number',
  districtName: 'district_name',
  microCatchment: 'micro_catchment',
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
