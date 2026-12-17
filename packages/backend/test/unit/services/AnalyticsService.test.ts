import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable, Writable } from 'stream';
import { ASSIGNMENT_UNIT, IMetricMetaData, REPEATED_MEASURE } from 'upgrade_types';
import { AnalyticsService } from '../../../src/api/services/AnalyticsService';
import { CSVExportDataRow, ExperimentDetailsForCSVData } from '../../../src/api/repositories/AnalyticsRepository';
import { METRICS_JOIN_TEXT } from '../../../src/api/services/MetricService';
import { UpgradeLogger } from '../../../src/lib/logger/UpgradeLogger';
import { Container } from '../../../src/typeorm-typedi-extensions';
import { env } from '../../../src/env';
import { configureLogger } from '../../utils/logger';

const readStream = async (stream: Readable): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
};

const experimentDetail = (overrides: Partial<ExperimentDetailsForCSVData> = {}): ExperimentDetailsForCSVData => ({
  experimentId: 'exp1',
  experimentName: 'Experiment, One',
  context: ['app'],
  assignmentUnit: ASSIGNMENT_UNIT.INDIVIDUAL,
  group: null,
  consistencyRule: null,
  designType: 'Simple',
  algorithmType: 'random',
  stratification: null,
  postRule: 'continue',
  enrollmentStartDate: '2026-01-01T00:00:00.000Z',
  enrollmentCompleteDate: null,
  conditionOrder: null,
  expConditionId: 'cond1',
  conditionName: 'control',
  revertTo: null,
  payload: null,
  excludeIfReached: false,
  expDecisionPointId: 'dp1',
  details: [],
  ...overrides,
});

const exportRow = (userId: string, overrides: Partial<CSVExportDataRow> = {}): CSVExportDataRow =>
  ({
    ...experimentDetail(),
    userId,
    site: 'site',
    target: 'target',
    markExperimentPointTime: '2026-01-02T00:00:00.000Z',
    enrollmentGroupId: null,
    enrollmentCode: 'participant',
    stratificationValue: null,
    ...overrides,
  } as unknown as CSVExportDataRow);

