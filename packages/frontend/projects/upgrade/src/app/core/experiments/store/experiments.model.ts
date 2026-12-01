import { RootBatchDeleteState } from '../../batch-actions/batch-actions.models';
import { AppState } from '../../core.module';
import { DetailsPageError } from '@shared-component-lib/common-page-error/common-page-error.model';
import {
  CONSISTENCY_RULE,
  ASSIGNMENT_UNIT,
  POST_EXPERIMENT_RULE,
  EXPERIMENT_SEARCH_KEY,
  EXPERIMENT_SORT_KEY,
  SORT_AS_DIRECTION,
  EXPERIMENT_STATE,
  IExperimentSearchParams,
  IExperimentSortParams,
  IExperimentEnrollmentDetailStats,
  DATE_RANGE,
  IExperimentEnrollmentDetailDateStats,
  FILTER_MODE,
  EXPERIMENT_TYPE,
  PAYLOAD_TYPE,
  CONDITION_ORDER,
  ASSIGNMENT_ALGORITHM,
  REPEATED_MEASURE,
  SEGMENT_TYPE,
  IEnrollmentCompleteCondition,
  METRIC_TYPE,
  ExperimentQueryPayload,
  ExperimentQueryComparator,
  ExperimentRewardsSummary,
  ExperimentRewardsReplay,
} from 'upgrade_types';
import { Segment } from '../../segments/store/segments.model';

export interface ThompsonSamplingConfigDTO {
  scalingFactor?: number;
  warmupThreshold?: number;
  minimumDrawDifference?: number;
  batchSize?: number;
  priors?: Record<string, { success: number; failure: number }>;
}
export {
  CONSISTENCY_RULE,
  ASSIGNMENT_UNIT,
  CONDITION_ORDER,
  POST_EXPERIMENT_RULE,
  EXPERIMENT_STATE,
  IExperimentEnrollmentStats,
  EXPERIMENT_SEARCH_KEY,
  EXPERIMENT_SORT_KEY,
  SORT_AS_DIRECTION,
  IExperimentSearchParams,
  IExperimentSortParams,
  IExperimentEnrollmentDetailStats,
  DATE_RANGE,
  METRIC_TYPE,
} from 'upgrade_types';

export interface ExperimentConditionFilterOptions {
  code: string;
  id: string;
}

export interface ExperimentPartitionFilterOptions {
  id: string;
  site: string;
  target: string;
}

export interface ExperimentDateFilterOptions {
  value: DATE_RANGE;
  viewValue: string;
}

export interface IEnrollmentStatByDate {
  date: string;
  stats: IExperimentEnrollmentDetailDateStats;
}

export enum NewExperimentDialogEvents {
  CLOSE_DIALOG = 'Close Dialog',
  SEND_FORM_DATA = 'Send Form Data',
  UPDATE_EXPERIMENT = 'Update experiment',
  SAVE_DATA = 'Save Data',
}

export enum UpsertExperimentType {
  CREATE_NEW_EXPERIMENT = 'Create new experiment',
  UPDATE_EXPERIMENT = 'Update experiment',
  IMPORT_EXPERIMENT = 'Import experiment',
}

export enum ExperimentLocalStorageKeys {
  EXPERIMENT_SEARCH_STRING = 'EXPERIMENT_SEARCH_STRING',
  EXPERIMENT_SEARCH_KEY = 'EXPERIMENT_KEY_STRING',
  EXPERIMENT_SORT_KEY = 'EXPERIMENT_SORT_KEY',
  EXPERIMENT_SORT_TYPE = 'EXPERIMENT_SORT_TYPE',
}

export interface ExperimentStateInfo {
  newStatus: EXPERIMENT_STATE;
  scheduleDate?: string;
}

export interface StartExperimentValidation {
  isValid: boolean;
  reasons: string[];
}

export enum EXPERIMENT_ACTION_BUTTON_TYPE {
  START = 'start',
  PAUSE = 'pause',
  STOP = 'stop',
  RESUME = 'resume',
}

