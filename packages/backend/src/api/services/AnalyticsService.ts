import { LogRepository } from '../repositories/LogRepository';
import { ErrorWithType } from '../errors/ErrorWithType';
import { Service } from 'typedi';
import { InjectRepository, Container } from '../../typeorm-typedi-extensions';
import { ExperimentRepository } from '../repositories/ExperimentRepository';
import { AWSService } from './AWSService';
import {
  IExperimentEnrollmentDetailStats,
  DATE_RANGE,
  IExperimentEnrollmentDetailDateStats,
  LOG_TYPE,
  REPEATED_MEASURE,
  IMetricMetaData,
  ASSIGNMENT_UNIT,
  SERVER_ERROR,
  IExperimentEnrollmentStats,
} from 'upgrade_types';
import {
  AnalyticsRepository,
  CSVExportDataRow,
  ExperimentDetailsForCSVData,
} from '../repositories/AnalyticsRepository';
import { stringify } from 'csv-stringify';
import { stringify as stringifySync } from 'csv-stringify/sync';
import { pipeline } from 'stream/promises';
import { once } from 'events';
import fs from 'fs';
import { env } from '../../env';
import { ErrorService } from './ErrorService';
import { ExperimentAuditLogRepository } from '../repositories/ExperimentAuditLogRepository';
import { UserRepository } from '../repositories/UserRepository';
import { UpgradeLogger } from '../../lib/logger/UpgradeLogger';
import { METRICS_JOIN_TEXT } from './MetricService';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { ExperimentService } from './ExperimentService';
import { QueryService } from './QueryService';
import { HttpError } from 'routing-controllers';
import { getDateRangeNames } from '../repositories/utils/dateQuery';

dayjs.extend(utc);
dayjs.extend(timezone);

// enrolled users whose enrollment rows and logs are loaded and written per batch during a CSV export; with N decision
// points (and, for within-subjects experiments, repeated enrollments) each user contributes N+ rows
const EXPORT_USER_CHUNK_SIZE = 5000;

const EXPORT_BASE_COLUMNS = [
  'ExperimentId',
  'ExperimentName',
  'UserId',
  'AppContext',
  'UnitOfAssignment',
  'GroupType',
  'GroupId',
  'ConsistencyRule',
  'ConditionOrder',
  'DesignType',
  'AlgorithmType',
  'Stratification',
  'DecisionPoint',
  'ExcludeifReached',
  'ConditionName',
  'Payload',
  'PostRule',
  'EnrollmentStartDate',
  'EnrollmentCompleteDate',
  'MarkExperimentPointTime',
  'EnrollmentCode',
];

// written in place of data when the experiment has no enrollments
const EMPTY_EXPORT_ROW = Object.fromEntries(
  EXPORT_BASE_COLUMNS.filter((column) => column !== 'ConditionOrder').map((column) => [column, ''])
);

type LogsForExport = Awaited<ReturnType<LogRepository['getLogsForExportUsers']>>;
type LogForExport = LogsForExport[number];

interface IEnrollmentStatByDate {
  date: string;
  stats: IExperimentEnrollmentDetailDateStats;
}

@Service()
export class AnalyticsService {
  constructor(
    @InjectRepository()
    private experimentRepository: ExperimentRepository,
    @InjectRepository()
    private analyticsRepository: AnalyticsRepository,
    @InjectRepository()
    private experimentAuditLogRepository: ExperimentAuditLogRepository,
    @InjectRepository()
    private logRepository: LogRepository,
    public awsService: AWSService,
    public errorService: ErrorService,
    public experimentService: ExperimentService,
    public queryService: QueryService
  ) {}

  public async getEnrollments(experimentIds: string[]): Promise<IExperimentEnrollmentStats[]> {
    return this.analyticsRepository.getEnrollments(experimentIds);
  }

