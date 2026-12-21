import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, combineLatest, map, take } from 'rxjs';
import {
  CommonSectionCardActionButtonsComponent,
  CommonSectionCardComponent,
  CommonSectionCardTitleHeaderComponent,
} from '@shared-component-lib';
import { ExperimentFactorsTableComponent } from './experiment-factors-table/experiment-factors-table.component';
import { ExperimentService } from '../../../../../../../core/experiments/experiments.service';
import { AuthService } from '../../../../../../../core/auth/auth.service';
import { UserPermission } from '../../../../../../../core/auth/store/auth.models';
import { DialogService } from '../../../../../../../shared/services/common-dialog.service';
import {
  EXPERIMENT_ROW_ACTION,
  EXPERIMENT_SECTION_CARD_TYPE,
  Experiment,
  ExperimentFactor,
  ExperimentFactorRowActionEvent,
  SectionCardRestriction,
} from '../../../../../../../core/experiments/store/experiments.model';
import {
  FactorialHelperService,
  MIN_FACTORIAL_FACTORS,
} from '../../../../../../../core/experiments/factorial-helper.service';

@Component({
  selector: 'app-experiment-factors-section-card',
  imports: [
    CommonModule,
    CommonSectionCardComponent,
    CommonSectionCardTitleHeaderComponent,
    CommonSectionCardActionButtonsComponent,
    ExperimentFactorsTableComponent,
    TranslateModule,
  ],
  templateUrl: './experiment-factors-section-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExperimentFactorsSectionCardComponent implements OnInit {
  @Input() isSectionCardExpanded = true;

  vm$: Observable<{
    experiment: Experiment;
    permissions: UserPermission;
    restriction: SectionCardRestriction;
    warningMessageKeys: string[];
  }>;

  constructor(
    readonly experimentService: ExperimentService,
    private readonly authService: AuthService,
    private readonly dialogService: DialogService,
    private readonly factorialHelperService: FactorialHelperService
  ) {}

  ngOnInit(): void {
    this.vm$ = combineLatest([
      this.experimentService.selectedExperiment$,
      this.authService.userPermissions$,
      this.experimentService.sectionCardRestriction$(EXPERIMENT_SECTION_CARD_TYPE.FACTORS),
    ]).pipe(
      map(([experiment, permissions, restriction]) => ({
        experiment,
        permissions,
        restriction,
        warningMessageKeys:
          (experiment?.factors?.length || 0) < MIN_FACTORIAL_FACTORS
            ? ['experiments.details.factors.card.min-factors-warning.text']
            : [],
      }))
    );
  }

  onSectionCardExpandChange(isSectionCardExpanded: boolean): void {
    this.isSectionCardExpanded = isSectionCardExpanded;
  }

  onAddFactorClick(experiment: Experiment): void {
    this.dialogService.openAddFactorModal(this.otherFactorNames(experiment, null));
  }

  onRowAction(event: ExperimentFactorRowActionEvent, experiment: Experiment): void {
    switch (event.action) {
      case EXPERIMENT_ROW_ACTION.EDIT:
        this.dialogService.openEditFactorModal(event.factor, this.otherFactorNames(experiment, event.factor));
        break;
      case EXPERIMENT_ROW_ACTION.DELETE:
        this.onDeleteFactor(event.factor);
        break;
    }
  }

  private onDeleteFactor(factor: ExperimentFactor): void {
    this.dialogService
      .openDeleteFactorModal(factor.name)
      .afterClosed()
      .subscribe((confirmClicked) => {
        if (!confirmClicked) {
          return;
        }
        this.experimentService.selectedExperiment$.pipe(take(1)).subscribe((experiment) => {
          if (experiment) {
            this.factorialHelperService.deleteFactor(experiment, factor);
          }
        });
      });
  }

  private otherFactorNames(experiment: Experiment, excludedFactor: ExperimentFactor | null): string[] {
    return (experiment?.factors || [])
      .filter((factor) => !excludedFactor || factor.id !== excludedFactor.id)
      .map((factor) => factor.name);
  }
}