export enum PAUSE_BEHAVIOR_MODAL_MODE {
  PAUSE = 'pause',
  UPDATE = 'update',
}

/**
 * Section card types for experiment details page.
 * Used for determining which section card actions should be restricted based on experiment status.
 */
export enum EXPERIMENT_SECTION_CARD_TYPE {
  DECISION_POINTS = 'decision-points',
  FACTORS = 'factors',
  CONDITIONS = 'conditions',
  INCLUSIONS = 'inclusions',
  EXCLUSIONS = 'exclusions',
  METRICS = 'metrics',
  PAYLOADS = 'payloads',
}

/**
 * Menu actions available in experiment details overview section card.
 * Used for determining menu item visibility based on experiment status.
 */
export enum EXPERIMENT_DETAILS_PAGE_ACTIONS {
  EDIT = 'edit',
  DUPLICATE = 'duplicate',
  EXPORT_DESIGN = 'exportDesign',
  EMAIL_DATA = 'emailData',
  ARCHIVE = 'archive',
  DELETE = 'delete',
  EXPORT_STATE_CHANGE_LOGS = 'exportStateChangeLogs',
}

export interface ExperimentActionButton {
  action: EXPERIMENT_ACTION_BUTTON_TYPE;
  icon: string;
  disabled: boolean;
  disabledReasons?: string[]; // Translation keys for tooltip
  translationKey: string;
}

export interface SectionCardRestriction {
  isDisabled: boolean;
  tooltipKey?: string;
  shouldHideActions?: boolean;
}

export interface EnrollmentCompleteCondition {
  userCount: number;
  groupCount: number;
}

export interface EnrollmentByConditionOrPartitionData {
  condition?: string;
  weight?: number;
  userEnrolled: number;
  groupEnrolled: number;
  experimentPoint?: string;
  experimentId?: string;
}

export interface ExperimentCondition {
  id: string;
  name: string;
  description: string;
  conditionCode: string;
  assignmentWeight: number;
  order: number;
  createdAt: string;
  updatedAt: string;
  versionNumber: number;
  levelCombinationElements?: LevelCombinationElement[];
}

export interface ExperimentConditionForSimpleExp {
  id: string;
  name: string;
  description: string;
  conditionCode: string;
  assignmentWeight: number;
  order: number;
  createdAt: string;
  updatedAt: string;
  versionNumber: number;
}

export interface LevelCombinationElement {
  id: string;
  level: ExperimentLevel;
}

export interface ExperimentDecisionPoint {
  id: string;
  site: string;
  target: string;
  description: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  versionNumber: number;
  excludeIfReached: boolean;
  pendingActivation?: boolean;
  usedByCount?: number;
}

export interface ExperimentFactor {
  id?: string;
  name: string;
  description: string;
  order: number;
  levels: ExperimentLevel[];
}

export interface LevelsMap {
  [key: string]: ExperimentLevel;
}

export interface ExperimentLevel {
  id: string;
  name: string;
  // payload: string;
  payload: {
    type: PAYLOAD_TYPE;
    value: string;
  };
  order: number;
}

export interface ExperimentNameVM {
  id: string;
  name: string;
}

export interface ExperimentStateTimeLog {
  id: string;
  fromState: EXPERIMENT_STATE;
  toState: EXPERIMENT_STATE;
  timeLog: string;
  createdAt: string;
  updatedAt: string;
  versionNumber: number;
}

export interface SegmentNew {
  updatedAt: string;
  createdAt: string;
  versionNumber: number;
  segment: Segment;
}