  public async getDetailEnrollment(experimentId: string): Promise<IExperimentEnrollmentDetailStats> {
    return this.analyticsRepository.getEnrollmentPerPartitionCondition(experimentId);
  }

  public async getEnrollmentStatsByDate(
    experimentId: string,
    dateRange: DATE_RANGE,
    clientOffset: number
  ): Promise<IEnrollmentStatByDate[]> {
    const experiment = await this.experimentRepository.findOne({
      where: { id: experimentId },
      relations: {
        conditions: true,
        partitions: true,
      },
    });

    const experimentAge = dayjs().year() - dayjs(experiment.createdAt).year();
    const dates = getDateRangeNames(dateRange, clientOffset, experimentAge);
    const [individualEnrollmentConditionAndDecisionPoint, groupEnrollmentConditionAndDecisionPoint] =
      await this.analyticsRepository.getEnrollmentByDateRange(experimentId, dateRange, clientOffset);

    return dates.map((date) => {
      const stats: IExperimentEnrollmentDetailDateStats = {
        id: experimentId,
        conditions: experiment
          ? experiment.conditions.map(({ id }) => {
              return {
                id,
                partitions: experiment.partitions.map((decisionPointDoc) => {
                  const userInConditionDecisionPoint = individualEnrollmentConditionAndDecisionPoint.find(
                    ({ conditionId, partitionId, date_range }) => {
                      return (
                        partitionId === decisionPointDoc.id &&
                        conditionId === id &&
                        new Date(date).getTime() === (date_range as any).getTime()
                      );
                    }
                  );
                  const groupInConditionDecisionPoint = groupEnrollmentConditionAndDecisionPoint.find(
                    ({ conditionId, partitionId, date_range }) => {
                      return (
                        partitionId === decisionPointDoc.id &&
                        conditionId === id &&
                        new Date(date).getTime() === (date_range as any).getTime()
                      );
                    }
                  );
                  return {
                    id: decisionPointDoc.id,
                    users: (userInConditionDecisionPoint && userInConditionDecisionPoint.count) || 0,
                    groups: (groupInConditionDecisionPoint && groupInConditionDecisionPoint.count) || 0,
                  };
                }),
              };
            })
          : [],
      };
      return {
        date,
        stats,
      };
    });
  }

  public async exportCSVData(experimentId: string, email: string, logger: UpgradeLogger): Promise<void> {
    logger.info({ message: `Inside exportCSVData ${experimentId} , ${email}` });

    const experimentDetails: ExperimentDetailsForCSVData[] =
      await this.experimentService.getExperimentDetailsForCSVDataExport(experimentId);
    if (!experimentDetails || experimentDetails.length === 0) {
      throw new HttpError(404, `Experiment not found for id: ${experimentId}`);
    }

    await this.sendExportData(experimentDetails, email, logger);
  }

