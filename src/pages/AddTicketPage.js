/* eslint-disable max-len */
/* eslint-disable react/no-unused-state */
/* eslint-disable no-unused-vars */
/* eslint-disable react/destructuring-assignment */
import React, { Component } from 'react';
import { injectIntl } from 'react-intl';
import { withTheme, withStyles } from '@material-ui/core/styles';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import {
  Grid, Paper, Typography, Divider, Button,
  RadioGroup, FormControlLabel, Radio,
} from '@material-ui/core';
import { Save, Cancel } from '@material-ui/icons';
import {
  TextInput, NumberInput, journalize, coreAlert, PublishedComponent, FormattedMessage, formatMessage,
  withHistory, withModulesManager, historyPush,
} from '@openimis/fe-core';
import { createTicket } from '../actions';
import { EMPTY_STRING, MODULE_NAME } from '../constants';
import { toRawId } from '../utils/utils';
import GrievantTypePicker from '../pickers/GrievantTypePicker';
import ProjectHouseholdPicker from '../pickers/ProjectHouseholdPicker';
import HouseholdMemberPicker from '../pickers/HouseholdMemberPicker';
import ReporterDerivedPanel from '../components/ReporterDerivedPanel';
import GrievanceLocationFilters from '../components/GrievanceLocationFilters';
import {
  areRequiredLocationsSelected,
  clearDownstreamLocations,
  EMPTY_SELECTED_LOCATIONS,
  getProjectLocationFilters,
  parseLocationFilters,
} from '../utils/locationFilters';
import {
  BENEFIT_PLAN_TYPE,
  benefitPlanSelectionChange,
  canSaveTicket,
  clearedProgrammeSelections,
  grievanceMutationError,
  isBenefitPlanAccessControlEnabled,
} from '../utils/benefitPlanAccess';

const styles = (theme) => ({
  paper: theme.paper.paper,
  tableTitle: theme.table.title,
  item: theme.paper.item,
  fullHeight: {
    height: '100%',
  },
});

class AddTicketPage extends Component {
  constructor(props) {
    super(props);
    this.state = {
      stateEdited: {},
      grievantType: null,
      benefitPlan: null,
      selectedLocations: { ...EMPTY_SELECTED_LOCATIONS },
      locationConfig: parseLocationFilters(props.grievanceConfig?.locationFilters),
      project: null,
      household: null,
      isSaved: false,
      // 'existing' -> pick an individual already in the system;
      // 'manual'   -> capture the complainant's details by hand.
      individualEntryMode: 'existing',
      manualIndividual: {},
    };
  }

  // eslint-disable-next-line no-unused-vars
  componentDidUpdate(prevPops, prevState, snapshort) {
    if (prevPops.grievanceConfig?.locationFilters
      !== this.props.grievanceConfig?.locationFilters) {
      // eslint-disable-next-line react/no-did-update-set-state
      this.setState({
        locationConfig: parseLocationFilters(
          this.props.grievanceConfig?.locationFilters,
        ),
        selectedLocations: { ...EMPTY_SELECTED_LOCATIONS },
        project: null,
        household: null,
      });
    }
    if (this.state.isSaved && prevPops.submittingMutation && !this.props.submittingMutation) {
      this.props.journalize(this.props.mutation);
      const { intl, mutationError } = this.props;
      if (mutationError) {
        this.props.coreAlert(
          formatMessage(intl, MODULE_NAME, 'ticket.mutation.error.title'),
          grievanceMutationError(
            mutationError,
            formatMessage(intl, MODULE_NAME, 'ticket.mutation.create.error'),
            (key) => formatMessage(intl, MODULE_NAME, key),
          ),
        );
        // The save failed — unlock the form so the operator can correct the
        // data and resubmit without reloading and losing their work.
        // eslint-disable-next-line react/no-did-update-set-state
        this.setState({ isSaved: false });
      } else {
        this.props.coreAlert(
          formatMessage(intl, MODULE_NAME, 'ticket.mutation.success.title'),
          formatMessage(intl, MODULE_NAME, 'ticket.mutation.create.success'),
        );
        // Return to the grievances list once the user dismisses the success alert.
        this.redirectAfterAlert = true;
      }
    }
    if (this.redirectAfterAlert && prevPops.alert && !this.props.alert) {
      this.redirectAfterAlert = false;
      this.goToList();
    }
  }

  isManualIndividual = () => this.state.grievantType === 'individual'
    && this.state.individualEntryMode === 'manual';