export interface Experiment {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  versionNumber: number;
  state: EXPERIMENT_STATE;
  context: string[];
  startOn: string;
  consistencyRule: CONSISTENCY_RULE;
  conditionOrder: CONDITION_ORDER;
  assignmentUnit: ASSIGNMENT_UNIT;
  postExperimentRule: POST_EXPERIMENT_RULE;
  enrollmentCompleteCondition: EnrollmentCompleteCondition;
  endOn: string;
  revertTo: string;
  tags: string[];
  type: EXPERIMENT_TYPE;
  group: string;
  assignmentAlgorithm: ASSIGNMENT_ALGORITHM;
  stratificationFactor?: { stratificationFactorName: string };
  conditions: ExperimentCondition[];
  partitions: ExperimentDecisionPoint[];
  factors: ExperimentFactor[];
  conditionPayloads: ExperimentConditionPayload[];
  queries: any[];
  stateTimeLogs: ExperimentStateTimeLog[];
  filterMode: FILTER_MODE;
  experimentSegmentInclusion: SegmentNew[];
  experimentSegmentExclusion: SegmentNew[];
  groupSatisfied?: number;
  backendVersion: string;
  thompsonSamplingConfig?: ThompsonSamplingConfigDTO;
}

export interface ParticipantsMember {
  id: string;
  type: string;
}

export interface ExperimentConditionPayload {
  id?: string;
  payload: {
    type: PAYLOAD_TYPE;
    value: string;
  };
  // payload: string;
  parentCondition: string;
  decisionPoint: string;
}

export const NUMBER_OF_EXPERIMENTS = 20;

export interface ExperimentPaginationParams {
  skip: number;
  take: number;
  searchParams?: IExperimentSearchParams;
  sortParams?: IExperimentSortParams;
}

export interface ISingleContextMetadata {
  EXP_IDS: string[];
  EXP_POINTS: string[];
  GROUP_TYPES: string[];
  CONDITIONS: string[];
}
export interface IContextMetaData {
  contextMetadata: Record<string, ISingleContextMetadata>;
}

export interface IExperimentGraphInfo {
  [DATE_RANGE.LAST_SEVEN_DAYS]: IEnrollmentStatByDate[];
  [DATE_RANGE.LAST_TWO_WEEKS]: IEnrollmentStatByDate[];
  [DATE_RANGE.LAST_ONE_MONTH]: IEnrollmentStatByDate[];
  [DATE_RANGE.LAST_THREE_MONTHS]: IEnrollmentStatByDate[];
  [DATE_RANGE.LAST_SIX_MONTHS]: IEnrollmentStatByDate[];
  [DATE_RANGE.LAST_TWELVE_MONTHS]: IEnrollmentStatByDate[];
}

export interface ExperimentVM extends Experiment {
  stat?: IExperimentEnrollmentDetailStats;
  weightingMethod?: WeightingMethod;
}

export type WeightingMethod = 'equal' | 'custom';

export const WEIGHTING_METHOD = {
  EQUAL: 'equal' as WeightingMethod,
  CUSTOM: 'custom' as WeightingMethod,
} as const;

export enum UPSERT_EXPERIMENT_ACTION {
  ADD = 'add',
  EDIT = 'edit',
  DUPLICATE = 'duplicate',
}

export enum EXPERIMENT_BUTTON_ACTION {
  IMPORT = 'import experiment',
  EXPORT_ALL = 'export all experiments',
  IMPORT_INCLUDE_LIST = 'import include list',
  IMPORT_EXCLUDE_LIST = 'import exclude list',
  EXPORT_ALL_INCLUDE_LISTS = 'export all include lists',
  EXPORT_ALL_EXCLUDE_LISTS = 'export all exclude lists',
}

export interface UpsertExperimentParams {
  sourceExperiment: Experiment;
  action: UPSERT_EXPERIMENT_ACTION;
}

export interface UpsertDecisionPointParams {
  sourceDecisionPoint: ExperimentDecisionPoint;
  context: string;
  action: UPSERT_EXPERIMENT_ACTION;
  experimentId: string;
}

export interface UpsertConditionParams {
  sourceCondition: ExperimentCondition | null;
  context: string;
  action: UPSERT_EXPERIMENT_ACTION;
  experimentId: string;
}

export interface ExperimentFormData {
  name: string;
  description: string;
  appContext: string;
  experimentType: EXPERIMENT_TYPE;
  unitOfAssignment: ASSIGNMENT_UNIT;
  consistencyRule: CONSISTENCY_RULE;
  conditionOrder?: CONDITION_ORDER;
  assignmentAlgorithm: ASSIGNMENT_ALGORITHM;
  stratificationFactor?: string;
  groupType?: string;
  tags: string[];
}