  private async sendExportData(
    experimentDetails: ExperimentDetailsForCSVData[],
    email: string,
    logger: UpgradeLogger
  ): Promise<void> {
    const timeStamp = new Date().toISOString();
    const folderPath = env.email.tmpWriteableFilePath;
    const simpleExportCSV = `${email}_simpleExport${timeStamp}.csv`;
    const fileName = `${folderPath}${simpleExportCSV}`;
    try {
      // create the directory if not exist
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }

      const userRepository: UserRepository = Container.getCustomRepository(UserRepository, 'export');
      const user = await userRepository.findOneBy({ email });
      const experiment = this.formatExperimentDetails(experimentDetails);

      const rowCount = await this.writeExportCSV(experiment, fileName, logger);
      if (rowCount === 0) {
        // no enrollments: write a header row and one empty row
        fs.writeFileSync(fileName, stringifySync([EMPTY_EXPORT_ROW], { header: true }), 'utf8');
      }

      const email_export = env.email.emailBucket;
      const email_expiry_time = env.email.expireAfterSeconds;
      const email_from = env.email.from;

      // stream the file to S3 rather than reading it into memory
      await this.awsService.uploadCSV(fs.createReadStream(fileName), email_export, simpleExportCSV);

      const signedURLMonitored = await this.awsService
        .generateSignedURL(email_export, simpleExportCSV, email_expiry_time)
        .catch((err) => {
          // log error here and throw error
          logger.error({ message: `Error in generating signed url for ${simpleExportCSV}`, details: err });
          // throw error because we don't want the code to execute further without the url
          throw err;
        });

      const emailText = `Hey,
        <br>
        Here is the exported experiment data:
        <br>
        <a href="${signedURLMonitored}">Monitored Experiment Data</a>`;

      const emailSubject = `Exported Data for the experiment: ${experiment.experimentName}`;
      // send email to the user
      logger.info({ message: `Sending export data email to ${email}` });
      try {
        await this.awsService.sendEmail(email_from, email, emailText, emailSubject);
      } catch (err) {
        const error = {
          type: SERVER_ERROR.EMAIL_SEND_ERROR,
          message: 'Email send error',
          httpCode: 500,
        };
        logger.error({ message: `Export Data email unsuccessful:`, details: error });
        throw error;
      }
      await this.experimentAuditLogRepository.saveRawJson(
        LOG_TYPE.EXPERIMENT_DATA_EXPORTED,
        { experimentId: experiment.experimentId, experimentName: experiment.experimentName },
        user
      );
      logger.info({ message: `Exported Data emailed successfully to ${email}` });
    } catch (err) {
      const error = err as ErrorWithType;
      error.type = SERVER_ERROR.EMAIL_SEND_ERROR;
      logger.error({ message: `Export Data email unsuccessful:`, details: error });
      throw error;
    } finally {
      // delete local file copy
      await fs.promises.rm(fileName, { force: true }).catch((err) => {
        logger.error({ message: `Error deleting temporary export file ${fileName}`, details: err });
      });
    }

