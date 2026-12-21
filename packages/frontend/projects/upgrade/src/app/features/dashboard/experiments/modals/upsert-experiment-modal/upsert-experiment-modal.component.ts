import { ChangeDetectionStrategy, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AsyncPipe, CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject, Observable, Subscription, combineLatestWith, map, startWith, take } from 'rxjs';
import { isEqual } from 'lodash';
import { CommonModalComponent, CommonLearnMoreLinkComponent } from '@shared-component-lib';
import { CommonTagInputType } from '../../../../../core/feature-flags/store/feature-flags.model';
import { CommonTagsInputComponent } from '@shared-component-lib/common-tag-input/common-tag-input.component';
import { ExperimentService } from '../../../../../core/experiments/experiments.service';
import {
  UPSERT_EXPERIMENT_ACTION,
  UpsertExperimentParams,
  Experiment,
  ExperimentVM,
  IContextMetaData,
  ExperimentFormData,
  AddExperimentRequest,
  UpdateExperimentRequest,
} from '../../../../../core/experiments/store/experiments.model';
import { CommonFormHelpersService } from '../../../../../shared/services/common-form-helpers.service';
import {
  ASSIGNMENT_UNIT,
  CONSISTENCY_RULE,
  CONDITION_ORDER,
  ASSIGNMENT_ALGORITHM,
  EXPERIMENT_STATE,
  FILTER_MODE,
  POST_EXPERIMENT_RULE,
  ASSIGNMENT_ALGORITHM_DISPLAY_MAP,
  EXPERIMENT_TYPE,
} from 'upgrade_types';
import { CommonModalConfig } from '@shared-component-lib/common-modal/common-modal.types';
import { StratificationFactorsService } from '../../../../../core/stratification-factors/stratification-factors.service';
import { SharedModule } from '../../../../../shared/shared.module';
import { TsConfigurablePolicyParametersFormComponent } from './ts-configurable-policy-parameters-form/ts-configurable-policy-parameters-form.component';
import {
  cloneFactorialDesignWithNewIds,
  isFactorialExperiment,
} from '../../../../../core/experiments/factorial-helper.service';
import { ThompsonSamplingHelperService } from '../../../../../core/experiments/thompson-sampling-helper.service';
import { ThompsonSamplingConfigDTO } from '../../../../../core/experiments/store/experiments.model';