export interface DecisionPointFormData {
  site: string;
  target: string;
  excludeIfReached: boolean;
}

export interface ConditionFormData {
  conditionCode: string;
  description: string;
}

export interface MetricFormData {
  metricType: METRIC_TYPE;
  metricId: string;
  displayName: string;
  metricClass?: string; // For repeatable metrics only
  metricKey?: string; // For repeatable metrics only
  aggregateStatistic?: string;
  individualStatistic?: string; // For repeatable metrics only
  comparison?: ExperimentQueryComparator;
  compareValue?: string;
  allowableDataKeys?: string[]; // For categorical metrics only
}

// Base interfaces matching backend DTO structure
export interface ExperimentConditionDTO {
  id: string;
  name?: string;
  description?: string;
  conditionCode: string;
  assignmentWeight: number;
  order: number;
  levelCombinationElements?: LevelCombinationElement[];
}

export interface ExperimentPartitionDTO {
  id: string;
  site: string;
  target: string;
  description?: string;
  order: number;
  excludeIfReached: boolean;
  pendingActivation?: boolean;
}

export interface ExperimentFactorDTO {
  id?: string;
  name: string;
  description?: string;
  order: number;
  levels: ExperimentLevel[];
}

export interface ExperimentConditionPayloadDTO {
  id?: string;
  payload: {
    type: PAYLOAD_TYPE;
    value: string;
  };
  parentCondition: string;
  decisionPoint: string;
}

export interface ExperimentQueryDTO {
  id?: string;
  name: string;
  query: ExperimentQueryPayload;
  metric: {
    key: string;
  };
  repeatedMeasure: REPEATED_MEASURE;
  order?: number | null;
}

export interface ExperimentSegmentDTO {
  segment: {
    id?: string;
    name?: string;
    description?: string;
    context?: string;
    type: SEGMENT_TYPE;
    listType?: string;
    individualForSegment?: Array<{ userId: string }>;
    groupForSegment?: Array<{ groupId: string; type: string }>;
    subSegments?: Array<{ id: string }>;
  };
}

export interface ExperimentStateTimeLogDTO {
  id: string;
  fromState: EXPERIMENT_STATE;
  toState: EXPERIMENT_STATE;
  timeLog: string;
}

// Progressive typing for different experiment creation stages
export interface DraftExperimentRequest {
  // Minimum required for saving a draft
  name: string;
  description?: string;
  context: string[];
  type: EXPERIMENT_TYPE;
  assignmentUnit: ASSIGNMENT_UNIT;
  state: EXPERIMENT_STATE;
  filterMode: FILTER_MODE;
  tags: string[];

  // Optional fields that can be filled later
  consistencyRule?: CONSISTENCY_RULE;
  conditionOrder?: CONDITION_ORDER;
  assignmentAlgorithm?: ASSIGNMENT_ALGORITHM;
  stratificationFactor?: { stratificationFactorName: string } | null;
  group?: string;
  postExperimentRule?: POST_EXPERIMENT_RULE;
  enrollmentCompleteCondition?: Partial<IEnrollmentCompleteCondition>;
  startOn?: string;
  endOn?: string;
  revertTo?: string;
  backendVersion?: string;
  thompsonSamplingConfig?: ThompsonSamplingConfigDTO;
  rewardMetricKey?: string;

  // Arrays that can be empty for drafts
  conditions?: ExperimentConditionDTO[];
  partitions?: ExperimentPartitionDTO[];
  factors?: ExperimentFactorDTO[];
  conditionPayloads?: ExperimentConditionPayloadDTO[];
  queries?: ExperimentQueryDTO[];
  experimentSegmentInclusion?: ExperimentSegmentDTO[];
  experimentSegmentExclusion?: ExperimentSegmentDTO[];
  stateTimeLogs?: ExperimentStateTimeLogDTO[];
}

