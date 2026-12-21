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
  EXPERIMENT_ROW_ACTION,
  ExperimentFactor,
  ExperimentFactorRowActionEvent,
  ExperimentLevel,
} from '../../../../../../../../core/experiments/store/experiments.model';
import { sortByOrder } from '../../../../../../../../core/experiments/factorial-helper.service';
import { SharedModule } from '../../../../../../../../shared/shared.module';

@Component({
  selector: 'app-experiment-factors-table',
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
  templateUrl: './experiment-factors-table.component.html',
  styleUrl: './experiment-factors-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExperimentFactorsTableComponent {
  private orderedFactors: ExperimentFactor[] = [];

  @Input() set factors(factors: ExperimentFactor[]) {
    this.orderedFactors = sortByOrder(factors).map((factor) => ({ ...factor, levels: sortByOrder(factor.levels) }));
  }
  get factors(): ExperimentFactor[] {
    return this.orderedFactors;
  }
  @Input() isLoading$: Observable<boolean>;
  @Input() showActions = false;
  @Input() actionsDisabled = false;
  @Input() actionsTooltip = '';
  @Output() rowAction = new EventEmitter<ExperimentFactorRowActionEvent>();

  readonly displayedColumns = ['factor', 'levels', 'description', 'actions'];

  readonly FACTOR_TRANSLATION_KEYS = {
    FACTOR: 'experiments.details.factors.factor.text',
    LEVELS: 'experiments.details.factors.levels.text',
    DESCRIPTION: 'experiments.details.factors.description.text',
    ACTIONS: 'experiments.details.factors.actions.text',
  };

  trackLevel(_index: number, level: ExperimentLevel): string {
    return level.id;
  }

  onEditButtonClick(factor: ExperimentFactor): void {
    this.rowAction.emit({ action: EXPERIMENT_ROW_ACTION.EDIT, factor });
  }

  onDeleteButtonClick(factor: ExperimentFactor): void {
    this.rowAction.emit({ action: EXPERIMENT_ROW_ACTION.DELETE, factor });
  }
}