  canSave = () => {
    const {
      stateEdited, manualIndividual, isSaved, grievantType, benefitPlan,
    } = this.state;
    return canSaveTicket({
      enabled: isBenefitPlanAccessControlEnabled(this.props.modulesManager),
      grievantType,
      benefitPlan,
      stateEdited,
      manualIndividual,
      isManualIndividual: this.isManualIndividual(),
      isSaved,
    });
  };

  save = () => {
    const ticket = { ...this.state.stateEdited };
    if (this.isManualIndividual()) {
      // Walk-in / unregistered complainant: send the captured details as their
      // own mutation fields (backend stores them on json_ext)
      const { manualIndividual } = this.state;
      ticket.reporter = null;
      delete ticket.reporterType;
      ticket.reporterFirstName = manualIndividual.firstName;
      ticket.reporterLastName = manualIndividual.lastName;
      ticket.reporterDob = manualIndividual.dob;
      ticket.reporterPhone = manualIndividual.phone;
      ticket.reporterNationalId = manualIndividual.nationalId;
    } else if (this.state.grievantType === 'beneficiary') {
      const { benefitPlan, project, household } = this.state;
      const accessControlEnabled = isBenefitPlanAccessControlEnabled(this.props.modulesManager);
      if (accessControlEnabled && benefitPlan?.id) {
        ticket.benefitPlanId = toRawId(benefitPlan.id);
      }
      if (benefitPlan?.type !== BENEFIT_PLAN_TYPE.INDIVIDUAL) {
        // Group-programme reporters are household members, represented by an
        // Individual plus the exact project and GroupBeneficiary context.
        ticket.reporterType = 'individual';
        if (project?.id) ticket.reporterProjectId = toRawId(project.id);
        if (household?.id) ticket.reporterGroupBeneficiaryId = toRawId(household.id);
      }
    }
    this.props.createTicket(
      ticket,
      this.props.grievanceConfig,
      `Created Ticket ${ticket.title}`,
    );
    this.setState({ isSaved: true });
  };

  goToList = () => {
    historyPush(this.props.modulesManager, this.props.history, 'grievanceSocialProtection.route.tickets');
  };

  updateAttribute = (k, v) => {
    this.setState((state) => ({
      stateEdited: { ...state.stateEdited, [k]: v },
      isSaved: false, // Reset isSaved when form is modified
    }));
  };

  updateTypeOfGrievant = (field, value) => {
    this.updateAttribute('reporter', null);
    this.updateAttribute('reporterType', value);
    this.setState({
      grievantType: value,
      ...clearedProgrammeSelections(),
      selectedLocations: { ...EMPTY_SELECTED_LOCATIONS },
      individualEntryMode: 'existing',
      manualIndividual: {},
    });
  };

  updateIndividualEntryMode = (mode) => {
    this.updateAttribute('reporter', null);
    this.setState({ individualEntryMode: mode, manualIndividual: {} });
  };

  updateManualIndividual = (k, v) => {
    this.setState((state) => ({
      manualIndividual: { ...state.manualIndividual, [k]: v },
      isSaved: false,
    }));
  };

  updateBenefitPlan = (field, value) => {
    this.setState((state) => benefitPlanSelectionChange(
      state,
      value,
      EMPTY_SELECTED_LOCATIONS,
    ));
  };

  updateLocation = (levelKey, value) => {
    const { levels } = this.state.locationConfig;
    this.updateAttribute('reporter', null);
    this.setState((state) => ({
      selectedLocations: clearDownstreamLocations(
        levels,
        state.selectedLocations,
        levelKey,
        value,
      ),
      project: null,
      household: null,
    }));
  };

  updateProject = (value) => {
    this.updateAttribute('reporter', null);
    this.setState({ project: value, household: null });
  };

  updateHousehold = (value) => {
    this.updateAttribute('reporter', null);
    this.setState({ household: value });
  };