export interface CompleteExperimentRequest extends DraftExperimentRequest {
  // Required fields for a complete experiment that can be activated
  consistencyRule: CONSISTENCY_RULE; // Required for non-WITHIN_SUBJECTS
  postExperimentRule: POST_EXPERIMENT_RULE;
  conditions: ExperimentConditionDTO[]; // Must have at least one condition
  partitions: ExperimentPartitionDTO[]; // Must have at least one partition
}

// Legacy type alias for backwards compatibility - consider migrating to CompleteExperimentRequest
export type AddExperimentRequest = CompleteExperimentRequest;

// UpdateExperimentRequest should extend CompleteExperimentRequest but add id and handle segment differences
export interface UpdateExperimentRequest
  extends Omit<CompleteExperimentRequest, 'experimentSegmentInclusion' | 'experimentSegmentExclusion'> {
  readonly id: string;
  // These fields might have different structure in updates vs creates
  experimentSegmentInclusion?: SegmentNew[];
  experimentSegmentExclusion?: SegmentNew[];
}

export interface UpdateExperimentFilterModeRequest {
  experiment: Experiment;
  filterMode: FILTER_MODE;
}

export interface UpdateExperimentDecisionPointsRequest {
  experiment: Experiment;
  decisionPoints: ExperimentDecisionPoint[];
}

export interface UpdateExperimentConditionsRequest {
  experiment: Experiment;
  conditions: ExperimentCondition[];
  /** A factorial factor edit, which regenerates the conditions; only changes the notification text. */
  isFactorUpdate?: boolean;
}

export interface UpdateExperimentMetricsRequest {
  experiment: Experiment;
  metrics: ExperimentQueryDTO[];
}

export const EXPERIMENT_ROOT_COLUMN_NAMES = {
  NAME: 'name',
  STATUS: 'state',
  UPDATED_AT: 'updatedAt',
  APP_CONTEXT: 'appContext',
  TAGS: 'tags',
  ENROLLMENT: 'enrollment',
};

export const EXPERIMENT_TRANSLATION_KEYS = {
  NAME: 'experiments.global-name.text',
  STATUS: 'experiments.global-status.text',
  UPDATED_AT: 'experiments.global-updated-at.text',
  APP_CONTEXT: 'experiments.global-app-context.text',
  TAGS: 'experiments.global-tags.text',
  ENROLLMENT: 'experiments.global-enrollment.text',
};

export const EXPERIMENT_OVERVIEW_LABELS = {
  DESCRIPTION: 'Description',
  APP_CONTEXT: 'App Context',
  EXPERIMENT_TYPE: 'Experiment Type',
  UNIT_OF_ASSIGNMENT: 'Unit Of Assignment',
  CONSISTENCY_RULE: 'Consistency Rule',
  ASSIGNMENT_ALGORITHM: 'Assignment Algorithm',
  ADAPTIVE_ALGORITHM_PARAMETERS: 'Adaptive Algorithm Parameters',
  TAGS: 'Tags',
} as const;

export const THOMPSON_SAMPLING_OVERVIEW_PARAM_LABELS = {
  SCALING_FACTOR: 'home.new-experiment.design.ts-configurable-policy.scaling-factor.label.text',
  BATCH_SIZE: 'home.new-experiment.design.ts-configurable-policy.batch-size.label.text',
  WARMUP_THRESHOLD: 'home.new-experiment.design.ts-configurable-policy.uniform-threshold.label.text',
  MINIMUM_DRAW_DIFFERENCE: 'home.new-experiment.design.ts-configurable-policy.tspostdiff-thresh.label.text',
};

// Shared by the conditions table and the enrollment expandable row — both hide/tooltip the weight
// column the same way for adaptive experiments, and must reference the same translation key.
export const THOMPSON_SAMPLING_WEIGHT_TOOLTIP_KEY = 'experiments.details.conditions.weight-adaptive-tooltip.text';

export const EXPERIMENT_ROOT_DISPLAYED_COLUMNS = Object.values(EXPERIMENT_ROOT_COLUMN_NAMES);

