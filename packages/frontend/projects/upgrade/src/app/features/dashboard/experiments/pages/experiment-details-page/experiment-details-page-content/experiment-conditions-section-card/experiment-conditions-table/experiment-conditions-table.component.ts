import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable } from 'rxjs';
import {
  ExperimentCondition,
  ExperimentConditionRowActionEvent,
  EXPERIMENT_ROW_ACTION,
  THOMPSON_SAMPLING_WEIGHT_TOOLTIP_KEY,
} from '../../../../../../../../core/experiments/store/experiments.model';
import { SharedModule } from '../../../../../../../../shared/shared.module';
import { Prior } from 'upgrade_types';
import { ExperimentFactor } from '../../../../../../../../core/experiments/store/experiments.model';
import {
  getConditionLevelForFactor,
  sortByOrder,
} from '../../../../../../../../core/experiments/factorial-helper.service';

@Component({
  selector: 'app-experiment-conditions-table',
  imports: [
    CommonModule,
    TranslateModule,
    MatTableModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatTooltipModule,
    SharedModule,
  ],
  templateUrl: './experiment-conditions-table.component.html',
  styleUrl: './experiment-conditions-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExperimentConditionsTableComponent {
  @Input() conditions: ExperimentCondition[] = [];
  @Input() isLoading$: Observable<boolean>;
  @Input() showActions?: boolean = false;
  @Input() actionsDisabled?: boolean = false;
  @Input() actionsTooltip?: string = '';
  @Input() isThompsonSamplingExperiment = false;
  @Input() prior?: Record<string, Prior>;
  /**
   * Set for a factorial experiment: the condition column is replaced by one column per factor showing the
   * condition's level, and conditions (generated from the factors) have no row actions.
   */
  @Input() set factors(factors: ExperimentFactor[] | null | undefined) {
    this.orderedFactors = factors ? sortByOrder(factors) : null;
  }
  orderedFactors: ExperimentFactor[] | null = null;
  @Output() rowAction = new EventEmitter<ExperimentConditionRowActionEvent>();
  @Output() editWeights = new EventEmitter<ExperimentCondition[]>();
  @Output() editPrior = new EventEmitter<ExperimentCondition[]>();

  get isFactorial(): boolean {
    return !!this.orderedFactors;
  }

  get displayedColumns(): string[] {
    const algorithmColumns = this.isThompsonSamplingExperiment
      ? ['priorSuccesses', 'priorFailures', 'priorEdit']
      : ['weight', 'weightEdit'];
    if (this.isFactorial) {
      return [...this.orderedFactors.map((_factor, index) => this.factorColumnId(index)), ...algorithmColumns];
    }
    return ['condition', ...algorithmColumns, 'description', 'actions'];
  }

  factorColumnId(index: number): string {
    return `factor-${index}`;
  }

  getLevelName(condition: ExperimentCondition, factor: ExperimentFactor): string {
    return getConditionLevelForFactor(condition, factor)?.name ?? '';
  }

  readonly WEIGHT_ADAPTIVE_TOOLTIP_KEY = THOMPSON_SAMPLING_WEIGHT_TOOLTIP_KEY;

  CONDITION_TRANSLATION_KEYS = {
    CONDITION: 'experiments.details.conditions.condition.text',
    DESCRIPTION: 'experiments.details.conditions.description.text',
    WEIGHT: 'experiments.details.conditions.weight.text',
    PRIOR_SUCCESSES: 'experiments.details.conditions.prior-successes.text',
    PRIOR_FAILURES: 'experiments.details.conditions.prior-failures.text',
    ACTIONS: 'experiments.details.conditions.actions.text',
  };

  getPriorSuccesses(condition: ExperimentCondition): number {
    return this.prior?.[condition.id]?.success ?? 1;
  }

  getPriorFailures(condition: ExperimentCondition): number {
    return this.prior?.[condition.id]?.failure ?? 1;
  }

  onEditButtonClick(condition: ExperimentCondition): void {
    this.rowAction.emit({ action: EXPERIMENT_ROW_ACTION.EDIT, condition });
  }

  onDeleteButtonClick(condition: ExperimentCondition): void {
    this.rowAction.emit({ action: EXPERIMENT_ROW_ACTION.DELETE, condition });
  }

  onEditWeightsClick(): void {
    this.editWeights.emit(this.conditions);
  }

  onEditPriorClick(): void {
    this.editPrior.emit(this.conditions);
  }
}