  render() {
    const {
      classes,
      intl,
      titleone = ' Ticket.ComplainantInformation',
      titletwo = ' Ticket.DescriptionOfEvents',
      titleParams = { label: EMPTY_STRING },
    } = this.props;

    const {
      stateEdited,
      grievantType,
      benefitPlan,
      selectedLocations,
      locationConfig,
      project,
      household,
      isSaved,
      individualEntryMode,
      manualIndividual,
    } = this.state;

    const phaseLabel = formatMessage(intl, MODULE_NAME, 'ticket.phase');
    const locationEnabled = !!locationConfig.enabled;
    const configuredLevels = locationConfig.levels || [];
    const requiredLocationsSelected = areRequiredLocationsSelected(
      configuredLevels,
      selectedLocations,
    );
    const projectLocationFilters = getProjectLocationFilters(
      configuredLevels,
      selectedLocations,
    );
    const benefitPlanAccessControlEnabled = isBenefitPlanAccessControlEnabled(
      this.props.modulesManager,
    );
    const isIndividualBenefitPlan = benefitPlan?.type === BENEFIT_PLAN_TYPE.INDIVIDUAL;

    // Claims that carry an amount (category workflow `requires_amount`) — the
    // complainant states it when filing; not mandatory at intake.
    const requiresWageAmount = !!(this.props.grievanceConfig?.grievanceCategoryWorkflows || [])
      .find((workflow) => workflow.category === stateEdited.category)?.requiresAmount;

    return (
      <div className={classes.page}>
        <Grid container>
          <Grid item xs={12}>
            <Paper className={classes.paper}>
              <Grid container className={classes.tableTitle}>
                <Grid item xs={8} className={classes.tableTitle}>
                  <Typography>
                    <FormattedMessage module={MODULE_NAME} id={titleone} values={titleParams} />
                  </Typography>
                </Grid>
              </Grid>
              <Grid container className={classes.item}>
                <Grid item xs={3} className={classes.item}>
                  <GrievantTypePicker
                    module={MODULE_NAME}
                    label="type"
                    readOnly={!!stateEdited.id || isSaved}
                    withNull
                    value={grievantType?.replace(/\s+/g, '') ?? ''}
                    onChange={(v) => this.updateTypeOfGrievant('grievantType', v)}
                    withLabel
                  />
                </Grid>
                {grievantType === 'individual' && (
                  <>
                    <Grid item xs={9} className={classes.item} container alignItems="center">
                      <RadioGroup
                        row
                        value={individualEntryMode}
                        onChange={(e) => this.updateIndividualEntryMode(e.target.value)}
                      >
                        <FormControlLabel
                          value="existing"
                          control={<Radio color="primary" />}
                          disabled={isSaved}
                          label={formatMessage(intl, MODULE_NAME, 'ticket.individualEntryMode.existing')}
                        />
                        <FormControlLabel
                          value="manual"
                          control={<Radio color="primary" />}
                          disabled={isSaved}
                          label={formatMessage(intl, MODULE_NAME, 'ticket.individualEntryMode.manual')}
                        />
                      </RadioGroup>
                    </Grid>
                    {individualEntryMode === 'existing' && (
                      <Grid item xs={3} className={classes.item}>
                        <PublishedComponent
                          pubRef="individual.IndividualPicker"
                          value={stateEdited.reporter}
                          label={formatMessage(intl, MODULE_NAME, 'ticket.householdMember.label')}
                          onChange={(v) => this.updateAttribute('reporter', v)}
                          readOnly={isSaved}
                        />
                      </Grid>
                    )}
                    {individualEntryMode === 'manual' && (
                      <>
                        <Grid item xs={3} className={classes.item}>
                          <TextInput
                            module={MODULE_NAME}
                            label="ticket.manualIndividual.firstName"
                            value={manualIndividual.firstName || EMPTY_STRING}
                            onChange={(v) => this.updateManualIndividual('firstName', v)}
                            required
                            readOnly={isSaved}
                          />
                        </Grid>
                        <Grid item xs={3} className={classes.item}>
                          <TextInput
                            module={MODULE_NAME}
                            label="ticket.manualIndividual.lastName"
                            value={manualIndividual.lastName || EMPTY_STRING}
                            onChange={(v) => this.updateManualIndividual('lastName', v)}
                            required
                            readOnly={isSaved}
                          />
                        </Grid>
                        <Grid item xs={3} className={classes.item}>
                          <PublishedComponent
                            pubRef="core.DatePicker"
                            module={MODULE_NAME}
                            label="ticket.manualIndividual.dob"
                            value={manualIndividual.dob || null}
                            onChange={(v) => this.updateManualIndividual('dob', v)}
                            readOnly={isSaved}
                          />
                        </Grid>
                        <Grid item xs={3} className={classes.item}>
                          <TextInput
                            module={MODULE_NAME}
                            label="ticket.manualIndividual.phone"
                            value={manualIndividual.phone || EMPTY_STRING}
                            onChange={(v) => this.updateManualIndividual('phone', v)}
                            readOnly={isSaved}
                          />
                        </Grid>
                        <Grid item xs={3} className={classes.item}>
                          <TextInput
                            module={MODULE_NAME}
                            label="ticket.manualIndividual.nationalId"
                            value={manualIndividual.nationalId || EMPTY_STRING}
                            onChange={(v) => this.updateManualIndividual('nationalId', v)}
                            readOnly={isSaved}
                          />
                        </Grid>
                        <Grid item xs={12} className={classes.item}>
                          <Typography variant="caption" color="textSecondary">
                            <FormattedMessage
                              module={MODULE_NAME}
                              id="ticket.manualIndividual.note"
                            />
                          </Typography>
                        </Grid>
                      </>
                    )}
                  </>
                )}
                {grievantType === 'beneficiary' && (
                  <>
                    <Grid item xs={3} className={classes.item}>
                      <PublishedComponent
                        pubRef="socialProtection.BenefitPlanPicker"
                        withNull
                        withLabel
                        label={phaseLabel}
                        type={benefitPlanAccessControlEnabled
                          ? BENEFIT_PLAN_TYPE.EVERY_TYPE
                          : BENEFIT_PLAN_TYPE.GROUP}
                        value={benefitPlan}
                        onChange={(v) => this.updateBenefitPlan('benefitPlan', v)}
                        required={benefitPlanAccessControlEnabled}
                        readOnly={isSaved}
                      />
                    </Grid>
                    {benefitPlan && !isIndividualBenefitPlan && locationEnabled && (
                      <GrievanceLocationFilters
                        classes={classes}
                        levels={configuredLevels}
                        selectedLocations={selectedLocations}
                        benefitPlanId={toRawId(benefitPlan.id)}
                        onChange={this.updateLocation}
                        readOnly={isSaved}
                      />
                    )}
                    {benefitPlan && !isIndividualBenefitPlan && (
                      <Grid item xs={3} className={classes.item}>
                        <PublishedComponent
                          pubRef="projectSocialProtection.ProjectPicker"
                          benefitPlanId={toRawId(benefitPlan.id)}
                          parentLocation={projectLocationFilters.parentLocation}
                          microCatchment={projectLocationFilters.microCatchment}
                          hotspot={projectLocationFilters.hotspot}
                          multiple={false}
                          withLabel
                          label={formatMessage(intl, MODULE_NAME, 'ticket.project')}
                          value={project}
                          onChange={(v) => this.updateProject(v)}
                          readOnly={isSaved
                            || (locationEnabled && !requiredLocationsSelected)}
                        />
                      </Grid>
                    )}
                    {project && (
                      <Grid item xs={3} className={classes.item}>
                        <ProjectHouseholdPicker
                          project={project}
                          value={household}
                          onChange={(v) => this.updateHousehold(v)}
                          readOnly={isSaved}
                        />
                      </Grid>
                    )}
                    {household && (
                      <Grid item xs={3} className={classes.item}>
                        <HouseholdMemberPicker
                          group={household.group}
                          value={stateEdited.reporter}
                          label={formatMessage(intl, MODULE_NAME, 'ticket.householdMember.label')}
                          onChange={(v) => this.updateAttribute('reporter', v)}
                          readOnly={isSaved}
                        />
                      </Grid>
                    )}
                    {benefitPlanAccessControlEnabled && isIndividualBenefitPlan && (
                      <Grid item xs={3} className={classes.item}>
                        <PublishedComponent
                          pubRef="socialProtection.BeneficiaryPicker"
                          value={stateEdited.reporter}
                          label={formatMessage(intl, MODULE_NAME, 'ticket.householdMember.label')}
                          onChange={(v) => this.updateAttribute('reporter', v)}
                          benefitPlan={benefitPlan}
                          required
                          readOnly={isSaved}
                        />
                      </Grid>
                    )}
                  </>
                )}
                {grievantType === 'user' && (
                  <Grid item xs={6} className={classes.item}>
                    <PublishedComponent
                      pubRef="admin.UserPicker"
                      value={stateEdited.reporter}
                      label={formatMessage(intl, MODULE_NAME, 'ticket.householdMember.label')}
                      onChange={(v) => this.updateAttribute('reporter', v)}
                      benefitPlan={benefitPlan}
                      readOnly={isSaved}
                    />
                  </Grid>
                )}
              </Grid>
              <Divider />
              <Grid container className={classes.item}>
                {(grievantType === 'beneficiary'
                  || (grievantType === 'individual' && individualEntryMode === 'existing'))
                  && stateEdited.reporter && (
                  <ReporterDerivedPanel
                    participantFields={this.props.grievanceConfig?.participantFields}
                    reporter={stateEdited.reporter}
                    reporterType={grievantType === 'beneficiary' && isIndividualBenefitPlan
                      ? 'beneficiary'
                      : 'individual'}
                    benefitPlan={grievantType === 'beneficiary'
                      && benefitPlanAccessControlEnabled ? benefitPlan : null}
                    project={grievantType === 'beneficiary' && !isIndividualBenefitPlan
                      ? project
                      : null}
                    household={grievantType === 'beneficiary' && !isIndividualBenefitPlan
                      ? household
                      : null}
                  />
                )}
              </Grid>
            </Paper>
          </Grid>
        </Grid>

        <Grid container>
          <Grid item xs={12}>
            <Paper className={classes.paper}>
              <Grid container className={classes.tableTitle}>
                <Grid item xs={12} className={classes.tableTitle}>
                  <Typography>
                    <FormattedMessage module={MODULE_NAME} id={titletwo} values={titleParams} />
                  </Typography>
                </Grid>
              </Grid>
              <Divider />
              <Grid container className={classes.item}>
                <Grid item xs={6} className={classes.item}>
                  <TextInput
                    label="ticket.title"
                    value={stateEdited.title}
                    onChange={(v) => this.updateAttribute('title', v)}
                    required
                    readOnly={isSaved}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="core.DatePicker"
                    label="ticket.dateOfIncident"
                    value={stateEdited.dateOfIncident}
                    required={false}
                    onChange={(v) => this.updateAttribute('dateOfIncident', v)}
                    readOnly={isSaved}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.DropDownCategoryPicker"
                    value={stateEdited.category}
                    onChange={(v) => this.updateAttribute('category', v)}
                    required={false}
                    readOnly={isSaved}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.ChannelPicker"
                    value={stateEdited.channel}
                    onChange={(v) => this.updateAttribute('channel', v)}
                    required
                    readOnly={isSaved}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.TicketPriorityPicker"
                    value={stateEdited.priority}
                    onChange={(v) => this.updateAttribute('priority', v)}
                    required={false}
                    readOnly={isSaved}
                  />
                </Grid>
                <Grid item xs={6} className={classes.item}>
                  <PublishedComponent
                    pubRef="grievanceSocialProtection.AttendingStaffPicker"
                    category={stateEdited.category}
                    value={stateEdited.attendingStaff}
                    onChange={(v) => this.updateAttribute('attendingStaff', v)}
                    readOnly={isSaved}
                  />
                </Grid>
                {requiresWageAmount && (
                  <Grid item xs={6} className={classes.item}>
                    <NumberInput
                      module={MODULE_NAME}
                      label="ticket.wageAmount"
                      value={stateEdited.wageAmount}
                      onChange={(v) => this.updateAttribute('wageAmount', v)}
                      min={0}
                      readOnly={isSaved}
                    />
                  </Grid>
                )}
                <Grid item xs={12} className={classes.item}>
                  <TextInput
                    label="ticket.ticketDescription"
                    value={stateEdited.description}
                    onChange={(v) => this.updateAttribute('description', v)}
                    required={false}
                    readOnly={isSaved}
                  />
                </Grid>
              </Grid>
            </Paper>
          </Grid>
        </Grid>

        <Grid container justify="flex-end" spacing={1} className={classes.item}>
          <Grid item>
            <Button
              variant="outlined"
              startIcon={<Cancel />}
              onClick={this.goToList}
            >
              <FormattedMessage module={MODULE_NAME} id="ticket.cancelButton" />
            </Button>
          </Grid>
          <Grid item>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Save />}
              onClick={this.save}
              disabled={!this.canSave()}
            >
              <FormattedMessage module={MODULE_NAME} id="ticket.saveButton" />
            </Button>
          </Grid>
        </Grid>
      </div>
    );
  }
}

// eslint-disable-next-line no-unused-vars
const mapStateToProps = (state, props) => ({
  submittingMutation: state.grievanceSocialProtection.submittingMutation,
  mutation: state.grievanceSocialProtection.mutation,
  mutationError: state.grievanceSocialProtection.mutationError,
  grievanceConfig: state.grievanceSocialProtection.grievanceConfig,
  alert: state.core?.alert,
});

const mapDispatchToProps = (dispatch) => bindActionCreators({ createTicket, journalize, coreAlert }, dispatch);

export default withHistory(
  withModulesManager(
    injectIntl(
      withTheme(withStyles(styles)(connect(mapStateToProps, mapDispatchToProps)(AddTicketPage))),
    ),
  ),
);