    logger.info({ message: 'Completing experiment data export' });
  }

  /**
   * Collapses the per-condition/decision-point rows of `getExperimentDetailsForCSVDataExport()` into one experiment
   * with a `details` entry per row.
   */
  private formatExperimentDetails(experimentDetails: ExperimentDetailsForCSVData[]): ExperimentDetailsForCSVData {
    const item = experimentDetails[0];
    return {
      experimentId: item.experimentId,
      experimentName: item.experimentName,
      context: item.context,
      assignmentUnit: item.assignmentUnit,
      group: item.group,
      consistencyRule: item.consistencyRule,
      designType: item.designType,
      algorithmType: item.algorithmType,
      stratification: item.stratification,
      postRule: item.postRule,
      enrollmentStartDate: item.enrollmentStartDate,
      enrollmentCompleteDate: item.enrollmentCompleteDate,
      conditionOrder: item.conditionOrder,
      details: experimentDetails
        .filter((detail) => detail.experimentId === item.experimentId)
        .map((detail) => ({
          expConditionId: detail.expConditionId,
          conditionName: detail.conditionName,
          revertTo: detail.revertTo,
          payload: detail.payload,
          excludeIfReached: detail.excludeIfReached,
          expDecisionPointId: detail.expDecisionPointId,
        })),
    };
  }

  /**
   * Writes the export CSV to `fileName` one chunk of enrolled users at a time, so memory stays bounded by the chunk
   * size rather than by the experiment's total enrollments x decision points. Returns the number of data rows
   * written (the header row is only written when at least one data row is).
   */
  private async writeExportCSV(
    experiment: ExperimentDetailsForCSVData,
    fileName: string,
    logger: UpgradeLogger
  ): Promise<number> {
    const isWithinSubjects = experiment.assignmentUnit === ASSIGNMENT_UNIT.WITHIN_SUBJECTS;

    // query id -> column header; queries sharing a metric key share a column (the later query's value wins)
    const queryHeadersMap = new Map<string, string>();
    const queries = await this.logRepository.getQueriesWithLogsForExport(experiment.experimentId);
    queries.forEach(({ id, key }) => queryHeadersMap.set(id, key.split(METRICS_JOIN_TEXT).join('->')));
    const columns = Array.from(new Set([...EXPORT_BASE_COLUMNS, ...queryHeadersMap.values()]));

    const userIds = await this.analyticsRepository.getEnrolledUserIdsForExport(experiment.experimentId);
    logger.info({
      message: `Exporting ${userIds.length} enrolled users in chunks of ${EXPORT_USER_CHUNK_SIZE}`,
      details: { experimentId: experiment.experimentId },
    });

    const stringifier = stringify({ header: true, columns });
    const done = pipeline(stringifier, fs.createWriteStream(fileName));
    // observe a failure immediately (it is re-thrown by the `await done` below) so it never goes unhandled while
    // the next chunk is being queried
    done.catch(() => undefined);

    let rowCount = 0;
    try {
      for (let i = 0; i < userIds.length; i += EXPORT_USER_CHUNK_SIZE) {
        const userIdChunk = userIds.slice(i, i + EXPORT_USER_CHUNK_SIZE);
        const [csvExportData, queryData] = await Promise.all([
          this.analyticsRepository.getCSVDataForExport(experiment, experiment.experimentId, userIdChunk),
          // no query has a log from an enrolled user, so there are no query columns to fill
          queryHeadersMap.size > 0
            ? this.logRepository.getLogsForExportUsers(experiment.experimentId, userIdChunk)
            : Promise.resolve([] as LogsForExport),
        ]);
        const queryValuesByRow = this.aggregateQueryValues(queryData, isWithinSubjects);

        for (const row of csvExportData) {
          const queryKey = isWithinSubjects ? `${row.userId}_${row.uniquifier}` : row.userId;
          const record = this.formatExportRow(row, queryValuesByRow.get(queryKey) ?? {}, queryHeadersMap);
          rowCount++;
          if (!stringifier.write(record)) {
            // back-pressure: wait for the file to catch up before building more rows. A failed pipeline destroys
            // the stringifier with its error, which rejects the `once` wait; if that has already happened, `done`
            // holds the error.
            if (stringifier.destroyed) {
              await done;
            } else {
              await once(stringifier, 'drain');
            }
          }
        }
      }
      stringifier.end();
    } catch (err) {
      stringifier.destroy(err as Error);
      // let the file stream finish closing (it may still be opening the file) before the caller removes the file
      await done.catch(() => undefined);
      throw err;
    }
    await done;
    return rowCount;
  }

  /**
   * Reduces one chunk of logs to a query value per user (or, for within-subjects experiments, per user and
   * uniquifier), keyed by query id.
   */
  private aggregateQueryValues(queryData: LogsForExport, isWithinSubjects: boolean): Map<string, Record<string, any>> {
    const queryValues = new Map<string, Record<string, any>>();
    const splitCache = new Map<string, string[]>();
    const splitKey = (key: string): string[] => {
      if (!splitCache.has(key)) {
        splitCache.set(key, key.split(METRICS_JOIN_TEXT));
      }
      return splitCache.get(key);
    };
    const readValue = (keySplitArray: string[], data: Record<string, any>) =>
      keySplitArray.reduce((accumulator, attribute: string) => accumulator[attribute], data);

    if (isWithinSubjects) {
      queryData.forEach((query) => {
        const key = `${query.userId}_${query.uniquifier}`;
        if (!queryValues.has(key)) {
          queryValues.set(key, {});
        }
        const value = readValue(splitKey(query.key), query.data);
        queryValues.get(key)[query.id] = query.type === IMetricMetaData.CONTINUOUS ? +value : value;
      });
      return queryValues;
    }

    // group data according to user and query id
    const groupedUser = new Map<string, Map<string, LogForExport[]>>();
    queryData.forEach((individualData) => {
      if (!groupedUser.has(individualData.userId)) {
        groupedUser.set(individualData.userId, new Map());
      }
      const userLogs = groupedUser.get(individualData.userId);
      if (!userLogs.has(individualData.id)) {
        userLogs.set(individualData.id, []);
      }
      userLogs.get(individualData.id).push(individualData);
    });

    // apply each query's repeated measure
    groupedUser.forEach((userLogs, userId) => {
      const userValues: Record<string, any> = {};
      queryValues.set(userId, userValues);
      userLogs.forEach((logs, queryId) => {
        const { repeatedMeasure, key, type } = logs[0];
        const keySplitArray = splitKey(key);
        switch (repeatedMeasure) {
          case REPEATED_MEASURE.earliest:
          case REPEATED_MEASURE.mostRecent: {
            const pickLater = repeatedMeasure === REPEATED_MEASURE.mostRecent;
            const jsonLog = logs.reduce((accumulator, doc) => {
              const accumulatorTime = new Date(accumulator.updatedAt).getTime();
              const docTime = new Date(doc.updatedAt).getTime();
              return (pickLater ? docTime > accumulatorTime : docTime < accumulatorTime) ? doc : accumulator;
            }).data;
            const value = readValue(keySplitArray, jsonLog);
            userValues[queryId] = type === IMetricMetaData.CONTINUOUS ? +value : value;
            break;
          }
          default: {
            const totalSum = logs.reduce((accumulator, doc) => accumulator + +readValue(keySplitArray, doc.data), 0);
            userValues[queryId] = totalSum / logs.length;
            break;
          }
        }
      });
    });
    return queryValues;
  }

  private formatExportRow(
    row: CSVExportDataRow,
    queryObject: Record<string, any>,
    queryHeadersMap: Map<string, string>
  ): Record<string, any> {
    const queryDataToAdd: Record<string, any> = {};
    queryHeadersMap.forEach((header, queryId) => {
      queryDataToAdd[header] = queryObject[queryId] || '';
    });

    const revertToCondition = row.revertTo ? row.revertTo : 'Default';
    const postRule = row.postRule === 'assign' ? `Assign: ${revertToCondition}` : 'Continue';
    const excludeIfReached = row.excludeIfReached ? 'TRUE' : 'FALSE';
    const stratification =
      row.stratification && row.stratificationValue ? `${row.stratification}: ${row.stratificationValue}` : 'NA';
    const target = row.target ? ` (${row.target})` : '';
    const decisionPoint = row.site + target;

    return {
      ExperimentId: row.experimentId,
      ExperimentName: row.experimentName,
      UserId: row.userId,
      AppContext: row.context[0],
      UnitOfAssignment: row.assignmentUnit,
      GroupType: row.group ? row.group : 'NA',
      GroupId: row.enrollmentGroupId ? row.enrollmentGroupId : 'NA',
      ConsistencyRule: row.consistencyRule ? row.consistencyRule : 'NA',
      ConditionOrder: row.conditionOrder ? row.conditionOrder : 'NA',
      DesignType: row.designType,
      AlgorithmType: row.algorithmType,
      Stratification: stratification,
      DecisionPoint: decisionPoint,
      ExcludeifReached: excludeIfReached,
      ConditionName: row.conditionName,
      Payload: row.payload ? row.payload : row.conditionName,
      PostRule: postRule,
      EnrollmentStartDate: row.enrollmentStartDate ? new Date(row.enrollmentStartDate).toISOString() : 'NA',
      EnrollmentCompleteDate: row.enrollmentCompleteDate ? new Date(row.enrollmentCompleteDate).toISOString() : 'NA',
      MarkExperimentPointTime: row.markExperimentPointTime ? new Date(row.markExperimentPointTime).toISOString() : 'NA',
      EnrollmentCode: row.enrollmentCode,
      ...queryDataToAdd,
    };
  }
}
