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
});
