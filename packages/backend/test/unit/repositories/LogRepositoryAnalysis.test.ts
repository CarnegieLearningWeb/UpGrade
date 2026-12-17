import path from 'path';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { ASSIGNMENT_UNIT, EXPERIMENT_TYPE, IMetricMetaData, OPERATION_TYPES, REPEATED_MEASURE } from 'upgrade_types';
import { LogRepository } from '../../../src/api/repositories/LogRepository';
import { Container } from '../../../src/typeorm-typedi-extensions';

// Builds the real SQL from the entity metadata (no database connection) and captures it instead of running it.
const EXPERIMENT_ID = 'be4ed46c-0e97-4f11-bbd0-310b2102d324';
const ENROLLED_USERS_FILTER = `"logs"."userId" IN (SELECT "enrolled"."userId" FROM "individual_enrollment" "enrolled" WHERE "enrolled"."experimentId" = `;

interface CapturedQuery {
  sql: string;
  params: unknown[];
}

const analysisQuery = ({
  assignmentUnit = ASSIGNMENT_UNIT.INDIVIDUAL,
  experimentType = EXPERIMENT_TYPE.SIMPLE,
  repeatedMeasure = REPEATED_MEASURE.mean,
  metricKey = 'masteryWorkspace@__@factor_trees_prime_factorization@__@problemsCompleted',
  metricType = IMetricMetaData.CONTINUOUS,
  query = { operationType: OPERATION_TYPES.AVERAGE } as Record<string, unknown>,
} = {}) =>
  ({
    metric: { key: metricKey, type: metricType },
    experiment: { id: EXPERIMENT_ID, assignmentUnit, type: experimentType },
    query,
    repeatedMeasure,
  } as any);

describe('LogRepository.analysis SQL', () => {
  let repo: LogRepository;
  let captured: CapturedQuery[];

  beforeAll(async () => {
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [path.join(__dirname, '../../../src/api/models/*.ts')],
    });
    await (dataSource as any).buildMetadatas();
    Container.setDataSource('export', dataSource);
    Container.setDataSource('default', dataSource);
    repo = Container.getCustomRepository(LogRepository, 'export');
  });

  beforeEach(() => {
    captured = [];
    jest.spyOn(SelectQueryBuilder.prototype, 'getRawMany').mockImplementation(function (this: SelectQueryBuilder<any>) {
      const [sql, params] = this.getQueryAndParameters();
      captured.push({ sql, params });
      return Promise.resolve([]);
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const run = async (options: Parameters<typeof analysisQuery>[0]): Promise<CapturedQuery> => {
    await repo.analysis(analysisQuery(options));
    expect(captured).toHaveLength(1);
    return captured[0];
  };

  // the filter must sit inside the logs subquery, before per-user ranking or averaging
  const expectLogsFilteredToEnrolledUsersBefore = (sql: string, marker: string) => {
    const filterIndex = sql.indexOf(ENROLLED_USERS_FILTER);
    expect(filterIndex).toBeGreaterThan(-1);
    expect(sql.indexOf(marker, filterIndex)).toBeGreaterThan(filterIndex);
  };

  describe.each([
    ['standard', ASSIGNMENT_UNIT.INDIVIDUAL],
    ['within-subjects', ASSIGNMENT_UNIT.WITHIN_SUBJECTS],
  ])('%s experiments', (_label, assignmentUnit) => {
    it.each([REPEATED_MEASURE.mean, REPEATED_MEASURE.earliest, REPEATED_MEASURE.mostRecent])(
      'limits the %s logs subquery to the experiment’s enrolled users',
      async (repeatedMeasure) => {
        const { sql, params } = await run({ assignmentUnit, repeatedMeasure });

        expect(sql).toContain(ENROLLED_USERS_FILTER);
        // every placeholder has a bound value, and the experiment id is among them
        const placeholders = new Set(sql.match(/\$\d+/g));
        expect(params).toHaveLength(placeholders.size);
        expect(params).toContain(EXPERIMENT_ID);
      }
    );
  });

  it('filters standard logs before ranking them for earliest/most recent', async () => {
    const { sql } = await run({ repeatedMeasure: REPEATED_MEASURE.earliest });
    expectLogsFilteredToEnrolledUsersBefore(sql, ') "t" WHERE rn = 1');
  });

  it('filters standard logs before averaging them per user', async () => {
    const { sql } = await run({ repeatedMeasure: REPEATED_MEASURE.mean });
    expectLogsFilteredToEnrolledUsersBefore(sql, 'GROUP BY "userId"');
  });

  describe('standard experiments count each user once per condition', () => {
    const ONE_ROW_PER_USER_AND_CONDITION =
      'FROM (SELECT DISTINCT "enrollment"."userId" AS "userId", "enrollment"."conditionId" AS "conditionId" ' +
      'FROM "individual_enrollment" "enrollment" WHERE "enrollment"."experimentId" = $1) "individualEnrollment"';

    it.each([
      ['continuous sum', { query: { operationType: OPERATION_TYPES.SUM }, repeatedMeasure: REPEATED_MEASURE.mean }],
      ['continuous median', { query: { operationType: OPERATION_TYPES.MEDIAN } }],
      ['continuous mode', { query: { operationType: OPERATION_TYPES.MODE } }],
      ['continuous count', { query: { operationType: OPERATION_TYPES.COUNT } }],
      [
        'continuous most recent avg',
        { query: { operationType: OPERATION_TYPES.AVERAGE }, repeatedMeasure: REPEATED_MEASURE.mostRecent },
      ],
      [
        'categorical earliest percentage',
        {
          metricType: IMetricMetaData.CATEGORICAL,
          query: { operationType: OPERATION_TYPES.PERCENTAGE, compareFn: '=', compareValue: 'GRADUATED' },
          repeatedMeasure: REPEATED_MEASURE.earliest,
        },
      ],
      ['factorial avg (main effect by level)', { experimentType: EXPERIMENT_TYPE.FACTORIAL }],
    ])('%s', async (_label, options) => {
      const { sql, params } = await run(options as Parameters<typeof analysisQuery>[0]);

      expect(sql).toContain(ONE_ROW_PER_USER_AND_CONDITION);
      // never joins the per-decision-point enrollment rows directly
      expect(sql).not.toContain('FROM "individual_enrollment" "individualEnrollment"');
      expect(sql).toContain('COUNT(DISTINCT "individualEnrollment"."userId") as "participantsLogged"');
      expect(params).toEqual([EXPERIMENT_ID]);
    });

    it('returns the aggregated rows', async () => {
      const rows = [
        { conditionId: 'c1', result: '9.13', participantsLogged: 1902 },
        { conditionId: 'c2', result: '9.23', participantsLogged: 1980 },
      ];
      jest.spyOn(SelectQueryBuilder.prototype, 'getRawMany').mockResolvedValue(rows);

      await expect(repo.analysis(analysisQuery())).resolves.toEqual(rows);
    });
  });

  it('leaves within-subjects deduplication to its per-repeat grouping', async () => {
    // within-subjects rows are already reduced to one value per user, condition and repeat by its GROUP BY
    const { sql } = await run({ assignmentUnit: ASSIGNMENT_UNIT.WITHIN_SUBJECTS });
    expect(sql).toContain('FROM "individual_enrollment" "individualEnrollment"');
    expect(sql).toContain('GROUP BY "experimentCondition"."id", logs."userId"');
  });
});
