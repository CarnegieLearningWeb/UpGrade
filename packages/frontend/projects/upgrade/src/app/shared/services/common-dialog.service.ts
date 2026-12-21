import { Injectable, InjectionToken } from '@angular/core';
import { MatDialog, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import { UpsertFeatureFlagModalComponent } from '../../features/dashboard/feature-flags/modals/upsert-feature-flag-modal/upsert-feature-flag-modal.component';
import { UpsertPrivateSegmentListModalComponent } from '../../features/dashboard/segments/modals/upsert-private-segment-list-modal/upsert-private-segment-list-modal.component';
import {
  Segment,
  UPSERT_PRIVATE_SEGMENT_LIST_ACTION,
  UPSERT_SEGMENT_ACTION,
  UpsertPrivateSegmentListParams,
  UpsertSegmentParams,
} from '../../core/segments/store/segments.model';
import {
  FeatureFlag,
  ParticipantListTableRow,
  UPSERT_FEATURE_FLAG_ACTION,
  UpsertFeatureFlagParams,
} from '../../core/feature-flags/store/feature-flags.model';
import { CommonSimpleConfirmationModalComponent } from '@shared-component-lib/common-simple-confirmation-modal/common-simple-confirmation-modal.component';
import { CommonSimpleTextValidatedConfirmationModalComponent } from '@shared-component-lib/common-simple-text-validated-confirmation-modal/common-simple-text-validated-confirmation-modal.component';
import {
  CommonModalConfig,
  ModalSize,
  SimpleConfirmationModalParams,
  TextValidatedConfirmationModalParams,
} from '@shared-component-lib/common-modal/common-modal.types';
import { LIST_FILTER_MODE, SEGMENT_TYPE } from 'upgrade_types';
import { UpsertSegmentModalComponent } from '../../features/dashboard/segments/modals/upsert-segment-modal/upsert-segment-modal.component';
import {
  EXPERIMENT_IMPORT_SERVICE,
  EXPERIMENT_LIST_IMPORT_SERVICE,
  FEATURE_FLAG_IMPORT_SERVICE,
  FEATURE_FLAG_LIST_IMPORT_SERVICE,
  ImportServiceAdapter,
  SEGMENT_IMPORT_SERVICE,
  SEGMENT_LIST_IMPORT_SERVICE,
} from '@shared-component-lib/common-import-modal/common-import-type-adapters';
import { CommonImportModalComponent } from '@shared-component-lib/common-import-modal/common-import-modal.component';
import { DeleteSegmentModalComponent } from '../../features/dashboard/segments/modals/delete-segment-modal/delete-segment-modal.component';
import { UpsertExperimentModalComponent } from '../../features/dashboard/experiments/modals/upsert-experiment-modal/upsert-experiment-modal.component';
import { UpsertDecisionPointModalComponent } from '../../features/dashboard/experiments/modals/upsert-decision-point-modal/upsert-decision-point-modal.component';
import { UpsertConditionModalComponent } from '../../features/dashboard/experiments/modals/upsert-condition-modal/upsert-condition-modal.component';
import {
  UpsertFactorModalComponent,
  UpsertFactorModalParams,
} from '../../features/dashboard/experiments/modals/upsert-factor-modal/upsert-factor-modal.component';
import { UpsertMetricModalComponent } from '../../features/dashboard/experiments/modals/upsert-metric-modal/upsert-metric-modal.component';
import {
  PauseExperimentModalComponent,
  PauseExperimentModalParams,
  PauseExperimentModalResult,
} from '../../features/dashboard/experiments/modals/pause-experiment-modal/pause-experiment-modal.component';
import {
  UPSERT_EXPERIMENT_ACTION,
  ExperimentDecisionPoint,
  ExperimentCondition,
  ExperimentConditionPayload,
  ExperimentFactor,
  ExperimentQueryDTO,
  Experiment,
  UpsertExperimentParams,
  WeightingMethod,
  POST_EXPERIMENT_RULE,
  PAUSE_BEHAVIOR_MODAL_MODE,
} from '../../core/experiments/store/experiments.model';
import {
  ConditionWeightUpdate,
  EditConditionWeightsModalComponent,
} from '../../features/dashboard/experiments/modals/edit-condition-weights-modal/edit-condition-weights-modal.component';
import {
  ConditionPriorUpdate,
  EditConditionPriorModalComponent,
} from '../../features/dashboard/experiments/modals/edit-condition-prior-modal/edit-condition-prior-modal.component';
import { Prior } from 'upgrade_types';
import {
  EditPayloadModalComponent,
  EditPayloadModalParams,
} from '../../features/dashboard/experiments/modals/edit-payload-modal/edit-payload-modal.component';
import { Observable } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { BatchDeleteEntity } from 'upgrade_types';
import { BatchDeleteSnapshot } from '../../core/batch-actions/batch-actions.models';

export interface ImportModalParams {
  importTypeAdapterToken: InjectionToken<ImportServiceAdapter>;
  messageKey: string; // Translation key for import message
  warningMessageKey: string; // Translation key for warning message
  incompatibleMessageKey: string; // Translation key for incompatible message
  flagId?: string; // for feature flag list import
  experimentId?: string; // for experiment list import
  segmentId?: string; // for segment list import
  filterType?: LIST_FILTER_MODE; // for list import (specifies filter mode)
}

export interface UpsertDecisionPointModalParams {
  sourceDecisionPoint: ExperimentDecisionPoint | null;
  action: UPSERT_EXPERIMENT_ACTION;
  experimentId: string;
  context: string;
}

export interface UpsertConditionModalParams {
  sourceCondition: ExperimentCondition | null;
  action: UPSERT_EXPERIMENT_ACTION;
  experimentId: string;
  context: string;
}

export interface UpsertMetricModalParams {
  sourceQuery: ExperimentQueryDTO | null;
  action: UPSERT_EXPERIMENT_ACTION;
  experimentId: string;
}

@Injectable({
  providedIn: 'root',
})
export class DialogService {
  constructor(private dialog: MatDialog, private translate: TranslateService) {}

  openBatchDeleteModal(entity: BatchDeleteEntity, snapshot: BatchDeleteSnapshot) {
    const config: CommonModalConfig<TextValidatedConfirmationModalParams> = {
      title: `batch-delete.dialog.${entity}.title`,
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: this.translate.instant(
          `batch-delete.dialog.${entity}.${snapshot.items.length === 1 ? 'one' : 'other'}`,
          { count: snapshot.items.length }
        ),
        validationKeyword: 'delete',
        validationPlaceholder: 'Type delete',
      },
    };
    // Restoring focus here leaves the root menu trigger's focus circle visible after Cancel or Close.
    return this.openTextValidatedConfirmationModal(config, ModalSize.SMALL, false);
  }

  openAddExperimentModal() {
    const commonModalConfig: CommonModalConfig = {
      title: 'Add Experiment',
      tagsLabel: 'experiments.upsert-experiment-modal.tags-label.text',
      tagsPlaceholder: 'experiments.upsert-experiment-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceExperiment: null,
        action: UPSERT_EXPERIMENT_ACTION.ADD,
      },
    };
    return this.openUpsertExperimentModal(commonModalConfig);
  }

  openEditExperimentModal(sourceExperiment: Experiment) {
    const commonModalConfig: CommonModalConfig<UpsertExperimentParams> = {
      title: 'Edit Experiment',
      tagsLabel: 'experiments.upsert-experiment-modal.tags-label.text',
      tagsPlaceholder: 'experiments.upsert-experiment-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceExperiment: { ...sourceExperiment },
        action: UPSERT_EXPERIMENT_ACTION.EDIT,
      },
    };
    return this.openUpsertExperimentModal(commonModalConfig);
  }

  openDuplicateExperimentModal(sourceExperiment: Experiment) {
    const commonModalConfig: CommonModalConfig<UpsertExperimentParams> = {
      title: 'Duplicate Experiment',
      tagsLabel: 'experiments.upsert-experiment-modal.tags-label.text',
      tagsPlaceholder: 'experiments.upsert-experiment-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceExperiment: { ...sourceExperiment },
        action: UPSERT_EXPERIMENT_ACTION.DUPLICATE,
      },
    };
    return this.openUpsertExperimentModal(commonModalConfig);
  }

  openUpsertExperimentModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: 'input',
      disableClose: true,
    };
    return this.dialog.open(UpsertExperimentModalComponent, config);
  }

  openAddDecisionPointModal(experimentId: string, context: string) {
    const commonModalConfig: CommonModalConfig<UpsertDecisionPointModalParams> = {
      title: 'Add Decision Point',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceDecisionPoint: null,
        action: UPSERT_EXPERIMENT_ACTION.ADD,
        experimentId,
        context,
      },
    };
    return this.openUpsertDecisionPointModal(commonModalConfig);
  }

  openEditDecisionPointModal(sourceDecisionPoint: ExperimentDecisionPoint, experimentId: string, context: string) {
    const commonModalConfig: CommonModalConfig<UpsertDecisionPointModalParams> = {
      title: 'Edit Decision Point',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceDecisionPoint: { ...sourceDecisionPoint },
        action: UPSERT_EXPERIMENT_ACTION.EDIT,
        experimentId,
        context,
      },
    };
    return this.openUpsertDecisionPointModal(commonModalConfig);
  }

  openUpsertDecisionPointModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: false,
      disableClose: true,
    };
    return this.dialog.open(UpsertDecisionPointModalComponent, config);
  }

  openAddConditionModal(experimentId: string, context: string) {
    const commonModalConfig: CommonModalConfig<UpsertConditionModalParams> = {
      title: 'Add Condition',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceCondition: null,
        action: UPSERT_EXPERIMENT_ACTION.ADD,
        experimentId,
        context,
      },
    };
    return this.openUpsertConditionModal(commonModalConfig);
  }

  openEditConditionModal(sourceCondition: ExperimentCondition, experimentId: string, context: string) {
    const commonModalConfig: CommonModalConfig<UpsertConditionModalParams> = {
      title: 'Edit Condition',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceCondition: { ...sourceCondition },
        action: UPSERT_EXPERIMENT_ACTION.EDIT,
        experimentId,
        context,
      },
    };
    return this.openUpsertConditionModal(commonModalConfig);
  }

  openUpsertConditionModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: false,
      disableClose: true,
    };
    return this.dialog.open(UpsertConditionModalComponent, config);
  }

  openAddFactorModal(otherFactorNames: string[]) {
    const commonModalConfig: CommonModalConfig<UpsertFactorModalParams> = {
      title: 'Add Factor',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: { sourceFactor: null, action: UPSERT_EXPERIMENT_ACTION.ADD, otherFactorNames },
    };
    return this.openUpsertFactorModal(commonModalConfig);
  }

  openEditFactorModal(sourceFactor: ExperimentFactor, otherFactorNames: string[]) {
    const commonModalConfig: CommonModalConfig<UpsertFactorModalParams> = {
      title: 'Edit Factor',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: { sourceFactor: { ...sourceFactor }, action: UPSERT_EXPERIMENT_ACTION.EDIT, otherFactorNames },
    };
    return this.openUpsertFactorModal(commonModalConfig);
  }

  openUpsertFactorModal(commonModalConfig: CommonModalConfig<UpsertFactorModalParams>) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: false,
      disableClose: true,
    };
    return this.dialog.open(UpsertFactorModalComponent, config);
  }

  openDeleteFactorModal(factorName: string) {
    const deleteFactorModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Delete Factor',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete the factor "${factorName}"?`,
        subMessage: 'Its levels are removed and the conditions are regenerated from the remaining factors.',
        subMessageClass: 'warn',
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteFactorModalConfig, ModalSize.SMALL);
  }

  openEditPayloadModal(payload: ExperimentConditionPayload): MatDialogRef<EditPayloadModalComponent> {
    const commonModalConfig: CommonModalConfig<EditPayloadModalParams> = {
      title: 'Edit Payload',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        payload: { ...payload },
      },
    };

    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: 'input',
      disableClose: true,
    };

    return this.dialog.open(EditPayloadModalComponent, config);
  }

  openAddMetricModal(experimentId: string) {
    const commonModalConfig: CommonModalConfig<UpsertMetricModalParams> = {
      title: 'Add Metric',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceQuery: null,
        action: UPSERT_EXPERIMENT_ACTION.ADD,
        experimentId,
      },
    };
    return this.openUpsertMetricModal(commonModalConfig);
  }

  openEditMetricModal(sourceQuery: ExperimentQueryDTO, experimentId: string) {
    const commonModalConfig: CommonModalConfig<UpsertMetricModalParams> = {
      title: 'Edit Metric',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceQuery: { ...sourceQuery },
        action: UPSERT_EXPERIMENT_ACTION.EDIT,
        experimentId,
      },
    };
    return this.openUpsertMetricModal(commonModalConfig);
  }

  openUpsertMetricModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: false,
      disableClose: true,
    };
    return this.dialog.open(UpsertMetricModalComponent, config);
  }

  // feature flag modal ---------------------------------------- //
  openAddFeatureFlagModal() {
    const commonModalConfig: CommonModalConfig = {
      title: 'Add Feature Flag',
      tagsLabel: 'feature-flags.upsert-flag-modal.tags-label.text',
      tagsPlaceholder: 'feature-flags.upsert-flag-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceFlag: null,
        action: UPSERT_FEATURE_FLAG_ACTION.ADD,
      },
    };
    return this.openUpsertFeatureFlagModal(commonModalConfig);
  }

  openEditFeatureFlagModal(sourceFlag: FeatureFlag) {
    const commonModalConfig: CommonModalConfig<UpsertFeatureFlagParams> = {
      title: 'Edit Feature Flag',
      tagsLabel: 'feature-flags.upsert-flag-modal.tags-label.text',
      tagsPlaceholder: 'feature-flags.upsert-flag-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceFlag: { ...sourceFlag },
        action: UPSERT_FEATURE_FLAG_ACTION.EDIT,
      },
    };
    return this.openUpsertFeatureFlagModal(commonModalConfig);
  }

  openDuplicateFeatureFlagModal(sourceFlag: FeatureFlag) {
    const commonModalConfig: CommonModalConfig = {
      title: 'Duplicate Feature Flag',
      tagsLabel: 'feature-flags.upsert-flag-modal.tags-label.text',
      tagsPlaceholder: 'feature-flags.upsert-flag-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Add',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceFlag: { ...sourceFlag },
        action: UPSERT_FEATURE_FLAG_ACTION.DUPLICATE,
      },
    };
    return this.openUpsertFeatureFlagModal(commonModalConfig);
  }

  openEnableFeatureFlagConfirmModel(flagName: string) {
    const enableFlagStatusModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Enable Feature Flag',
      primaryActionBtnLabel: 'Enable',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to enable "${flagName}"?`,
        subMessage: '* Only the enabled include lists will be affected.',
        subMessageClass: 'info',
      },
    };

    return this.openSimpleCommonConfirmationModal(enableFlagStatusModalConfig, ModalSize.MEDIUM);
  }

  openDisableFeatureFlagConfirmModel(flagName: string) {
    const disableFlagStatusModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Disable Feature Flag',
      primaryActionBtnLabel: 'Disable',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to disable "${flagName}"?`,
        subMessage: '* All enabled include lists will be disabled.',
        subMessageClass: 'warn',
      },
    };

    return this.openSimpleCommonConfirmationModal(disableFlagStatusModalConfig, ModalSize.MEDIUM);
  }

  openEnableIncludeAllConfirmModel() {
    const enableIncludeAllModalConfig: CommonModalConfig = {
      title: 'Enable Include All',
      primaryActionBtnLabel: 'Enable',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: 'Are you sure you want to enable "Include All"?',
        subMessage: '* Enabling this will include all participants except those explicitly excluded.',
        subMessageClass: 'info',
      },
    };

    return this.openSimpleCommonConfirmationModal(enableIncludeAllModalConfig, ModalSize.MEDIUM);
  }

  openDisableIncludeAllConfirmModal() {
    const disableIncludeAllModalConfig: CommonModalConfig = {
      title: 'Disable Include All',
      primaryActionBtnLabel: 'Disable',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: 'Are you sure you want to disable "Include All"?',
        subMessage: '* Disabling this will revert to the previously defined include lists, if any.',
        subMessageClass: 'warn',
      },
    };

    return this.openSimpleCommonConfirmationModal(disableIncludeAllModalConfig, ModalSize.MEDIUM);
  }

  openUpsertFeatureFlagModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: 'input',
      disableClose: true,
    };
    return this.dialog.open(UpsertFeatureFlagModalComponent, config);
  }

  openFeatureFlagAddIncludeListModal(appContext: string, flagId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Add Include List',
      nameHint: 'feature-flags.upsert-include-list-modal.name-hint.text',
      valuesLabel: 'feature-flags.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'feature-flags.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList: null,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.ADD_FLAG_INCLUDE_LIST,
        id: flagId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openFeatureFlagEditIncludeListModal(sourceList: ParticipantListTableRow, appContext: string, flagId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Edit Include List',
      nameHint: 'feature-flags.upsert-include-list-modal.name-hint.text',
      valuesLabel: 'feature-flags.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'feature-flags.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.EDIT_FLAG_INCLUDE_LIST,
        id: flagId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openFeatureFlagAddExcludeListModal(appContext: string, flagId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Add Exclude List',
      nameHint: 'feature-flags.upsert-exclude-list-modal.name-hint.text',
      valuesLabel: 'feature-flags.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'feature-flags.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList: null,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.ADD_FLAG_EXCLUDE_LIST,
        id: flagId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openFeatureFlagEditExcludeListModal(sourceList: ParticipantListTableRow, appContext: string, flagId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Edit Exclude List',
      nameHint: 'feature-flags.upsert-exclude-list-modal.name-hint.text',
      valuesLabel: 'feature-flags.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'feature-flags.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.EDIT_FLAG_EXCLUDE_LIST,
        id: flagId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openExperimentAddIncludeListModal(appContext: string, experimentId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Add Include List',
      nameHint: 'experiments.upsert-include-list-modal.name-hint.text',
      valuesLabel: 'experiments.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'experiments.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList: null,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.ADD_EXPERIMENT_INCLUDE_LIST,
        id: experimentId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openExperimentEditIncludeListModal(sourceList: ParticipantListTableRow, appContext: string, experimentId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Edit Include List',
      nameHint: 'experiments.upsert-include-list-modal.name-hint.text',
      valuesLabel: 'experiments.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'experiments.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.EDIT_EXPERIMENT_INCLUDE_LIST,
        id: experimentId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openExperimentAddExcludeListModal(appContext: string, experimentId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Add Exclude List',
      nameHint: 'experiments.upsert-exclude-list-modal.name-hint.text',
      valuesLabel: 'experiments.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'experiments.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList: null,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.ADD_EXPERIMENT_EXCLUDE_LIST,
        id: experimentId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openExperimentEditExcludeListModal(sourceList: ParticipantListTableRow, appContext: string, experimentId: string) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: 'Edit Exclude List',
      nameHint: 'experiments.upsert-exclude-list-modal.name-hint.text',
      valuesLabel: 'experiments.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'experiments.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.EDIT_EXPERIMENT_EXCLUDE_LIST,
        id: experimentId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openEditConditionWeightsModal(
    conditions: ExperimentCondition[],
    weightingMethod: WeightingMethod
  ): Observable<ConditionWeightUpdate[]> {
    const dialogRef = this.dialog.open(EditConditionWeightsModalComponent, {
      panelClass: ['experiment-modal', 'modal-shadow'],
      hasBackdrop: true,
      autoFocus: false,
      restoreFocus: false,
      backdropClass: 'modal-backdrop',
      width: ModalSize.STANDARD,

      data: {
        title: 'experiments.edit-condition-weights-modal.title.text',
        primaryActionBtnLabel: 'Save',
        primaryActionBtnColor: 'primary',
        cancelBtnLabel: 'Cancel',
        params: {
          experimentWeightsArray: conditions.map((condition) => ({
            conditionId: condition.id,
            conditionCode: condition.conditionCode,
            assignmentWeight: condition.assignmentWeight || 0,
          })),
          weightingMethod,
        },
      },
    });

    return dialogRef.afterClosed();
  }

  openEditConditionPriorModal(
    conditions: ExperimentCondition[],
    existingPrior?: Record<string, Prior>
  ): Observable<Record<string, Prior>> {
    const conditionPriorUpdates: ConditionPriorUpdate[] = conditions.map((condition) => ({
      conditionId: condition.id,
      conditionCode: condition.conditionCode,
      successes: existingPrior?.[condition.id]?.success ?? 1,
      failures: existingPrior?.[condition.id]?.failure ?? 1,
    }));

    const dialogRef = this.dialog.open(EditConditionPriorModalComponent, {
      panelClass: ['experiment-modal', 'modal-shadow'],
      hasBackdrop: true,
      autoFocus: false,
      restoreFocus: false,
      backdropClass: 'modal-backdrop',
      width: ModalSize.STANDARD,
      data: {
        title: 'experiments.edit-condition-prior-modal.title.text',
        primaryActionBtnLabel: 'Save',
        primaryActionBtnColor: 'primary',
        cancelBtnLabel: 'Cancel',
        params: { conditions: conditionPriorUpdates },
      },
    });

    return dialogRef.afterClosed();
  }

  openAddListModal(appContext: string, segmentId: string, segmentType: SEGMENT_TYPE) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE ? 'Add Exclude List' : 'Add List',
      nameHint: 'segments.upsert-list-modal.name-hint.text',
      valuesLabel: 'segments.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'segments.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList: null,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.ADD_SEGMENT_LIST,
        id: segmentId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openEditListModal(
    sourceList: ParticipantListTableRow,
    appContext: string,
    segmentId: string,
    segmentType: SEGMENT_TYPE
  ) {
    const commonModalConfig: CommonModalConfig<UpsertPrivateSegmentListParams> = {
      title: segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE ? 'Edit Exclude List' : 'Edit List',
      nameHint: 'segments.upsert-list-modal.name-hint.text',
      valuesLabel: 'segments.upsert-list-modal.values-label.text',
      valuesPlaceholder: 'segments.upsert-list-modal.values-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceList,
        sourceAppContext: appContext,
        action: UPSERT_PRIVATE_SEGMENT_LIST_ACTION.EDIT_SEGMENT_LIST,
        id: segmentId,
      },
    };
    return this.openUpsertPrivateSegmentListModal(commonModalConfig);
  }

  openUpsertPrivateSegmentListModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      height: 'auto',
      autoFocus: 'first-heading',
      disableClose: true,
    };
    return this.dialog.open(UpsertPrivateSegmentListModalComponent, config);
  }

  openEnableIncludeListModal(segmentName: string) {
    const enableIncludeListModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Enable Include List',
      primaryActionBtnLabel: 'Enable',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to enable "${segmentName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(enableIncludeListModalConfig, ModalSize.SMALL);
  }

  openDisableIncludeListModal(segmentName: string) {
    const disableIncludeListModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Disable Include List',
      primaryActionBtnLabel: 'Disable',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to disable "${segmentName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(disableIncludeListModalConfig, ModalSize.SMALL);
  }

  openDeleteIncludeListModal(segmentName: string) {
    const deleteIncludeListModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Delete Include List',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete "${segmentName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteIncludeListModalConfig, ModalSize.SMALL);
  }

  openDeleteExcludeListModal(segmentName: string) {
    const deleteIncludeListModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Delete Exclude List',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete "${segmentName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteIncludeListModalConfig, ModalSize.SMALL);
  }

  openDeleteListModal(segmentName: string, segmentType: SEGMENT_TYPE) {
    const deleteListModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE ? 'Delete Exclude List' : 'Delete List',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete "${segmentName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteListModalConfig, ModalSize.SMALL);
  }

  openDeleteFeatureFlagModal(
    flagName: string,
    isLoading$: Observable<boolean>
  ): MatDialogRef<CommonSimpleTextValidatedConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig<TextValidatedConfirmationModalParams> = {
      title: 'Delete Feature Flag',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete "${flagName}"?`,
        validationKeyword: 'delete',
        validationPlaceholder: 'Type delete',
        isLoading$,
      },
    };
    return this.openTextValidatedConfirmationModal(commonModalConfig, ModalSize.SMALL);
  }

  openDeleteExperimentModal(
    experimentName: string,
    isLoading$: Observable<boolean>
  ): MatDialogRef<CommonSimpleTextValidatedConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig<TextValidatedConfirmationModalParams> = {
      title: 'Delete Experiment',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete "${experimentName}"?`,
        validationKeyword: 'delete',
        validationPlaceholder: 'Type delete',
        isLoading$,
      },
    };
    return this.openTextValidatedConfirmationModal(commonModalConfig, ModalSize.SMALL);
  }

  openStartExperimentModal(experimentName: string): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Start Experiment',
      primaryActionBtnLabel: 'Start',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to start "${experimentName}"?`,
        subMessage: '* While the experiment is running, decision points and conditions cannot be edited.',
        subMessageClass: 'info',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openPauseExperimentModal(
    conditions: ExperimentCondition[],
    mode: PAUSE_BEHAVIOR_MODAL_MODE = PAUSE_BEHAVIOR_MODAL_MODE.PAUSE,
    experimentName?: string,
    currentPostExperimentRule?: POST_EXPERIMENT_RULE,
    currentRevertTo?: string
  ): MatDialogRef<PauseExperimentModalComponent, PauseExperimentModalResult> {
    const commonModalConfig: CommonModalConfig<PauseExperimentModalParams> = {
      title: mode === PAUSE_BEHAVIOR_MODAL_MODE.PAUSE ? 'Pause Experiment' : 'Update Pause Behavior',
      primaryActionBtnLabel: mode === PAUSE_BEHAVIOR_MODAL_MODE.PAUSE ? 'Pause' : 'Save',
      primaryActionBtnColor: 'primary', // Color overridden in modal SCSS for pause mode
      cancelBtnLabel: 'Cancel',
      params: {
        mode,
        experimentName,
        conditions,
        currentPostExperimentRule,
        currentRevertTo,
      },
    };

    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.MEDIUM,
      autoFocus: 'first-heading',
      disableClose: true,
    };

    return this.dialog.open(PauseExperimentModalComponent, config);
  }

  openResumeExperimentModal(experimentName: string): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Resume Experiment',
      primaryActionBtnLabel: 'Resume',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to resume "${experimentName}"?`,
        subMessage: '* While the experiment is running, decision points and conditions cannot be edited.',
        subMessageClass: 'info',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openStopExperimentModal(
    experimentName: string,
    isLoading$?: Observable<boolean>
  ): MatDialogRef<CommonSimpleTextValidatedConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig<TextValidatedConfirmationModalParams> = {
      title: 'Stop Experiment',
      primaryActionBtnLabel: 'Stop',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to stop "${experimentName}"?`,
        subMessage:
          '* After stopping, you cannot restart the experiment. No participants will receive experiment conditions. You can still export the experiment data and design.',
        subMessageClass: 'warn',
        validationKeyword: 'stop',
        validationPlaceholder: 'Type stop',
        isLoading$,
      },
    };
    return this.openTextValidatedConfirmationModal(commonModalConfig);
  }

  openArchiveExperimentModal(experimentName: string): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Archive Experiment',
      primaryActionBtnLabel: 'Archive',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to archive "${experimentName}"?`,
        subMessage: 'experiments.archive.archiving-info.text',
        subMessageClass: 'warn',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openDeleteDecisionPointModal(decisionPointName: string) {
    const deleteDecisionPointModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Delete Decision Point',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete decision point "${decisionPointName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteDecisionPointModalConfig, ModalSize.SMALL);
  }

  openDeleteConditionModal(conditionName: string) {
    const deleteConditionModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Delete Condition',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete the condition "${conditionName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteConditionModalConfig, ModalSize.SMALL);
  }

  openDeleteMetricModal(metricName: string) {
    const deleteMetricModalConfig: CommonModalConfig<SimpleConfirmationModalParams> = {
      title: 'Delete Metric',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
      params: {
        message: `Are you sure you want to delete the metric "${metricName}"?`,
      },
    };

    return this.openSimpleCommonConfirmationModal(deleteMetricModalConfig, ModalSize.SMALL);
  }

  openDeleteSegmentModal() {
    const commonModalConfig: CommonModalConfig = {
      title: 'Delete Segment',
      primaryActionBtnLabel: 'Delete',
      primaryActionBtnColor: 'warn',
      cancelBtnLabel: 'Cancel',
    };
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.SMALL,
      autoFocus: 'input',
      disableClose: true,
    };
    return this.dialog.open(DeleteSegmentModalComponent, config);
  }

  openExportFeatureFlagDesignModal(): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title: 'Export Feature Flag',
      primaryActionBtnLabel: 'Export',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: 'feature-flags.export-feature-flag-design.confirmation-text.text',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openExportExperimentDesignModal(): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title: 'Export Experiment',
      primaryActionBtnLabel: 'Export',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: 'experiments.export-experiment-design.confirmation-text.text',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openExportIncludeListModal(): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title: 'Export All Include Lists',
      primaryActionBtnLabel: 'Export',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: 'feature-flags.export-all-include-lists-design.confirmation-text.text',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openExportExcludeListModal(): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title: 'Export All Exclude Lists',
      primaryActionBtnLabel: 'Export',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: 'feature-flags.export-all-exclude-lists-design.confirmation-text.text',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openExportSegmentDesignModal(
    segmentType: SEGMENT_TYPE
  ): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title:
        segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE
          ? 'segments.export-global-exclude-design.confirmation-title.text'
          : 'segments.export-segment-design.confirmation-title.text',
      primaryActionBtnLabel: 'Export',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message:
          segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE
            ? 'segments.export-global-exclude-design.confirmation-message.text'
            : 'segments.export-segment-design.confirmation-message.text',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openExportSegmentListsDesignModal(
    segmentType: SEGMENT_TYPE
  ): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title:
        segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE
          ? 'segments.export-all-exclude-lists-design.confirmation-title.text'
          : 'segments.export-all-lists-design.confirmation-title.text',
      primaryActionBtnLabel: 'Export',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message:
          segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE
            ? 'segments.export-all-exclude-lists-design.confirmation-message.text'
            : 'segments.export-all-lists-design.confirmation-message.text',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }
  openEmailFeatureFlagDataModal(
    warning: string,
    subtext: string
  ): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title: 'Email Feature Flag Data',
      primaryActionBtnLabel: 'Email',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: warning,
        subMessage: subtext,
        subMessageClass: 'info',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  openEmailExperimentDataModal(
    warning: string,
    subtext: string
  ): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const commonModalConfig: CommonModalConfig = {
      title: 'Email Experiment Data',
      primaryActionBtnLabel: 'Email',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        message: warning,
        subMessage: subtext,
        subMessageClass: 'info',
      },
    };
    return this.openSimpleCommonConfirmationModal(commonModalConfig, ModalSize.MEDIUM);
  }

  // segment modal ---------------------------------------- //
  openUpsertSegmentModal(commonModalConfig: CommonModalConfig) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: 'input',
      disableClose: true,
    };
    return this.dialog.open(UpsertSegmentModalComponent, config);
  }

  openAddSegmentModal() {
    const commonModalConfig: CommonModalConfig = {
      title: 'Add Segment',
      tagsLabel: 'segments.upsert-segment-modal.tags-label.text',
      tagsPlaceholder: 'segments.upsert-segment-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceSegment: null,
        action: UPSERT_SEGMENT_ACTION.ADD,
      },
    };
    return this.openUpsertSegmentModal(commonModalConfig);
  }

  openEditSegmentModal(sourceSegment: Segment) {
    const commonModalConfig: CommonModalConfig<UpsertSegmentParams> = {
      title: sourceSegment.type === SEGMENT_TYPE.GLOBAL_EXCLUDE ? 'Edit Global Exclude' : 'Edit Segment',
      tagsLabel: 'segments.upsert-segment-modal.tags-label.text',
      tagsPlaceholder: 'segments.upsert-segment-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Save',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceSegment: { ...sourceSegment },
        action: UPSERT_SEGMENT_ACTION.EDIT,
      },
    };
    return this.openUpsertSegmentModal(commonModalConfig);
  }

  openDuplicateSegmentModal(sourceSegment: Segment) {
    const commonModalConfig: CommonModalConfig = {
      title: sourceSegment.type === SEGMENT_TYPE.GLOBAL_EXCLUDE ? 'Duplicate Global Exclude' : 'Duplicate Segment',
      tagsLabel: 'segments.upsert-segment-modal.tags-label.text',
      tagsPlaceholder: 'segments.upsert-segment-modal.tags-placeholder.text',
      primaryActionBtnLabel: 'Create',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        sourceSegment: { ...sourceSegment },
        action: UPSERT_SEGMENT_ACTION.DUPLICATE,
      },
    };
    return this.openUpsertSegmentModal(commonModalConfig);
  }

  openImportSegmentModal() {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'segments.import-segment-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: SEGMENT_IMPORT_SERVICE,
        messageKey: 'segments.import-segment.message.text',
        warningMessageKey: 'segments.import-segment-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'segments.import-segment-modal.compatibility-description.incompatible.text',
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportFeatureFlagModal() {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'feature-flags.import-flag-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: FEATURE_FLAG_IMPORT_SERVICE,
        messageKey: 'feature-flags.import-feature-flag.message.text',
        warningMessageKey: 'feature-flags.import-flag-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'feature-flags.import-flag-modal.compatibility-description.incompatible.text',
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportExperimentModal() {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'experiments.import-experiment.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: EXPERIMENT_IMPORT_SERVICE,
        messageKey: 'experiments.import-experiment.message.text',
        warningMessageKey: 'experiments.import-experiment-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'experiments.import-experiment-modal.compatibility-description.incompatible.text',
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportFeatureFlagExcludeListModal(flagId: string) {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'feature-flags.import-flag-exclude-list-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: FEATURE_FLAG_LIST_IMPORT_SERVICE,
        messageKey: 'feature-flags.import-feature-flag-list.message.text',
        warningMessageKey: 'feature-flags.import-flag-list-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'feature-flags.import-flag-list-modal.compatibility-description.incompatible.text',
        filterType: LIST_FILTER_MODE.EXCLUSION,
        flagId,
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportExperimentExcludeListModal(experimentId: string) {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'experiments.import-experiment-exclude-list-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: EXPERIMENT_LIST_IMPORT_SERVICE,
        messageKey: 'segments.import-list.message.text',
        warningMessageKey: 'segments.import-list-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'segments.import-list-modal.compatibility-description.incompatible.text',
        filterType: LIST_FILTER_MODE.EXCLUSION,
        experimentId,
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportExperimentIncludeListModal(experimentId: string) {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'experiments.import-experiment-include-list-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: EXPERIMENT_LIST_IMPORT_SERVICE,
        messageKey: 'segments.import-list.message.text',
        warningMessageKey: 'segments.import-list-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'segments.import-list-modal.compatibility-description.incompatible.text',
        filterType: LIST_FILTER_MODE.INCLUSION,
        experimentId,
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportFeatureFlagIncludeListModal(flagId: string) {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title: 'feature-flags.import-flag-include-list-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: FEATURE_FLAG_LIST_IMPORT_SERVICE,
        messageKey: 'feature-flags.import-feature-flag-list.message.text',
        warningMessageKey: 'feature-flags.import-flag-list-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'feature-flags.import-flag-list-modal.compatibility-description.incompatible.text',
        filterType: LIST_FILTER_MODE.INCLUSION,
        flagId,
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openImportSegmentListModal(segmentId: string, segmentType: SEGMENT_TYPE) {
    const commonModalConfig: CommonModalConfig<ImportModalParams> = {
      title:
        segmentType === SEGMENT_TYPE.GLOBAL_EXCLUDE
          ? 'segments.import-exclude-list-modal.title.text'
          : 'segments.import-list-modal.title.text',
      primaryActionBtnLabel: 'Import',
      primaryActionBtnColor: 'primary',
      cancelBtnLabel: 'Cancel',
      params: {
        importTypeAdapterToken: SEGMENT_LIST_IMPORT_SERVICE,
        messageKey: 'segments.import-list.message.text',
        warningMessageKey: 'segments.import-list-modal.compatibility-description.warning.text',
        incompatibleMessageKey: 'segments.import-list-modal.compatibility-description.incompatible.text',
        segmentId,
      },
    };
    return this.openCommonImportModal(commonModalConfig);
  }

  openCommonImportModal(commonModalConfig: CommonModalConfig<ImportModalParams>) {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: ModalSize.STANDARD,
      autoFocus: 'input',
      disableClose: true,
    };
    return this.dialog.open(CommonImportModalComponent, config);
  }

  openSimpleCommonConfirmationModal(
    commonModalConfig: CommonModalConfig,
    modalSize: ModalSize
  ): MatDialogRef<CommonSimpleConfirmationModalComponent, boolean> {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: modalSize,
      autoFocus: 'first-heading',
      disableClose: true,
    };

    return this.dialog.open(CommonSimpleConfirmationModalComponent, config);
  }

  openTextValidatedConfirmationModal(
    commonModalConfig: CommonModalConfig<TextValidatedConfirmationModalParams>,
    modalSize: ModalSize = ModalSize.MEDIUM,
    restoreFocus = true
  ): MatDialogRef<CommonSimpleTextValidatedConfirmationModalComponent, boolean> {
    const config: MatDialogConfig = {
      data: commonModalConfig,
      width: modalSize,
      autoFocus: 'input',
      disableClose: true,
      restoreFocus,
    };

    return this.dialog.open(CommonSimpleTextValidatedConfirmationModalComponent, config);
  }
}
