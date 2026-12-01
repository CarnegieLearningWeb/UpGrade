import { Injectable } from '@angular/core';
import { EXPERIMENT_TYPE, PAYLOAD_TYPE } from 'upgrade_types';

import { ExperimentService } from './experiments.service';
import {
  Experiment,
  ExperimentCondition,
  ExperimentConditionPayload,
  ExperimentFactor,
  ExperimentLevel,
  LevelCombinationElement,
  WEIGHTING_METHOD,
} from './store/experiments.model';
import { determineWeightingMethod, distributeWeightsEqually } from './condition-helper.service';

/**
 * A factorial experiment needs at least two factors before it has any conditions: a one-factor "factorial" is a
 * simple experiment, and the backend rejects factorial conditions with fewer factors (see
 * `isFactorialDesignConsistent` in the backend's ExperimentDTO).
 */
export const MIN_FACTORIAL_FACTORS = 2;

/** A factor needs at least two levels to vary anything. */
export const MIN_FACTOR_LEVELS = 2;

/**
 * Characters that can't appear in factor or level names. Condition codes are built as `Factor=Level; Factor=Level`
 * (the same string `/assign` reports and Thompson Sampling's `/mark` matches against), so these would make a code
 * ambiguous for any client that splits it.
 */
export const FACTORIAL_NAME_FORBIDDEN_CHARACTERS = /[=;]/;

export interface FactorFormData {
  name: string;
  description: string;
  levels: { id?: string; name: string; payload: string }[];
}

// ============================================================================
// Pure Functions
// ============================================================================

export function isFactorialExperiment(experiment: Pick<Experiment, 'type'> | null | undefined): boolean {
  return experiment?.type === EXPERIMENT_TYPE.FACTORIAL;
}

