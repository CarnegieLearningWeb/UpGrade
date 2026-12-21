import { ChangeDetectionStrategy, Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject, Observable, Subscription, combineLatestWith, map, startWith, take } from 'rxjs';
import isEqual from 'lodash.isequal';

import { CommonModalComponent } from '@shared-component-lib';
import { CommonModalConfig } from '@shared-component-lib/common-modal/common-modal.types';
import { ExperimentService } from '../../../../../core/experiments/experiments.service';
import {
  forbiddenFactorialCharactersValidator,
  uniqueLevelNamesValidator,
  uniqueNameValidator,
} from '../../../../../core/experiments/factorial-form-validators';
import {
  FactorFormData,
  FactorialHelperService,
  MIN_FACTOR_LEVELS,
  sortByOrder,
} from '../../../../../core/experiments/factorial-helper.service';
import {
  Experiment,
  ExperimentFactor,
  UPSERT_EXPERIMENT_ACTION,
} from '../../../../../core/experiments/store/experiments.model';
import { CommonFormHelpersService } from '../../../../../shared/services/common-form-helpers.service';
import { SharedModule } from '../../../../../shared/shared.module';

export interface UpsertFactorModalParams {
  sourceFactor: ExperimentFactor | null;
  action: UPSERT_EXPERIMENT_ACTION;
  /** Names of the experiment's other factors, for the uniqueness check. */
  otherFactorNames: string[];
}

@Component({
  selector: 'upsert-factor-modal',
  imports: [
    CommonModalComponent,
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    TranslateModule,
    SharedModule,
  ],
  templateUrl: './upsert-factor-modal.component.html',
  styleUrl: './upsert-factor-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpsertFactorModalComponent implements OnInit, OnDestroy {
  readonly MIN_FACTOR_LEVELS = MIN_FACTOR_LEVELS;

  isLoading$ = this.experimentService.isLoadingExperiment$;
  isPrimaryButtonDisabled$: Observable<boolean>;
  initialFormValues$ = new BehaviorSubject<FactorFormData>(null);
  subscriptions = new Subscription();

  factorForm: FormGroup;

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public config: CommonModalConfig<UpsertFactorModalParams>,
    private formBuilder: FormBuilder,
    private experimentService: ExperimentService,
    private factorialHelperService: FactorialHelperService,
    public dialogRef: MatDialogRef<UpsertFactorModalComponent>
  ) {}

  ngOnInit(): void {
    this.createFactorForm();
    this.listenForPrimaryButtonDisabled();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get levels(): FormArray {
    return this.factorForm.get('levels') as FormArray;
  }

  createFactorForm(): void {
    const { sourceFactor, otherFactorNames } = this.config.params;
    const sourceLevels = sortByOrder(sourceFactor?.levels);
    const levelRows = sourceLevels.length
      ? sourceLevels.map((level) => ({ id: level.id, name: level.name, payload: level.payload?.value ?? '' }))
      : Array.from({ length: MIN_FACTOR_LEVELS }, () => ({ id: null, name: '', payload: '' }));

    this.factorForm = this.formBuilder.group({
      name: [
        sourceFactor?.name ?? '',
        [Validators.required, forbiddenFactorialCharactersValidator(), uniqueNameValidator(otherFactorNames || [])],
      ],
      description: [sourceFactor?.description ?? ''],
      levels: this.formBuilder.array(
        levelRows.map((level) => this.createLevelGroup(level)),
        [Validators.minLength(MIN_FACTOR_LEVELS), uniqueLevelNamesValidator()]
      ),
    });
    this.initialFormValues$.next(this.factorForm.value);
  }

  createLevelGroup(level: { id: string | null; name: string; payload: string }): FormGroup {
    return this.formBuilder.group({
      id: [level.id],
      name: [level.name, [Validators.required, forbiddenFactorialCharactersValidator()]],
      payload: [level.payload],
    });
  }

  addLevel(): void {
    this.levels.push(this.createLevelGroup({ id: null, name: '', payload: '' }));
  }

  removeLevel(index: number): void {
    this.levels.removeAt(index);
  }

  listenForPrimaryButtonDisabled(): void {
    const formChanged$ = this.factorForm.valueChanges.pipe(
      startWith(this.factorForm.value),
      map(() => !isEqual(this.factorForm.value, this.initialFormValues$.value))
    );
    this.isPrimaryButtonDisabled$ = this.isLoading$.pipe(
      combineLatestWith(formChanged$, this.factorForm.statusChanges.pipe(startWith(this.factorForm.status))),
      map(
        ([isLoading, isChanged]) =>
          isLoading ||
          this.factorForm.invalid ||
          (!isChanged && this.config.params.action !== UPSERT_EXPERIMENT_ACTION.ADD)
      )
    );
  }

  onPrimaryActionBtnClicked(): void {
    if (this.factorForm.invalid) {
      CommonFormHelpersService.triggerTouchedToDisplayErrors(this.factorForm);
      return;
    }
    this.experimentService.selectedExperiment$.pipe(take(1)).subscribe((experiment: Experiment) => {
      if (!experiment) {
        console.error('Cannot save factor: experiment not found or not selected');
        return;
      }
      this.factorialHelperService.upsertFactor(
        experiment,
        this.factorForm.value as FactorFormData,
        this.config.params.sourceFactor
      );
      this.dialogRef.close();
    });
  }
}