export interface ExperimentState {
  rootBatch: RootBatchDeleteState;
  // List page data - plain array preserves backend sort order
  experiments: ExperimentVM[];
  isLoadingExperiment: boolean;
  hasInitialExperimentsDataLoaded: boolean;
  isLoadingExperimentDetailStats: boolean;
  isLoadingExperimentExport: boolean;
  skipExperiment: number;
  totalExperiments: number;
  searchKey: EXPERIMENT_SEARCH_KEY;
  searchString: string;
  sortKey: EXPERIMENT_SORT_KEY;
  sortAs: SORT_AS_DIRECTION;
  stats: Record<string, IExperimentEnrollmentDetailStats>;
  graphInfo: IExperimentGraphInfo;
  graphRange: DATE_RANGE;
  isGraphInfoLoading: boolean;
  allDecisionPoints: Record<string, ExperimentDecisionPoint>;
  allExperimentNames: ExperimentNameVM[];
  contextMetaData: IContextMetaData;
  isLoadingContextMetaData: boolean;
  currentUserSelectedContext: ISingleContextMetadata;
  updatedStat?: IExperimentEnrollmentDetailStats;
  isLoadingExperimentDelete: boolean;
  isLoadingImportExperiment: boolean;
  isLoadingRewardsSummary: boolean;
  rewardsSummaries: Record<string, ExperimentRewardsSummary>;
  isLoadingRewardsReplay: boolean;
  rewardsReplays: Record<string, ExperimentRewardsReplay>;
  isLoadingUpsertPrivateSegmentList?: boolean;
  // Details page fetch error state - drives the not-found / load-failed page
  detailsPageError: DetailsPageError | null;
}

export interface State extends AppState {
  experiments: ExperimentState;
}

export interface TableEditModeDetails {
  isEditMode: boolean;
  rowIndex: number | null;
}

export interface SimpleExpMainEffectResult {
  conditionId: string;
  participantsLogged: string;
  result: string;
}

export interface FactorialExpMainEffectResult {
  levelId: string;
  participantsLogged: string;
  result: string;
}

export interface InteractionEffectResult {
  conditionId: string;
  participantsLogged: string;
  result: string;
}
export interface QueryResult {
  id: string;
  interactionEffect: InteractionEffectResult[];
  mainEffect: SimpleExpMainEffectResult[] | FactorialExpMainEffectResult[];
}

export interface MainEffectGraphData {
  name: string;
  value: number;
  extra: number;
}

export interface InteractionEffectLineChartSeriesData {
  name: string;
  value: number;
  participantsLogged: number;
}

export enum EXPERIMENT_ROW_ACTION {
  EDIT = 'edit',
  DELETE = 'delete',
}

export interface ExperimentDecisionPointRowActionEvent {
  action: EXPERIMENT_ROW_ACTION;
  decisionPoint: ExperimentDecisionPoint;
}

export interface ExperimentFactorRowActionEvent {
  action: EXPERIMENT_ROW_ACTION;
  factor: ExperimentFactor;
}

export interface ExperimentConditionRowActionEvent {
  action: EXPERIMENT_ROW_ACTION;
  condition: ExperimentCondition;
}

export interface ExperimentPayloadRowActionEvent {
  action: EXPERIMENT_ROW_ACTION;
  payload: ExperimentConditionPayload;
}

export interface ExperimentQueryRowActionEvent {
  action: EXPERIMENT_ROW_ACTION;
  query: ExperimentQueryDTO;
}

export enum EXPERIMENT_PAYLOAD_DISPLAY_TYPE {
  UNIVERSAL = 'universal',
  SPECIFIC = 'specific',
  NONE = 'none',
}

export interface InteractionEffectGraphData {
  name: string;
  series: InteractionEffectLineChartSeriesData[];
  dot: boolean;
}

export interface ExperimentSegmentListResponse extends SegmentNew {
  experiment: Experiment;
}
export interface UpsertMetricParams {
  sourceQuery: ExperimentQueryDTO | null;
  action: UPSERT_EXPERIMENT_ACTION;
  experimentId: string;
  currentContext?: string;
  experimentInfo?: ExperimentVM;
}