@Component({
  selector: 'upsert-experiment-modal',
  imports: [
    CommonModalComponent,
    CommonLearnMoreLinkComponent,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSelectModule,
    MatRadioModule,
    CommonModule,
    ReactiveFormsModule,
    TranslateModule,
    CommonTagsInputComponent,
    AsyncPipe,
    SharedModule,
    TsConfigurablePolicyParametersFormComponent,
  ],
  templateUrl: './upsert-experiment-modal.component.html',
  styleUrl: './upsert-experiment-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpsertExperimentModalComponent implements OnInit, OnDestroy {
  isLoadingUpsertExperiment$ = this.experimentService.isLoadingExperiment$;
  selectedExperiment$ = this.experimentService.selectedExperiment$;
  contextMetaData$ = this.experimentService.contextMetaData$;
  allContexts: string[] = [];

  // Group types
  groupTypes: Array<{ value: string }> = [];
  currentContext = '';

  // Stratification factors
  allStratificationFactors: Array<{ factorName: string }> = [];
  isLoadingStratificationFactors$ = this.stratificationFactorsService.isLoading$;

  subscriptions = new Subscription();
  isContextChanged = false;
  initialContext = '';
  isInitialFormValueChanged$: Observable<boolean>;
  isPrimaryButtonDisabled$: Observable<boolean>;

  initialFormValues$ = new BehaviorSubject<ExperimentFormData>(null);

  experimentForm: FormGroup;
  CommonTagInputType = CommonTagInputType;

  /**
   * Thompson Sampling config state management
   *
   * This property holds the current Thompson Sampling config and is updated in several scenarios:
   * 1. EDIT mode initialization: Set from sourceExperiment.thompsonSamplingConfig if present
   * 2. Algorithm changes: Set to defaults when switching TO Thompson Sampling (if not already set)
   * 3. Algorithm changes: Cleared when switching FROM Thompson Sampling to another algorithm
   * 4. Child form events: Updated when user modifies parameters in the child form
   *
   * The child form receives existing params via async pipe but emits updates through event handlers.
   */
  thompsonSamplingConfigFormValue: ThompsonSamplingConfigDTO;
  isTSFormValid$ = new BehaviorSubject<boolean>(true);
  isTSFormChanged$ = new BehaviorSubject<boolean>(false);
  isTSFormDisabled = false; // Set to true when experiment is in CANCELLED state

  // Enum references for template
  UPSERT_EXPERIMENT_ACTION = UPSERT_EXPERIMENT_ACTION;
  EXPERIMENT_TYPE = EXPERIMENT_TYPE;
  ASSIGNMENT_UNIT = ASSIGNMENT_UNIT;
  CONSISTENCY_RULE = CONSISTENCY_RULE;
  CONDITION_ORDER = CONDITION_ORDER;
  ASSIGNMENT_ALGORITHM = ASSIGNMENT_ALGORITHM;
  ASSIGNMENT_ALGORITHM_DISPLAY_MAP = ASSIGNMENT_ALGORITHM_DISPLAY_MAP;

  experimentTypes = [
    {
      value: EXPERIMENT_TYPE.SIMPLE,
      description: 'experiments.upsert-experiment-modal.experiment-type-simple-description.text',
      disabled: false,
    },
    {
      value: EXPERIMENT_TYPE.FACTORIAL,
      description: 'experiments.upsert-experiment-modal.experiment-type-factorial-description.text',
      disabled: false,
    },
  ];

  unitOfAssignments = [
    {
      value: ASSIGNMENT_UNIT.INDIVIDUAL,
      description: 'experiments.upsert-experiment-modal.unit-of-assignment-individual-description.text',
    },
    {
      value: ASSIGNMENT_UNIT.GROUP,
      description: 'experiments.upsert-experiment-modal.unit-of-assignment-group-description.text',
    },
    {
      value: ASSIGNMENT_UNIT.WITHIN_SUBJECTS,
      description: 'Condition will be assigned within subjects (e.g., participant sees multiple conditions).',
    },
  ];

  consistencyRules = [
    {
      value: CONSISTENCY_RULE.INDIVIDUAL,
      description: 'experiments.upsert-experiment-modal.consistency-rule-individual-description.text',
      disabled: false,
    },
    {
      value: CONSISTENCY_RULE.GROUP,
      description: 'experiments.upsert-experiment-modal.consistency-rule-group-description.text',
      disabled: false,
    },
  ];

  conditionOrders = [
    {
      value: CONDITION_ORDER.RANDOM,
      description: 'experiments.upsert-experiment-modal.condition-order-random-description.text',
    },
    {
      value: CONDITION_ORDER.RANDOM_ROUND_ROBIN,
      description: 'experiments.upsert-experiment-modal.condition-order-random-round-robin-description.text',
    },
    {
      value: CONDITION_ORDER.ORDERED_ROUND_ROBIN,
      description: 'experiments.upsert-experiment-modal.condition-order-ordered-round-robin-description.text',
    },
  ];

  assignmentAlgorithms = [
    {
      value: ASSIGNMENT_ALGORITHM.RANDOM,
      description: 'experiments.upsert-experiment-modal.assignment-algorithm-random-description.text',
    },
    {
      value: ASSIGNMENT_ALGORITHM.STRATIFIED_RANDOM_SAMPLING,
      description:
        'experiments.upsert-experiment-modal.assignment-algorithm-stratified-random-sampling-description.text',
    },
    {
      value: ASSIGNMENT_ALGORITHM.THOMPSON_SAMPLING,
      description: 'experiments.upsert-experiment-modal.assignment-algorithm-thompson-sampling-description.text',
    },
  ];

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public config: CommonModalConfig<UpsertExperimentParams>,
    public dialog: MatDialog,
    private readonly formBuilder: FormBuilder,
    private readonly experimentService: ExperimentService,
    private readonly stratificationFactorsService: StratificationFactorsService,
    private readonly thompsonSamplingHelperService: ThompsonSamplingHelperService,
    public dialogRef: MatDialogRef<UpsertExperimentModalComponent>
  ) {}

  ngOnInit(): void {
    this.experimentService.fetchContextMetaData();
    this.stratificationFactorsService.fetchStratificationFactors(true);
    this.createExperimentForm();
    this.updateAssignmentAlgorithms();

    // Set up subscriptions
    this.listenForContextMetaData();
    this.listenForStratificationFactors();

    // Disable restricted fields if editing (based on experiment state)
    if (this.config.params.action === UPSERT_EXPERIMENT_ACTION.EDIT) {
      this.disableRestrictedFields();
      this.disableExperimentTypeIfDesigned(this.config.params.sourceExperiment);
    }

    // Add listeners AFTER form is fully set up
    this.listenForIsInitialFormValueChanged();
    this.listenForPrimaryButtonDisabled();
    this.listenOnContext();
    this.listenOnAssignmentAlgorithm();
    this.listenOnUnitOfAssignment();
  }

  disableRestrictedFields(): void {
    // Subscribe to disabled fields selector
    this.subscriptions.add(
      this.experimentService.disabledExperimentFields$.pipe(take(1)).subscribe((fieldsToDisable) => {
        // Disable all fields returned by the selector
        fieldsToDisable.forEach((fieldName) => {
          this.experimentForm.get(fieldName)?.disable();
        });

        if (fieldsToDisable.includes('thompsonSamplingConfig')) {
          this.isTSFormDisabled = true;
        }
      })
    );
  }

  /**
   * Simple and factorial conditions aren't interchangeable (factorial conditions are generated from factors), so
   * the type can only change while the experiment has no conditions or factors yet.
   */
  disableExperimentTypeIfDesigned(sourceExperiment: Experiment | undefined): void {
    if (sourceExperiment?.conditions?.length || sourceExperiment?.factors?.length) {
      this.experimentForm.get('experimentType')?.disable();
    }
  }

  createExperimentForm(): void {
    const { sourceExperiment, action } = this.config.params;
    const initialValues = this.deriveInitialFormValues(sourceExperiment, action);
    this.initialContext = initialValues.appContext;

    this.experimentForm = this.formBuilder.group({
      name: [initialValues.name, Validators.required],
      description: [initialValues.description],
      appContext: [initialValues.appContext, Validators.required],
      experimentType: [initialValues.experimentType, Validators.required],
      unitOfAssignment: [initialValues.unitOfAssignment, Validators.required],
      consistencyRule: [initialValues.consistencyRule, Validators.required],
      conditionOrder: [initialValues.conditionOrder],
      assignmentAlgorithm: [initialValues.assignmentAlgorithm, Validators.required],
      stratificationFactor: [initialValues.stratificationFactor],
      groupType: [
        initialValues.groupType,
        ...(initialValues.unitOfAssignment === ASSIGNMENT_UNIT.GROUP ? [Validators.required] : []),
      ],
      tags: [initialValues.tags],
    });

    // Initialize consistency rules state based on initial unit of assignment
    this.initializeConsistencyRules(initialValues.unitOfAssignment);

    if (action === UPSERT_EXPERIMENT_ACTION.EDIT && sourceExperiment?.thompsonSamplingConfig) {
      this.thompsonSamplingConfigFormValue = sourceExperiment.thompsonSamplingConfig;
    }

    this.initialFormValues$.next(this.experimentForm.getRawValue() as ExperimentFormData);
  }

  initializeConsistencyRules(unitOfAssignment: ASSIGNMENT_UNIT): void {
    // Set initial disabled state for consistency rules based on unit of assignment
    this.consistencyRules = this.consistencyRules.map((rule) => ({
      ...rule,
      disabled: unitOfAssignment === ASSIGNMENT_UNIT.INDIVIDUAL && rule.value === CONSISTENCY_RULE.GROUP,
    }));
  }

  deriveInitialFormValues(sourceExperiment: Experiment, action: string): ExperimentFormData {
    let name = '';
    if (action === UPSERT_EXPERIMENT_ACTION.DUPLICATE) {
      name = `${sourceExperiment?.name} (COPY)`;
    }

    if (action === UPSERT_EXPERIMENT_ACTION.EDIT) {
      name = sourceExperiment?.name;
    }
    const description = sourceExperiment?.description || '';
    const appContext = sourceExperiment?.context?.[0] || '';
    const experimentType = sourceExperiment?.type === 'Factorial' ? EXPERIMENT_TYPE.FACTORIAL : EXPERIMENT_TYPE.SIMPLE;
    const unitOfAssignment = sourceExperiment?.assignmentUnit || ASSIGNMENT_UNIT.INDIVIDUAL;
    const consistencyRule = sourceExperiment?.consistencyRule || CONSISTENCY_RULE.INDIVIDUAL;
    const conditionOrder = sourceExperiment?.conditionOrder || null;
    const assignmentAlgorithm = sourceExperiment?.assignmentAlgorithm || ASSIGNMENT_ALGORITHM.RANDOM;
    const stratificationFactor = sourceExperiment?.stratificationFactor?.stratificationFactorName || null;
    const groupType = sourceExperiment?.group || null;
    const tags = sourceExperiment?.tags || [];

    return {
      name,
      description,
      appContext,
      experimentType,
      unitOfAssignment,
      consistencyRule,
      conditionOrder,
      assignmentAlgorithm,
      stratificationFactor,
      groupType,
      tags,
    };
  }

  listenForContextMetaData(): void {
    this.subscriptions.add(
      this.contextMetaData$.subscribe((contextMetaData: IContextMetaData) => {
        if (contextMetaData?.contextMetadata) {
          this.allContexts = Object.keys(contextMetaData.contextMetadata);

          // Update group types when context metadata changes
          const currentContext = this.experimentForm.get('appContext')?.value;
          if (currentContext) {
            this.currentContext = currentContext;
            this.setGroupTypes(contextMetaData);
          }
        }
      })
    );
  }

  listenOnContext(): void {
    this.subscriptions.add(
      this.experimentForm.get('appContext')?.valueChanges.subscribe((context) => {
        this.isContextChanged = context !== this.initialContext;
        this.currentContext = context;

        // Reset group type when context changes
        this.experimentForm.get('groupType')?.setValue(null);

        // Update group types based on current context metadata
        this.contextMetaData$.pipe(take(1)).subscribe((contextMetaData: IContextMetaData) => {
          if (contextMetaData) {
            this.setGroupTypes(contextMetaData);
          }
        });
      })
    );
  }

  listenForIsInitialFormValueChanged() {
    this.isInitialFormValueChanged$ = this.experimentForm.valueChanges.pipe(
      startWith(this.experimentForm.getRawValue()),
      map(() => !isEqual(this.experimentForm.getRawValue(), this.initialFormValues$.value))
    );
    this.subscriptions.add(this.isInitialFormValueChanged$.subscribe());
  }

  // Button is disabled if:
  // 1. Currently loading, OR
  // 2. Changes are required and none detected in primary or Thompson Sampling form, OR
  // 3. Either primary or Thompson Sampling form is invalid
  listenForPrimaryButtonDisabled() {
    this.isPrimaryButtonDisabled$ = this.isLoadingUpsertExperiment$.pipe(
      combineLatestWith(this.isInitialFormValueChanged$, this.isTSFormValid$, this.isTSFormChanged$),
      map(([isLoading, isInitialFormValueChanged, isTSFormValid, isTSFormChanged]) => {
        const changesRequiredToAllowSubmit = this.config.params.action !== UPSERT_EXPERIMENT_ACTION.DUPLICATE;
        const hasChanges = isInitialFormValueChanged || isTSFormChanged;
        const allFormsValid = this.experimentForm.valid && isTSFormValid;

        return isLoading || (changesRequiredToAllowSubmit && !hasChanges) || !allFormsValid;
      })
    );
    this.subscriptions.add(this.isPrimaryButtonDisabled$.subscribe());
  }

  listenForStratificationFactors(): void {
    this.subscriptions.add(
      this.stratificationFactorsService.allStratificationFactors$.subscribe((stratificationFactors) => {
        this.allStratificationFactors = stratificationFactors.map((factor) => ({
          factorName: factor.factor,
        }));

        // Update the assignment algorithms based on available stratification factors
        this.updateAssignmentAlgorithms();
      })
    );
  }

  listenOnAssignmentAlgorithm(): void {
    this.subscriptions.add(
      this.experimentForm.get('assignmentAlgorithm')?.valueChanges.subscribe((algorithm) => {
        this.validateStratificationFactorSelection(algorithm);
        // Check for Thompson Sampling changes to handle both TO and FROM transitions
        this.checkForAlgorithmChange();
      })
    );
  }

  listenOnUnitOfAssignment(): void {
    this.subscriptions.add(
      this.experimentForm.get('unitOfAssignment')?.valueChanges.subscribe((assignmentUnit) => {
        const groupTypeControl = this.experimentForm.get('groupType');
        const consistencyRuleControl = this.experimentForm.get('consistencyRule');
        const conditionOrderControl = this.experimentForm.get('conditionOrder');

        switch (assignmentUnit) {
          case ASSIGNMENT_UNIT.INDIVIDUAL:
            // Individual assignment: disable group type, enable consistency rule with default, disable condition order
            groupTypeControl?.disable();
            groupTypeControl?.clearValidators();
            groupTypeControl?.setValue(null);

            consistencyRuleControl?.enable();
            consistencyRuleControl?.setValidators([Validators.required]);
            consistencyRuleControl?.setValue(CONSISTENCY_RULE.INDIVIDUAL);

            conditionOrderControl?.disable();
            conditionOrderControl?.clearValidators();
            conditionOrderControl?.setValue(null);

            // Disable Group consistency rule for Individual assignment
            this.consistencyRules = this.consistencyRules.map((rule) => ({
              ...rule,
              disabled: rule.value === CONSISTENCY_RULE.GROUP,
            }));
            break;

          case ASSIGNMENT_UNIT.GROUP:
            // Group assignment: enable group type and consistency rule with default, disable condition order
            groupTypeControl?.enable();
            groupTypeControl?.setValidators([Validators.required]);
            // Note: groupType value will be set when group types are loaded from context metadata

            consistencyRuleControl?.enable();
            consistencyRuleControl?.setValidators([Validators.required]);
            consistencyRuleControl?.setValue(CONSISTENCY_RULE.INDIVIDUAL); // Default to Individual

            conditionOrderControl?.disable();
            conditionOrderControl?.clearValidators();
            conditionOrderControl?.setValue(null);

            // Enable all consistency rules for Group assignment
            this.consistencyRules = this.consistencyRules.map((rule) => ({
              ...rule,
              disabled: false,
            }));

            // Update group types based on current context metadata
            this.contextMetaData$.pipe(take(1)).subscribe((contextMetaData: IContextMetaData) => {
              if (contextMetaData) {
                this.setGroupTypes(contextMetaData);
              }
            });
            break;

          case ASSIGNMENT_UNIT.WITHIN_SUBJECTS:
            // Within subjects: disable group type and consistency rule, enable condition order with default
            groupTypeControl?.disable();
            groupTypeControl?.clearValidators();
            groupTypeControl?.setValue(null);

            consistencyRuleControl?.disable();
            consistencyRuleControl?.clearValidators();
            consistencyRuleControl?.setValue(null);

            conditionOrderControl?.enable();
            conditionOrderControl?.setValidators([Validators.required]);
            conditionOrderControl?.setValue(CONDITION_ORDER.RANDOM); // Default to Random
            break;
        }

        // Update validators for all controls
        groupTypeControl?.updateValueAndValidity();
        consistencyRuleControl?.updateValueAndValidity();
        conditionOrderControl?.updateValueAndValidity();

        // Thompson Sampling can't attribute rewards under Within-Subjects assignment (see
        // updateAssignmentAlgorithms()) -- disable it going forward, and bump an already-selected
        // Thompson Sampling algorithm back to Random rather than leave an invalid combination
        // sitting in the form.
        this.updateAssignmentAlgorithms();
        if (assignmentUnit === ASSIGNMENT_UNIT.WITHIN_SUBJECTS && this.isCurrentAlgorithmThompsonSampling) {
          this.experimentForm.get('assignmentAlgorithm')?.setValue(ASSIGNMENT_ALGORITHM.RANDOM);
        }
      })
    );
  }

  checkForAlgorithmChange(): void {
    if (this.isCurrentAlgorithmThompsonSampling) {
      if (!this.thompsonSamplingConfigFormValue) {
        this.thompsonSamplingConfigFormValue = this.thompsonSamplingHelperService.buildConfig(
          this.thompsonSamplingHelperService.getDefaults()
        );
      }
    } else {
      this.thompsonSamplingConfigFormValue = undefined;
      this.isTSFormValid$.next(true);
      this.isTSFormChanged$.next(false);
    }
  }

  setAlgorithmDisabled(algorithm: ASSIGNMENT_ALGORITHM, disabled: boolean): void {
    const option = this.assignmentAlgorithms.find((alg) => alg.value === algorithm);
    if (option) {
      (option as any).disabled = disabled;
    }
  }

  updateAssignmentAlgorithms(): void {
    // Switching an experiment to or from Thompson Sampling on edit isn't supported
    const isEditingExistingExperiment = this.config.params.action === UPSERT_EXPERIMENT_ACTION.EDIT;
    const wasThompsonSampling =
      isEditingExistingExperiment &&
      this.thompsonSamplingHelperService.isThompsonSamplingAlgorithm(
        this.config.params.sourceExperiment?.assignmentAlgorithm
      );

    // Disable stratified random sampling if no stratification factors are available, or if editing
    // an experiment that's already Thompson Sampling (switching away isn't allowed).
    this.setAlgorithmDisabled(
      ASSIGNMENT_ALGORITHM.STRATIFIED_RANDOM_SAMPLING,
      this.allStratificationFactors.length === 0 || wasThompsonSampling
    );

    // Disable Random for the same "already Thompson Sampling" reason as above.
    this.setAlgorithmDisabled(ASSIGNMENT_ALGORITHM.RANDOM, wasThompsonSampling);

    // Thompson Sampling can't be used with Within-Subjects assignment: that assignment unit never
    // stores a condition on the individual enrollment (it's tracked per-repeat instead), which is
    // what Thompson Sampling's reward path reads to attribute a reward to a condition. It's also
    // disabled when editing an experiment that *wasn't* created as Thompson Sampling, for the
    // switch-lock reason above.
    this.setAlgorithmDisabled(
      ASSIGNMENT_ALGORITHM.THOMPSON_SAMPLING,
      this.unitOfAssignmentValue === ASSIGNMENT_UNIT.WITHIN_SUBJECTS ||
        (isEditingExistingExperiment && !wasThompsonSampling)
    );
  }

  validateStratificationFactorSelection(algorithm: ASSIGNMENT_ALGORITHM): void {
    const stratificationFactorControl = this.experimentForm.get('stratificationFactor');

    if (algorithm === ASSIGNMENT_ALGORITHM.STRATIFIED_RANDOM_SAMPLING) {
      // Add required validator when stratified random sampling is selected
      stratificationFactorControl?.setValidators([Validators.required]);
    } else {
      // Remove validators and reset value when other algorithms are selected
      stratificationFactorControl?.clearValidators();
      stratificationFactorControl?.setValue(null);
    }

    stratificationFactorControl?.updateValueAndValidity();
  }

  get assignmentAlgorithmValue() {
    return this.experimentForm.get('assignmentAlgorithm')?.value;
  }

  get unitOfAssignmentValue() {
    return this.experimentForm.get('unitOfAssignment')?.value;
  }

  get isCurrentAlgorithmThompsonSampling(): boolean {
    return this.thompsonSamplingHelperService.isThompsonSamplingAlgorithm(this.assignmentAlgorithmValue);
  }

  /**
   * Event handlers for Thompson Sampling config child form
   *
   * These handlers receive events from the child form and update parent state:
   * - onTSConfigChange: Updates thompsonSamplingConfig with user changes
   * - onTSFormValidityChange: Updates validation state for button disable logic
   * - onTSFormChanged: Tracks if user has modified the form (for save button enable)
   */
  onTSConfigChange(params: ThompsonSamplingConfigDTO): void {
    this.thompsonSamplingConfigFormValue = params;
  }

  onTSFormValidityChange(isValid: boolean): void {
    this.isTSFormValid$.next(isValid);
  }

  onTSFormChanged(hasChanged: boolean): void {
    this.isTSFormChanged$.next(hasChanged);
  }

  // ---------------------------------------------------------------------------

  setGroupTypes(contextMetaData?: IContextMetaData): void {
    this.groupTypes = [];
    // We'll use the current subscription to get context metadata if not provided
    if (contextMetaData?.contextMetadata?.[this.currentContext]) {
      contextMetaData.contextMetadata[this.currentContext].GROUP_TYPES.forEach((groupType) => {
        this.groupTypes.push({ value: groupType });
      });
    }
  }

  onPrimaryActionBtnClicked() {
    if (this.experimentForm.valid) {
      this.sendRequest(this.config.params.action, this.config.params.sourceExperiment);
    } else {
      // If the form is invalid, manually mark all form controls as touched
      CommonFormHelpersService.triggerTouchedToDisplayErrors(this.experimentForm);
    }
  }

  sendRequest(action: UPSERT_EXPERIMENT_ACTION, sourceExperiment?: Experiment): void {
    const formData = this.experimentForm.getRawValue() as ExperimentFormData;
    if (action === UPSERT_EXPERIMENT_ACTION.ADD) {
      this.createAddRequest(formData);
    } else if (action === UPSERT_EXPERIMENT_ACTION.DUPLICATE) {
      this.createDuplicateRequest(formData, sourceExperiment);
    } else if (action === UPSERT_EXPERIMENT_ACTION.EDIT && sourceExperiment) {
      this.createEditRequest(formData, sourceExperiment);
    } else {
      console.error('UpsertExperimentModalComponent: sendRequest: Invalid action or missing sourceExperiment');
    }
  }

  createAddRequest({
    name,
    description,
    appContext,
    experimentType,
    unitOfAssignment,
    consistencyRule,
    conditionOrder,
    assignmentAlgorithm,
    stratificationFactor,
    groupType,
    tags,
  }: ExperimentFormData): void {
    const stratificationFactorObj = stratificationFactor ? { stratificationFactorName: stratificationFactor } : null;

    const experimentRequest: AddExperimentRequest = {
      // Form data
      name,
      description: description || undefined, // @IsOptional - can be undefined
      context: [appContext],
      type: experimentType,
      assignmentUnit: unitOfAssignment,
      consistencyRule: unitOfAssignment !== ASSIGNMENT_UNIT.WITHIN_SUBJECTS ? consistencyRule : undefined, // Conditional validation
      conditionOrder: unitOfAssignment === ASSIGNMENT_UNIT.WITHIN_SUBJECTS ? conditionOrder : undefined, // Conditional validation
      assignmentAlgorithm: assignmentAlgorithm || undefined, // @IsOptional
      stratificationFactor: stratificationFactorObj,
      group: unitOfAssignment === ASSIGNMENT_UNIT.GROUP ? groupType : null,
      tags,
      state: EXPERIMENT_STATE.INACTIVE,
      filterMode: FILTER_MODE.EXCLUDE_ALL,

      // Backend required fields with correct defaults
      postExperimentRule: POST_EXPERIMENT_RULE.CONTINUE,
      enrollmentCompleteCondition: undefined, // @IsOptional - can be undefined
      startOn: undefined, // @IsOptional
      endOn: undefined, // @IsOptional
      revertTo: undefined, // @IsOptional
      conditions: [], // @IsNotEmpty @IsArray - must be empty array, not undefined
      partitions: [], // @IsNotEmpty @IsArray - must be empty array, not undefined
      factors: experimentType === EXPERIMENT_TYPE.FACTORIAL ? [] : undefined, // factorial create reads factors
      conditionPayloads: undefined, // @IsOptional @IsArray - can be undefined
      queries: [], // @IsOptional @IsArray - can be undefined
      experimentSegmentInclusion: undefined, // @IsOptional @IsArray - can be undefined
      experimentSegmentExclusion: undefined, // @IsOptional @IsArray - can be undefined
      stateTimeLogs: undefined, // @IsOptional @IsArray - can be undefined
      backendVersion: undefined, // @IsOptional - can be undefined
    };

    if (this.thompsonSamplingConfigFormValue) {
      experimentRequest.thompsonSamplingConfig = this.thompsonSamplingConfigFormValue;
    }

    this.experimentService.createNewExperiment(experimentRequest);
  }

  createDuplicateRequest(
    {
      name,
      description,
      appContext,
      experimentType,
      unitOfAssignment,
      consistencyRule,
      conditionOrder,
      assignmentAlgorithm,
      stratificationFactor,
      groupType,
      tags,
    }: ExperimentFormData,
    sourceExperiment: Experiment
  ): void {
    const stratificationFactorObj = stratificationFactor ? { stratificationFactorName: stratificationFactor } : null;
    const design = this.deriveDuplicateDesign(experimentType, sourceExperiment);
    const experimentRequest: AddExperimentRequest = {
      // Form data
      name,
      description: description,
      context: [appContext],
      type: experimentType,
      assignmentUnit: unitOfAssignment,
      consistencyRule: unitOfAssignment !== ASSIGNMENT_UNIT.WITHIN_SUBJECTS ? consistencyRule : undefined, // Conditional validation
      conditionOrder: unitOfAssignment === ASSIGNMENT_UNIT.WITHIN_SUBJECTS ? conditionOrder : undefined, // Conditional validation
      assignmentAlgorithm: assignmentAlgorithm,
      stratificationFactor: stratificationFactorObj,
      group: unitOfAssignment === ASSIGNMENT_UNIT.GROUP ? groupType : null,
      tags,
      state: EXPERIMENT_STATE.INACTIVE,
      filterMode: sourceExperiment.filterMode || FILTER_MODE.EXCLUDE_ALL,

      // Backend required fields with correct defaults
      postExperimentRule: sourceExperiment.postExperimentRule || POST_EXPERIMENT_RULE.CONTINUE,
      conditions: design.conditions,
      partitions: sourceExperiment.partitions,
      factors: design.factors,
      conditionPayloads: design.conditionPayloads,
      queries: this.isContextChanged ? undefined : sourceExperiment.queries,
      experimentSegmentInclusion: this.isContextChanged ? undefined : sourceExperiment.experimentSegmentInclusion,
      experimentSegmentExclusion: this.isContextChanged ? undefined : sourceExperiment.experimentSegmentExclusion,
      backendVersion: sourceExperiment.backendVersion,
    };

    if (this.thompsonSamplingConfigFormValue) {
      experimentRequest.thompsonSamplingConfig = this.thompsonSamplingConfigFormValue;
    }

    this.experimentService.createNewExperiment(experimentRequest);
  }

  /**
   * The conditions, factors and payloads a duplicate starts with. A factorial design gets fresh factor, level and
   * level-combination ids (the backend stores those as sent, so the source's ids would collide); a type change
   * starts the duplicate with no conditions, since simple and factorial conditions aren't interchangeable.
   */
  deriveDuplicateDesign(
    experimentType: EXPERIMENT_TYPE,
    sourceExperiment: Experiment
  ): Pick<AddExperimentRequest, 'conditions' | 'factors' | 'conditionPayloads'> {
    const sourceType = isFactorialExperiment(sourceExperiment) ? EXPERIMENT_TYPE.FACTORIAL : EXPERIMENT_TYPE.SIMPLE;
    if (experimentType !== sourceType) {
      return {
        conditions: [],
        factors: experimentType === EXPERIMENT_TYPE.FACTORIAL ? [] : undefined,
        conditionPayloads: [],
      };
    }
    if (experimentType === EXPERIMENT_TYPE.FACTORIAL) {
      const { factors, conditions } = cloneFactorialDesignWithNewIds(
        sourceExperiment.factors,
        sourceExperiment.conditions
      );
      return { conditions, factors, conditionPayloads: sourceExperiment.conditionPayloads };
    }
    return {
      conditions: sourceExperiment.conditions,
      factors: sourceExperiment.factors,
      conditionPayloads: sourceExperiment.conditionPayloads,
    };
  }

  createEditRequest(
    {
      name,
      description,
      appContext,
      experimentType,
      unitOfAssignment,
      consistencyRule,
      conditionOrder,
      assignmentAlgorithm,
      stratificationFactor,
      groupType,
      tags,
    }: ExperimentFormData,
    sourceExperiment: Experiment
  ): void {
    const stratificationFactorObj = stratificationFactor ? { stratificationFactorName: stratificationFactor } : null;

    const experimentRequest: UpdateExperimentRequest = {
      // Spread existing experiment data first
      ...sourceExperiment,

      // Override with form data
      name,
      description: description || undefined,
      context: [appContext],
      type: experimentType,
      assignmentUnit: unitOfAssignment,
      consistencyRule: unitOfAssignment !== ASSIGNMENT_UNIT.WITHIN_SUBJECTS ? consistencyRule : undefined,
      conditionOrder: unitOfAssignment === ASSIGNMENT_UNIT.WITHIN_SUBJECTS ? conditionOrder : undefined,
      assignmentAlgorithm: assignmentAlgorithm || undefined,
      stratificationFactor: stratificationFactorObj,
      group: unitOfAssignment === ASSIGNMENT_UNIT.GROUP ? groupType : null,
      tags,

      // Preserve existing state and structure
      state: sourceExperiment.state,
      filterMode: sourceExperiment.filterMode || FILTER_MODE.EXCLUDE_ALL,

      // Ensure required arrays are maintained from source
      conditions: sourceExperiment.conditions || [],
      partitions: sourceExperiment.partitions || [],

      // Preserve optional arrays from source
      factors: sourceExperiment.factors,
      conditionPayloads: sourceExperiment.conditionPayloads,
      queries: sourceExperiment.queries,
      stateTimeLogs: sourceExperiment.stateTimeLogs,

      // Backend metadata
      backendVersion: sourceExperiment.backendVersion,

      // Required backend fields with defaults if not present
      postExperimentRule: sourceExperiment.postExperimentRule || POST_EXPERIMENT_RULE.CONTINUE,
      enrollmentCompleteCondition: sourceExperiment.enrollmentCompleteCondition,
      startOn: sourceExperiment.startOn,
      endOn: sourceExperiment.endOn,
      revertTo: sourceExperiment.revertTo,
    };

    if (this.isCurrentAlgorithmThompsonSampling) {
      experimentRequest.thompsonSamplingConfig = this.thompsonSamplingConfigFormValue;
    } else {
      experimentRequest.thompsonSamplingConfig = undefined;
    }

    this.experimentService.updateExperiment(experimentRequest as unknown as ExperimentVM);
  }

  closeModal() {
    this.dialogRef.close();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }
}
