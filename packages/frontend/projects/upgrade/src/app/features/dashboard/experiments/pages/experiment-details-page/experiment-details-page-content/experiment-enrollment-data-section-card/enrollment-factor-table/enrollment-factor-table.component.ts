import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { MatTableModule } from '@angular/material/table';
import { Observable, map } from 'rxjs';
import { ASSIGNMENT_ALGORITHM, ASSIGNMENT_UNIT } from 'upgrade_types';
import { ExperimentVM } from '../../../../../../../../core/experiments/store/experiments.model';
import { ExperimentService } from '../../../../../../../../core/experiments/experiments.service';
import {
  FactorEnrollment,
  aggregateEnrollmentByFactor,
} from '../../../../../../../../core/experiments/factorial-helper.service';

/**
 * Enrollments per factor and level for a factorial experiment, summed from the per-condition enrollment stats.
 */
@Component({
  selector: 'app-enrollment-factor-table',
  imports: [CommonModule, TranslateModule, MatTableModule],
  templateUrl: './enrollment-factor-table.component.html',
  styleUrl: './enrollment-factor-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnrollmentFactorTableComponent implements OnChanges {
  @Input() experiment: ExperimentVM;

  factorEnrollments$: Observable<FactorEnrollment[]>;
  displayedColumns: string[] = [];

  constructor(private readonly experimentService: ExperimentService) {}

  ngOnChanges(): void {
    const showWeight = this.experiment.assignmentAlgorithm !== ASSIGNMENT_ALGORITHM.THOMPSON_SAMPLING;
    this.displayedColumns = [
      'level',
      ...(showWeight ? ['weight'] : []),
      'users',
      ...(this.experiment.assignmentUnit === ASSIGNMENT_UNIT.GROUP ? ['groups'] : []),
    ];
    this.factorEnrollments$ = this.experimentService
      .experimentStatById$(this.experiment.id)
      .pipe(
        map((stat) =>
          aggregateEnrollmentByFactor(this.experiment.factors, this.experiment.conditions, stat?.conditions || [])
        )
      );
  }
}