describe('AnalyticsService.exportCSVData', () => {
  const logger = new UpgradeLogger();
  let tmpDir: string;
  let originalTmpPath: string;
  let uploaded: string | undefined;
  let analyticsRepository: Record<string, jest.Mock>;
  let logRepository: Record<string, jest.Mock>;
  let awsService: Record<string, jest.Mock>;
  let experimentAuditLogRepository: Record<string, jest.Mock>;
  let experimentService: Record<string, jest.Mock>;
  let service: AnalyticsService;

  beforeAll(() => {
    configureLogger();
  });

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'analytics-export-'));
    originalTmpPath = env.email.tmpWriteableFilePath;
    env.email.tmpWriteableFilePath = `${tmpDir}/`;
    uploaded = undefined;

    jest
      .spyOn(Container, 'getCustomRepository')
      .mockReturnValue({ findOneBy: jest.fn().mockResolvedValue({ email: 'a@b.c' }) } as any);

    analyticsRepository = {
      getEnrolledUserIdsForExport: jest.fn().mockResolvedValue([]),
      getCSVDataForExport: jest.fn().mockResolvedValue([]),
    };
    logRepository = {
      getQueriesWithLogsForExport: jest.fn().mockResolvedValue([]),
      getLogsForExportUsers: jest.fn().mockResolvedValue([]),
    };
    awsService = {
      uploadCSV: jest.fn().mockImplementation(async (file: Readable) => {
        uploaded = await readStream(file);
        return {};
      }),
      generateSignedURL: jest.fn().mockResolvedValue('https://signed'),
      sendEmail: jest.fn().mockResolvedValue({}),
    };
    experimentAuditLogRepository = { saveRawJson: jest.fn().mockResolvedValue({}) };
    experimentService = {
      getExperimentDetailsForCSVDataExport: jest.fn().mockResolvedValue([experimentDetail()]),
    };

    service = new AnalyticsService(
      undefined,
      analyticsRepository as any,
      experimentAuditLogRepository as any,
      logRepository as any,
      awsService as any,
      undefined,
      experimentService as any,
      undefined
    );
  });

  afterEach(() => {
    env.email.tmpWriteableFilePath = originalTmpPath;
    fs.rmSync(tmpDir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it('writes the header and an empty row when the experiment has no enrollments', async () => {
    await service.exportCSVData('exp1', 'a@b.c', logger);

    expect(uploaded).toBe(
      'ExperimentId,ExperimentName,UserId,AppContext,UnitOfAssignment,GroupType,GroupId,ConsistencyRule,DesignType,' +
        'AlgorithmType,Stratification,DecisionPoint,ExcludeifReached,ConditionName,Payload,PostRule,' +
        'EnrollmentStartDate,EnrollmentCompleteDate,MarkExperimentPointTime,EnrollmentCode\n' +
        ',,,,,,,,,,,,,,,,,,,\n'
    );
    expect(analyticsRepository.getCSVDataForExport).not.toHaveBeenCalled();
    expect(logRepository.getLogsForExportUsers).not.toHaveBeenCalled();
    expect(fs.readdirSync(tmpDir)).toEqual([]);
  });

  it('streams rows chunk by chunk and aggregates query values per user', async () => {
    const userIds = Array.from({ length: 11000 }, (_, i) => `user${String(i).padStart(4, '0')}`);
    analyticsRepository.getEnrolledUserIdsForExport.mockResolvedValue(userIds);
    analyticsRepository.getCSVDataForExport.mockImplementation(
      async (_experiment: unknown, _experimentId: string, chunk: string[]) => chunk.map((userId) => exportRow(userId))
    );
    logRepository.getQueriesWithLogsForExport.mockResolvedValue([
      { id: 'qMean', key: 'score' },
      { id: 'qLatest', key: `group${METRICS_JOIN_TEXT}status` },
    ]);
    logRepository.getLogsForExportUsers.mockImplementation(async (_experimentId: string, chunk: string[]) =>
      chunk.includes('user0000')
        ? [
            { userId: 'user0000', id: 'qMean', key: 'score', type: IMetricMetaData.CONTINUOUS, data: { score: 2 } },
            { userId: 'user0000', id: 'qMean', key: 'score', type: IMetricMetaData.CONTINUOUS, data: { score: 4 } },
            {
              userId: 'user0000',
              id: 'qLatest',
              key: `group${METRICS_JOIN_TEXT}status`,
              type: IMetricMetaData.CATEGORICAL,
              repeatedMeasure: REPEATED_MEASURE.mostRecent,
              updatedAt: '2026-01-01T00:00:00.000Z',
              data: { group: { status: 'old' } },
            },
            {
              userId: 'user0000',
              id: 'qLatest',
              key: `group${METRICS_JOIN_TEXT}status`,
              type: IMetricMetaData.CATEGORICAL,
              repeatedMeasure: REPEATED_MEASURE.mostRecent,
              updatedAt: '2026-02-01T00:00:00.000Z',
              data: { group: { status: 'new' } },
            },
          ]
        : []
    );

    await service.exportCSVData('exp1', 'a@b.c', logger);

    // 11000 users in chunks of 5000
    expect(analyticsRepository.getCSVDataForExport.mock.calls.map(([, , chunk]) => chunk.length)).toEqual([
      5000, 5000, 1000,
    ]);
    const lines = uploaded.trimEnd().split('\n');
    expect(lines).toHaveLength(11001);
    expect(lines[0]).toBe(
      'ExperimentId,ExperimentName,UserId,AppContext,UnitOfAssignment,GroupType,GroupId,ConsistencyRule,' +
        'ConditionOrder,DesignType,AlgorithmType,Stratification,DecisionPoint,ExcludeifReached,ConditionName,' +
        'Payload,PostRule,EnrollmentStartDate,EnrollmentCompleteDate,MarkExperimentPointTime,EnrollmentCode,' +
        'score,group->status'
    );
    expect(lines[1]).toBe(
      'exp1,"Experiment, One",user0000,app,individual,NA,NA,NA,NA,Simple,random,NA,site (target),FALSE,control,' +
        'control,Continue,2026-01-01T00:00:00.000Z,NA,2026-01-02T00:00:00.000Z,participant,3,new'
    );
    expect(lines[11000].startsWith('exp1,"Experiment, One",user10999,')).toBe(true);
    expect(lines[11000].endsWith(',participant,,')).toBe(true);
    expect(fs.readdirSync(tmpDir)).toEqual([]);
  });

  it('keys within-subjects query values by user and uniquifier', async () => {
    experimentService.getExperimentDetailsForCSVDataExport.mockResolvedValue([
      experimentDetail({ assignmentUnit: ASSIGNMENT_UNIT.WITHIN_SUBJECTS }),
    ]);
    analyticsRepository.getEnrolledUserIdsForExport.mockResolvedValue(['user1']);
    analyticsRepository.getCSVDataForExport.mockResolvedValue([
      exportRow('user1', { uniquifier: '1' }),
      exportRow('user1', { uniquifier: '2' }),
    ]);
    logRepository.getQueriesWithLogsForExport.mockResolvedValue([{ id: 'q', key: 'time' }]);
    logRepository.getLogsForExportUsers.mockResolvedValue([
      { userId: 'user1', uniquifier: '1', id: 'q', key: 'time', type: IMetricMetaData.CONTINUOUS, data: { time: 10 } },
      { userId: 'user1', uniquifier: '2', id: 'q', key: 'time', type: IMetricMetaData.CONTINUOUS, data: { time: 20 } },
    ]);

    await service.exportCSVData('exp1', 'a@b.c', logger);

    const lines = uploaded.trimEnd().split('\n');
    expect(lines.slice(1).map((line) => line.split(',').pop())).toEqual(['10', '20']);
  });

  it('skips the per-chunk logs query when no query has logs', async () => {
    analyticsRepository.getEnrolledUserIdsForExport.mockResolvedValue(['user1', 'user2']);
    analyticsRepository.getCSVDataForExport.mockResolvedValue([exportRow('user1'), exportRow('user2')]);

    await service.exportCSVData('exp1', 'a@b.c', logger);

    expect(logRepository.getLogsForExportUsers).not.toHaveBeenCalled();
    expect(uploaded.trimEnd().split('\n')).toHaveLength(3);
  });

  it('removes the temporary file and rethrows when a chunk query fails', async () => {
    analyticsRepository.getEnrolledUserIdsForExport.mockResolvedValue(['user1']);
    analyticsRepository.getCSVDataForExport.mockRejectedValue(new Error('query failed'));

    await expect(service.exportCSVData('exp1', 'a@b.c', logger)).rejects.toThrow('query failed');
    expect(awsService.uploadCSV).not.toHaveBeenCalled();
    expect(fs.readdirSync(tmpDir)).toEqual([]);
  });

  describe('with a controlled file stream', () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    // a file stream that creates the file only after `openDelayMs`, writes through to it, and acknowledges each
    // write via `acknowledge` (omit to never acknowledge, i.e. never drain)
    const mockFileStream = ({
      openDelayMs = 0,
      acknowledge,
      failAfterMs,
    }: {
      openDelayMs?: number;
      acknowledge?: (done: () => void) => void;
      failAfterMs?: number;
    }) =>
      jest.spyOn(fs, 'createWriteStream').mockImplementation(((filePath: string) => {
        const stream = new Writable({
          highWaterMark: 64,
          construct(callback) {
            setTimeout(() => {
              fs.writeFileSync(filePath, '');
              callback();
              if (failAfterMs !== undefined) {
                setTimeout(() => stream.destroy(new Error('disk full')), failAfterMs);
              }
            }, openDelayMs);
          },
          write(chunk, _encoding, callback) {
            fs.appendFileSync(filePath, chunk);
            acknowledge?.(() => callback());
          },
        });
        return stream;
      }) as unknown as typeof fs.createWriteStream);

    const manyRows = (count: number) => {
      const userIds = Array.from({ length: count }, (_, i) => `user${i}`);
      analyticsRepository.getEnrolledUserIdsForExport.mockResolvedValue(userIds);
      analyticsRepository.getCSVDataForExport.mockImplementation(
        async (_experiment: unknown, _experimentId: string, chunk: string[]) => chunk.map((userId) => exportRow(userId))
      );
    };

    it('waits for back-pressure from a slow file stream and writes every row', async () => {
      manyRows(3000);
      mockFileStream({ acknowledge: (done) => setImmediate(done) });

      await service.exportCSVData('exp1', 'a@b.c', logger);

      expect(uploaded.trimEnd().split('\n')).toHaveLength(3001);
      expect(fs.readdirSync(tmpDir)).toEqual([]);
    });

    it('rejects rather than hanging when the file stream fails during back-pressure', async () => {
      manyRows(3000);
      // never drains, then fails
      mockFileStream({ failAfterMs: 20 });

      await expect(service.exportCSVData('exp1', 'a@b.c', logger)).rejects.toThrow('disk full');
      expect(awsService.uploadCSV).not.toHaveBeenCalled();
      expect(fs.readdirSync(tmpDir)).toEqual([]);
    });

    it('removes the temporary file even when a batch fails before the file has finished opening', async () => {
      analyticsRepository.getEnrolledUserIdsForExport.mockResolvedValue(['user1']);
      analyticsRepository.getCSVDataForExport.mockRejectedValue(new Error('query failed'));
      mockFileStream({ openDelayMs: 30 });

      await expect(service.exportCSVData('exp1', 'a@b.c', logger)).rejects.toThrow('query failed');
      // give a still-opening file stream time to create its file
      await sleep(60);
      expect(fs.readdirSync(tmpDir)).toEqual([]);
    });
  });
});