export function sortByOrder<T extends { order?: number }>(items: T[] | null | undefined): T[] {
  return [...(items || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/**
 * The condition code for one level combination, in factor order: `Factor=Level; Factor=Level`.
 * This must match what the backend's `getFactorialCondition` reports from `/assign`.
 */
export function buildFactorialConditionCode(
  combination: { factor: ExperimentFactor; level: ExperimentLevel }[]
): string {
  return combination.map(({ factor, level }) => `${factor.name}=${level.name}`).join('; ');
}

function combinationKey(levelIds: string[]): string {
  return [...levelIds].sort().join('|');
}

function conditionCombinationKey(condition: ExperimentCondition): string {
  return combinationKey((condition.levelCombinationElements || []).map((element) => element.level?.id));
}

/** Only what the backend's LevelValidator accepts, so a level never carries entity columns into a request. */
function toLevelReference(level: ExperimentLevel): ExperimentLevel {
  const { id, name, order, payload } = level;
  return { id, name, order, ...(payload?.value ? { payload } : {}) } as ExperimentLevel;
}

/**
 * Every combination of one level from each factor, in factor order then level order.
 */
function crossProduct(factors: ExperimentFactor[]): { factor: ExperimentFactor; level: ExperimentLevel }[][] {
  return factors.reduce<{ factor: ExperimentFactor; level: ExperimentLevel }[][]>(
    (combinations, factor) =>
      combinations.flatMap((combination) =>
        sortByOrder(factor.levels).map((level) => [...combination, { factor, level }])
      ),
    [[]]
  );
}

/**
 * Builds a factorial experiment's conditions from its factors: always the full cross-product of their levels
 * (a combination is left out of a study by giving it weight 0, never by deleting it).
 *
 * A combination that already exists (matched by its set of level ids, so renaming a level keeps it) keeps its
 * condition id, weight and description, so its payloads, Thompson Sampling priors/posteriors and enrollments
 * stay attached to it. Weights are redistributed equally if they were equal before; otherwise existing weights
 * are kept and new combinations start at 0, leaving the existing weights-sum warning to prompt the user.
 *
 * Returns no conditions until there are at least two factors that all have levels.
 */
export function generateFactorialConditions(
  factors: ExperimentFactor[],
  existingConditions: ExperimentCondition[] = []
): ExperimentCondition[] {
  const orderedFactors = sortByOrder(factors);
  if (orderedFactors.length < MIN_FACTORIAL_FACTORS || orderedFactors.some((factor) => !factor.levels?.length)) {
    return [];
  }

  const existingByKey = new Map(existingConditions.map((condition) => [conditionCombinationKey(condition), condition]));
  const wasEquallyWeighted = determineWeightingMethod(existingConditions) === WEIGHTING_METHOD.EQUAL;

  const conditions = crossProduct(orderedFactors).map((combination, index) => {
    const existing = existingByKey.get(combinationKey(combination.map(({ level }) => level.id)));
    const existingElementsByLevelId = new Map(
      (existing?.levelCombinationElements || []).map((element) => [element.level?.id, element])
    );
    const conditionCode = buildFactorialConditionCode(combination);
    const levelCombinationElements: LevelCombinationElement[] = combination.map(({ level }) => ({
      id: existingElementsByLevelId.get(level.id)?.id ?? crypto.randomUUID(),
      level: toLevelReference(level),
    }));

    return {
      ...(existing || {}),
      id: existing?.id ?? crypto.randomUUID(),
      conditionCode,
      name: conditionCode,
      description: existing?.description ?? '',
      assignmentWeight: existing?.assignmentWeight ?? 0,
      order: index + 1,
      levelCombinationElements,
    } as ExperimentCondition;
  });

  if (wasEquallyWeighted) {
    distributeWeightsEqually(conditions);
  }
  return conditions;
}

/**
 * The level names of a factorial condition in factor order, e.g. `['Concrete', 'Mindset']`. Falls back to the
 * condition code for a condition with no level combination.
 */
export function getConditionLevelNames(condition: ExperimentCondition, factors: ExperimentFactor[]): string[] {
  const elements = condition.levelCombinationElements || [];
  if (!elements.length) {
    return [condition.conditionCode];
  }
  const factorOrderByLevelId = new Map<string, number>();
  sortByOrder(factors).forEach((factor, factorIndex) =>
    (factor.levels || []).forEach((level) => factorOrderByLevelId.set(level.id, factorIndex))
  );
  return [...elements]
    .sort(
      (a, b) =>
        (factorOrderByLevelId.get(a.level?.id) ?? Number.MAX_SAFE_INTEGER) -
        (factorOrderByLevelId.get(b.level?.id) ?? Number.MAX_SAFE_INTEGER)
    )
    .map((element) => element.level?.name);
}

/** The level a factorial condition uses for one factor, or undefined. */
export function getConditionLevelForFactor(
  condition: ExperimentCondition,
  factor: ExperimentFactor
): ExperimentLevel | undefined {
  const levelIds = new Set((factor.levels || []).map((level) => level.id));
  const element = (condition.levelCombinationElements || []).find((e) => levelIds.has(e.level?.id));
  return element ? (factor.levels || []).find((level) => level.id === element.level.id) ?? element.level : undefined;
}

/** Build a factor (with stable level ids) from the factor modal's form data. */
export function buildFactorFromFormData(
  formData: FactorFormData,
  sourceFactor: ExperimentFactor | null,
  order: number
): ExperimentFactor {
  const existingLevelsById = new Map((sourceFactor?.levels || []).map((level) => [level.id, level]));
  return {
    ...(sourceFactor || {}),
    id: sourceFactor?.id ?? crypto.randomUUID(),
    name: formData.name.trim(),
    description: formData.description?.trim() || '',
    order,
    levels: formData.levels.map((level, index) => {
      const payloadValue = level.payload?.trim();
      return {
        ...(existingLevelsById.get(level.id) || {}),
        id: level.id && existingLevelsById.has(level.id) ? level.id : crypto.randomUUID(),
        name: level.name.trim(),
        order: index + 1,
        payload: payloadValue ? { type: PAYLOAD_TYPE.STRING, value: payloadValue } : undefined,
      } as ExperimentLevel;
    }),
  } as ExperimentFactor;
}

/**
 * Normalize factors for a request: the backend's PayloadValidator rejects a null payload value, which is how an
 * unset level payload comes back from GET.
 */
export function normalizeFactorsForRequest(factors: ExperimentFactor[] | null | undefined): ExperimentFactor[] {
  return (factors || []).map((factor) => ({
    ...factor,
    levels: (factor.levels || []).map((level) => {
      const { payload, ...rest } = level;
      return (payload?.value ? { ...rest, payload } : rest) as ExperimentLevel;
    }),
  }));
}

/**
 * Give a factorial design fresh factor, level and level-combination ids, for duplicating an experiment. The
 * backend remaps condition ids on create but stores factor, level and level-combination ids as sent, so reusing
 * the source experiment's ids would collide with its rows.
 */
export function cloneFactorialDesignWithNewIds(
  factors: ExperimentFactor[] | null | undefined,
  conditions: ExperimentCondition[] | null | undefined
): { factors: ExperimentFactor[]; conditions: ExperimentCondition[] } {
  const newLevelIds = new Map<string, string>();
  const clonedFactors = normalizeFactorsForRequest(factors).map((factor) => ({
    ...factor,
    id: crypto.randomUUID(),
    levels: factor.levels.map((level) => {
      const id = crypto.randomUUID();
      newLevelIds.set(level.id, id);
      return { ...level, id };
    }),
  }));
  const levelsById = new Map<string, ExperimentLevel>(
    clonedFactors.flatMap((factor) => factor.levels).map((level) => [level.id, level])
  );
  const clonedConditions = (conditions || []).map((condition) => ({
    ...condition,
    levelCombinationElements: (condition.levelCombinationElements || []).map((element) => {
      const levelId = newLevelIds.get(element.level?.id) ?? element.level?.id;
      return {
        id: crypto.randomUUID(),
        level: toLevelReference(levelsById.get(levelId) ?? { ...element.level, id: levelId }),
      };
    }),
  }));
  return { factors: clonedFactors, conditions: clonedConditions };
}

export interface LevelEnrollment {
  levelId: string;
  levelName: string;
  /** Sum of the weights of the conditions that use this level. */
  weight: number;
  users: number;
  groups: number;
}

export interface FactorEnrollment {
  factorName: string;
  levels: LevelEnrollment[];
}

/**
 * Enrollment counts per factor and level, summed over the conditions (level combinations) that use each level.
 * Every participant is enrolled in exactly one condition, so these sums are distinct counts, and each factor's
 * levels add up to the experiment's total.
 */
export function aggregateEnrollmentByFactor(
  factors: ExperimentFactor[],
  conditions: ExperimentCondition[],
  conditionStats: { id: string; users: number; groups: number }[]
): FactorEnrollment[] {
  const statsByConditionId = new Map((conditionStats || []).map((stat) => [stat.id, stat]));
  return sortByOrder(factors).map((factor) => ({
    factorName: factor.name,
    levels: sortByOrder(factor.levels).map((level) => {
      const levelConditions = (conditions || []).filter((condition) =>
        (condition.levelCombinationElements || []).some((element) => element.level?.id === level.id)
      );
      return levelConditions.reduce<LevelEnrollment>(
        (totals, condition) => {
          const stat = statsByConditionId.get(condition.id);
          return {
            ...totals,
            weight: Math.round((totals.weight + (condition.assignmentWeight || 0)) * 100) / 100,
            users: totals.users + (stat?.users || 0),
            groups: totals.groups + (stat?.groups || 0),
          };
        },
        { levelId: level.id, levelName: level.name, weight: 0, users: 0, groups: 0 }
      );
    }),
  }));
}

// ============================================================================
// Service Class
// ============================================================================

@Injectable({
  providedIn: 'root',
})
export class FactorialHelperService {
  constructor(private experimentService: ExperimentService) {}

  /** Add a factor, or replace `sourceFactor`, then regenerate the conditions. */
  upsertFactor(experiment: Experiment, formData: FactorFormData, sourceFactor: ExperimentFactor | null): void {
    const currentFactors = sortByOrder(experiment.factors);
    const factors = sourceFactor
      ? currentFactors.map((factor, index) =>
          factor.id === sourceFactor.id ? buildFactorFromFormData(formData, factor, index + 1) : factor
        )
      : [...currentFactors, buildFactorFromFormData(formData, null, currentFactors.length + 1)];
    this.updateFactors(experiment, factors);
  }

  deleteFactor(experiment: Experiment, factorToDelete: ExperimentFactor): void {
    const factors = sortByOrder(experiment.factors)
      .filter((factor) => factor.id !== factorToDelete.id)
      .map((factor, index) => ({ ...factor, order: index + 1 }));
    this.updateFactors(experiment, factors);
  }

  private updateFactors(experiment: Experiment, factors: ExperimentFactor[]): void {
    const conditions = generateFactorialConditions(factors, experiment.conditions || []);
    const conditionIds = new Set(conditions.map((condition) => condition.id));
    const conditionPayloads: ExperimentConditionPayload[] = (experiment.conditionPayloads || []).filter((payload) =>
      conditionIds.has(payload.parentCondition)
    );

    this.experimentService.updateExperimentConditions({
      experiment: { ...experiment, factors: normalizeFactorsForRequest(factors), conditionPayloads },
      conditions,
      isFactorUpdate: true,
    });
  }
}
