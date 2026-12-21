import { TestBed } from '@angular/core/testing';
import { EXPERIMENT_TYPE, PAYLOAD_TYPE } from 'upgrade_types';
import {
  FactorialHelperService,
  aggregateEnrollmentByFactor,
  buildFactorFromFormData,
  buildFactorialConditionCode,
  cloneFactorialDesignWithNewIds,
  generateFactorialConditions,
  getConditionLevelForFactor,
  getConditionLevelNames,
  isFactorialExperiment,
  normalizeFactorsForRequest,
} from './factorial-helper.service';
import { ExperimentService } from './experiments.service';
import { Experiment, ExperimentCondition, ExperimentFactor, ExperimentLevel } from './store/experiments.model';

const level = (id: string, name: string, order: number, payloadValue?: string): ExperimentLevel =>
  ({
    id,
    name,
    order,
    payload: payloadValue ? { type: PAYLOAD_TYPE.STRING, value: payloadValue } : undefined,
  } as ExperimentLevel);

const questionType = (): ExperimentFactor => ({
  id: 'factor-question',
  name: 'Question Type',
  description: '',
  order: 1,
  levels: [level('abstract', 'Abstract', 1), level('concrete', 'Concrete', 2, 'banner.png')],
});

const motivation = (): ExperimentFactor => ({
  id: 'factor-motivation',
  name: 'Motivation',
  description: '',
  order: 2,
  levels: [level('none', 'No Support', 1), level('mindset', 'Mindset', 2), level('utility', 'Utility Value', 3)],
});

const levelIdsOf = (condition: ExperimentCondition) =>
  condition.levelCombinationElements.map((element) => element.level.id);

describe('factorial helper pure functions', () => {
  describe('isFactorialExperiment', () => {
    it('is true only for factorial experiments', () => {
      expect(isFactorialExperiment({ type: EXPERIMENT_TYPE.FACTORIAL })).toBe(true);
      expect(isFactorialExperiment({ type: EXPERIMENT_TYPE.SIMPLE })).toBe(false);
      expect(isFactorialExperiment(null)).toBe(false);
    });
  });

  describe('buildFactorialConditionCode', () => {
    it('joins Factor=Level pairs with "; " in the given order', () => {
      const [question, motivationFactor] = [questionType(), motivation()];
      expect(
        buildFactorialConditionCode([
          { factor: question, level: question.levels[1] },
          { factor: motivationFactor, level: motivationFactor.levels[1] },
        ])
      ).toBe('Question Type=Concrete; Motivation=Mindset');
    });
  });

  describe('generateFactorialConditions', () => {
    it('returns no conditions with fewer than two factors, or a factor with no levels', () => {
      expect(generateFactorialConditions([questionType()])).toEqual([]);
      expect(generateFactorialConditions([questionType(), { ...motivation(), levels: [] }])).toEqual([]);
    });

    it('builds the full cross-product in factor order, then level order, with equal weights', () => {
      // Pass factors out of order to check they're sorted by `order`
      const conditions = generateFactorialConditions([motivation(), questionType()]);

      expect(conditions.map((condition) => condition.conditionCode)).toEqual([
        'Question Type=Abstract; Motivation=No Support',
        'Question Type=Abstract; Motivation=Mindset',
        'Question Type=Abstract; Motivation=Utility Value',
        'Question Type=Concrete; Motivation=No Support',
        'Question Type=Concrete; Motivation=Mindset',
        'Question Type=Concrete; Motivation=Utility Value',
      ]);
      expect(conditions.map((condition) => condition.order)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(conditions.every((condition) => condition.assignmentWeight === 16.67)).toBe(true);
      expect(levelIdsOf(conditions[4])).toEqual(['concrete', 'mindset']);
      // Level references only carry what the backend's LevelValidator accepts
      expect(conditions[4].levelCombinationElements[0].level).toEqual({
        id: 'concrete',
        name: 'Concrete',
        order: 2,
        payload: { type: PAYLOAD_TYPE.STRING, value: 'banner.png' },
      });
    });

    it('keeps the id, weight, description and level-combination ids of combinations that still exist', () => {
      const original = generateFactorialConditions([questionType(), motivation()]).map((condition, index) => ({
        ...condition,
        assignmentWeight: index === 0 ? 50 : 10,
        description: `description ${index}`,
      }));

      // Rename a level and drop another: renamed combinations match by level id
      const renamedMotivation = motivation();
      renamedMotivation.levels = [level('none', 'Nothing', 1), level('mindset', 'Mindset', 2)];
      const regenerated = generateFactorialConditions([questionType(), renamedMotivation], original);

      expect(regenerated).toHaveLength(4);
      expect(regenerated[0].id).toBe(original[0].id);
      expect(regenerated[0].conditionCode).toBe('Question Type=Abstract; Motivation=Nothing');
      expect(regenerated[0].assignmentWeight).toBe(50); // custom weights are kept
      expect(regenerated[0].description).toBe('description 0');
      expect(regenerated[0].levelCombinationElements.map((element) => element.id)).toEqual(
        original[0].levelCombinationElements.map((element) => element.id)
      );
    });

    it('gives new combinations weight 0 when the existing weights were custom', () => {
      const original = generateFactorialConditions([questionType(), motivation()]).map((condition, index) => ({
        ...condition,
        assignmentWeight: index === 0 ? 50 : 10,
      }));
      const extendedQuestion = questionType();
      extendedQuestion.levels.push(level('visual', 'Visual', 3));

      const regenerated = generateFactorialConditions([extendedQuestion, motivation()], original);

      expect(regenerated).toHaveLength(9);
      expect(regenerated.filter((condition) => levelIdsOf(condition).includes('visual'))).toEqual(
        expect.arrayContaining([expect.objectContaining({ assignmentWeight: 0 })])
      );
      expect(regenerated[0].assignmentWeight).toBe(50);
    });

    it('redistributes weights equally when the existing weights were equal', () => {
      const original = generateFactorialConditions([questionType(), motivation()]);
      const extendedQuestion = questionType();
      extendedQuestion.levels.push(level('visual', 'Visual', 3));

      const regenerated = generateFactorialConditions([extendedQuestion, motivation()], original);

      expect(regenerated.every((condition) => condition.assignmentWeight === 11.11)).toBe(true);
      expect(regenerated[0].id).toBe(original[0].id);
    });
  });

  describe('getConditionLevelNames / getConditionLevelForFactor', () => {
    it('returns level names in factor order regardless of element order', () => {
      const factors = [questionType(), motivation()];
      const [condition] = generateFactorialConditions(factors);
      const reversed = {
        ...condition,
        levelCombinationElements: [...condition.levelCombinationElements].reverse(),
      };

      expect(getConditionLevelNames(reversed, factors)).toEqual(['Abstract', 'No Support']);
      expect(getConditionLevelForFactor(reversed, factors[1])?.name).toBe('No Support');
    });

    it('falls back to the condition code for a condition with no level combination', () => {
      expect(getConditionLevelNames({ conditionCode: 'control' } as ExperimentCondition, [])).toEqual(['control']);
    });
  });

  describe('buildFactorFromFormData', () => {
    it('keeps existing level ids, mints ids for new levels, and drops empty payloads', () => {
      const source = questionType();
      const factor = buildFactorFromFormData(
        {
          name: ' Question Type ',
          description: ' desc ',
          levels: [
            { id: 'concrete', name: 'Concrete', payload: '' },
            { id: null, name: 'Visual', payload: ' visual.png ' },
          ],
        },
        source,
        3
      );

      expect(factor.id).toBe('factor-question');
      expect(factor.name).toBe('Question Type');
      expect(factor.description).toBe('desc');
      expect(factor.order).toBe(3);
      expect(factor.levels[0]).toEqual(expect.objectContaining({ id: 'concrete', order: 1, payload: undefined }));
      expect(factor.levels[1].id).not.toBe(null);
      expect(factor.levels[1]).toEqual(
        expect.objectContaining({
          name: 'Visual',
          order: 2,
          payload: { type: PAYLOAD_TYPE.STRING, value: 'visual.png' },
        })
      );
    });
  });

  describe('normalizeFactorsForRequest', () => {
    it('drops level payloads with no value', () => {
      const factor = {
        ...questionType(),
        levels: [{ ...level('a', 'A', 1), payload: { type: PAYLOAD_TYPE.STRING, value: null } }],
      };

      expect(normalizeFactorsForRequest([factor])[0].levels[0]).not.toHaveProperty('payload');
    });
  });

  describe('cloneFactorialDesignWithNewIds', () => {
    it('gives factors, levels and level combinations new ids and repoints combinations at the new levels', () => {
      const factors = [questionType(), motivation()];
      const conditions = generateFactorialConditions(factors);

      const cloned = cloneFactorialDesignWithNewIds(factors, conditions);

      const oldLevelIds = new Set(factors.flatMap((factor) => factor.levels.map((l) => l.id)));
      const newLevelIds = new Set(cloned.factors.flatMap((factor) => factor.levels.map((l) => l.id)));
      expect([...newLevelIds].some((id) => oldLevelIds.has(id))).toBe(false);
      expect(cloned.factors.map((factor) => factor.id)).not.toContain('factor-question');
      cloned.conditions.forEach((condition, index) => {
        expect(levelIdsOf(condition).every((id) => newLevelIds.has(id))).toBe(true);
        expect(condition.levelCombinationElements[0].id).not.toBe(conditions[index].levelCombinationElements[0].id);
        expect(condition.conditionCode).toBe(conditions[index].conditionCode);
      });
    });
  });
});

describe('aggregateEnrollmentByFactor', () => {
  it('sums each level over the conditions that use it, per factor', () => {
    const factors = [questionType(), motivation()];
    const conditions = generateFactorialConditions(factors);
    const stats = conditions.map((condition, index) => ({ id: condition.id, users: index + 1, groups: 1 }));

    const [question, motivationEnrollment] = aggregateEnrollmentByFactor(factors, conditions, stats);

    // Abstract is conditions 1-3 (1+2+3 users), Concrete is 4-6 (4+5+6)
    expect(question.factorName).toBe('Question Type');
    expect(question.levels).toEqual([
      { levelId: 'abstract', levelName: 'Abstract', weight: 50.01, users: 6, groups: 3 },
      { levelId: 'concrete', levelName: 'Concrete', weight: 50.01, users: 15, groups: 3 },
    ]);
    // No Support is conditions 1 and 4
    expect(motivationEnrollment.levels[0]).toEqual(expect.objectContaining({ levelName: 'No Support', users: 5 }));
    expect(motivationEnrollment.levels.reduce((sum, l) => sum + l.users, 0)).toBe(21);
  });

  it('counts zero for conditions with no stats', () => {
    const factors = [questionType(), motivation()];
    const [question] = aggregateEnrollmentByFactor(factors, generateFactorialConditions(factors), []);
    expect(question.levels[0].users).toBe(0);
  });
});

describe('FactorialHelperService', () => {
  let service: FactorialHelperService;
  let mockExperimentService: { updateExperimentConditions: jest.Mock };

  const experiment = (overrides: Partial<Experiment> = {}): Experiment =>
    ({
      id: 'experiment-1',
      type: EXPERIMENT_TYPE.FACTORIAL,
      factors: [],
      conditions: [],
      conditionPayloads: [],
      ...overrides,
    } as Experiment);

  beforeEach(() => {
    mockExperimentService = { updateExperimentConditions: jest.fn() };
    TestBed.configureTestingModule({
      providers: [FactorialHelperService, { provide: ExperimentService, useValue: mockExperimentService }],
    });
    service = TestBed.inject(FactorialHelperService);
  });

  it('adding the first factor saves it without generating conditions', () => {
    service.upsertFactor(
      experiment(),
      {
        name: 'Color',
        description: '',
        levels: [
          { name: 'Red', payload: '' },
          { name: 'Blue', payload: '' },
        ],
      },
      null
    );

    const request = mockExperimentService.updateExperimentConditions.mock.calls[0][0];
    expect(request.isFactorUpdate).toBe(true);
    expect(request.conditions).toEqual([]);
    expect(request.experiment.factors).toHaveLength(1);
    expect(request.experiment.factors[0]).toEqual(expect.objectContaining({ name: 'Color', order: 1 }));
  });

  it('adding a second factor generates the cross-product', () => {
    service.upsertFactor(
      experiment({ factors: [questionType()] }),
      { name: 'Motivation', description: '', levels: motivation().levels.map((l) => ({ name: l.name, payload: '' })) },
      null
    );

    const request = mockExperimentService.updateExperimentConditions.mock.calls[0][0];
    expect(request.conditions).toHaveLength(6);
    expect(request.experiment.factors.map((factor: ExperimentFactor) => factor.order)).toEqual([1, 2]);
  });

  it('editing a factor keeps its position', () => {
    const factors = [questionType(), motivation()];
    service.upsertFactor(
      experiment({ factors }),
      { name: 'Question Style', description: '', levels: [{ id: 'abstract', name: 'Abstract', payload: '' }] },
      factors[0]
    );

    const request = mockExperimentService.updateExperimentConditions.mock.calls[0][0];
    expect(request.experiment.factors[0]).toEqual(expect.objectContaining({ id: 'factor-question', order: 1 }));
    expect(request.conditions[0].conditionCode).toBe('Question Style=Abstract; Motivation=No Support');
  });

  it('deleting a factor renumbers the rest, drops the conditions and prunes their payloads', () => {
    const factors = [questionType(), motivation()];
    const conditions = generateFactorialConditions(factors);
    service.deleteFactor(
      experiment({
        factors,
        conditions,
        conditionPayloads: [
          {
            id: 'payload-1',
            parentCondition: conditions[0].id,
            decisionPoint: 'dp-1',
            payload: { type: PAYLOAD_TYPE.STRING, value: 'x' },
          },
        ],
      }),
      factors[0]
    );

    const request = mockExperimentService.updateExperimentConditions.mock.calls[0][0];
    expect(request.experiment.factors).toEqual([expect.objectContaining({ id: 'factor-motivation', order: 1 })]);
    expect(request.conditions).toEqual([]);
    expect(request.experiment.conditionPayloads).toEqual([]);
  });
});
