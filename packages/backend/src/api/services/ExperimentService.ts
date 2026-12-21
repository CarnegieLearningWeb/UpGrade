/* eslint-disable no-var */
import { GroupExclusion } from '../models/GroupExclusion';
import { ErrorWithType } from '../errors/ErrorWithType';
import { Service } from 'typedi';
import { InjectDataSource, InjectRepository } from '../../typeorm-typedi-extensions';
import { ExperimentRepository } from '../repositories/ExperimentRepository';
import {
  Experiment,
  IExperimentSearchParams,
  EXPERIMENT_SEARCH_KEY,
  IExperimentSortParams,
} from '../models/Experiment';

import { ExperimentConditionRepository } from '../repositories/ExperimentConditionRepository';
import { DecisionPointRepository, DecisionPointUsageCount } from '../repositories/DecisionPointRepository';
import { ExperimentCondition } from '../models/ExperimentCondition';
import { DecisionPoint } from '../models/DecisionPoint';
import { ExperimentSchedulerService } from './ExperimentSchedulerService';
import { In, EntityManager, DataSource } from 'typeorm';
import { ExperimentAuditLogRepository } from '../repositories/ExperimentAuditLogRepository';
import { diffString } from 'json-diff';
import {
  LOG_TYPE,
  EXPERIMENT_STATE,
  CONSISTENCY_RULE,
  SERVER_ERROR,
  EXCLUSION_CODE,
  SEGMENT_TYPE,
  EXPERIMENT_TYPE,
  CACHE_PREFIX,
  ASSIGNMENT_UNIT,
  FILTER_MODE,
  LIST_FILTER_MODE,
  EXPERIMENT_LIST_OPERATION,
  IImportError,
  IMPORT_COMPATIBILITY_TYPE,
  PAYLOAD_TYPE,
  POST_EXPERIMENT_RULE,
  EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES,
  EXPERIMENT_STATE_INTERNAL_NAME_OVERRIDES,
  STANDARD_LIST_TYPE,
  normalizeStandardListType,
} from 'upgrade_types';
import { IndividualExclusionRepository } from '../repositories/IndividualExclusionRepository';
import { GroupExclusionRepository } from '../repositories/GroupExclusionRepository';
import { MonitoredDecisionPointRepository } from '../repositories/MonitoredDecisionPointRepository';
import { UserDTO } from '../DTO/UserDTO';
import { ASSIGNMENT_TYPE } from '../../types/index';
import { MonitoredDecisionPoint } from '../models/MonitoredDecisionPoint';
import { ExperimentUserRepository } from '../repositories/ExperimentUserRepository';
import { PreviewUserService } from './PreviewUserService';
import { AuditLogData } from 'upgrade_types';
import { Query } from '../models/Query';
import { MetricRepository } from '../repositories/MetricRepository';
import { QueryRepository } from '../repositories/QueryRepository';
import { env } from '../../env';
import { ErrorService } from './ErrorService';
import { StateTimeLog } from '../models/StateTimeLogs';
import { BadRequestError } from 'routing-controllers';
import { StateTimeLogsRepository } from '../repositories/StateTimeLogsRepository';
import { UpgradeLogger } from '../../lib/logger/UpgradeLogger';
import { IndividualExclusion } from '../models/IndividualExclusion';
import { SegmentInputValidator } from '../controllers/validators/SegmentInputValidator';
import { Segment } from '../models/Segment';
import { SegmentService } from './SegmentService';
import { ExperimentPrecomputedSegmentService } from './ExperimentPrecomputedSegmentService';
import { ExperimentSegmentInclusion } from '../models/ExperimentSegmentInclusion';
import { ExperimentSegmentInclusionRepository } from '../repositories/ExperimentSegmentInclusionRepository';
import { ExperimentSegmentExclusion } from '../models/ExperimentSegmentExclusion';
import { ExperimentSegmentExclusionRepository } from '../repositories/ExperimentSegmentExclusionRepository';
import { ConditionPayload } from '../models/ConditionPayload';
import { ConditionPayloadRepository } from '../repositories/ConditionPayloadRepository';
import { Factor } from '../models/Factor';
import { FactorRepository } from '../repositories/FactorRepository';
import { Level } from '../models/Level';
import { LevelRepository } from '../repositories/LevelRepository';
import { LevelCombinationElement } from '../models/LevelCombinationElement';
import { LevelCombinationElementRepository } from '../repositories/LevelCombinationElements';
import {
  ConditionValidator,
  ExperimentDTO,
  FactorValidator,
  PartitionValidator,
  ParticipantsValidator,
  ExperimentFile,
  ValidatedExperimentError,
  ConditionPayloadValidator,
} from '../DTO/ExperimentDTO';
import { FactorDTO } from '../DTO/FactorDTO';
import { LevelDTO } from '../DTO/LevelDTO';
import { CacheService } from './CacheService';
import { QueryService } from './QueryService';
import {
  LIST_VALUE_SEARCH_PATTERN_PARAMETER,
  buildListValueSearchPattern,
  getListValueSearchPredicate,
  isListValueSearchKey,
} from './listValueSearchHelpers';
import { ArchivedStats } from '../models/ArchivedStats';
import { ArchivedStatsRepository } from '../repositories/ArchivedStatsRepository';
import { isUUID, validate } from 'class-validator';
import { plainToClass } from 'class-transformer';
import { StratificationFactorRepository } from '../repositories/StratificationFactorRepository';
import { ExperimentDetailsForCSVData } from '../repositories/AnalyticsRepository';
import { MetricService } from './MetricService';
import { ExperimentAuditLog } from '../models/ExperimentAuditLog';
import { SegmentRepository } from '../repositories/SegmentRepository';
import { NotFoundException } from '@nestjs/common/exceptions';
import { DeletionTransaction } from '../../types/DeletionTransaction';

const errorRemovePart = 'An instance of ExperimentDTO has failed the validation:\n - ';
const stratificationErrorMessage =
  'Import Stratification Factor from Participants Menu > Stratification before using it';
const oldVersionErrorMessage =
  'Warning: this experiment file is incompatible(older) with the current version of UpGrade. Some features may not import or function as intended.';
const newVersionErrorMessage =
  'Warning: this experiment file is incompatible(newer) with the current version of UpGrade. Some features may not import or function as intended.';
@Service()
export class ExperimentService {
  backendVersion = env.app.version;
  allIdMap = {};

  constructor(
    @InjectRepository() protected experimentRepository: ExperimentRepository,
    @InjectRepository() protected experimentConditionRepository: ExperimentConditionRepository,
    @InjectRepository() protected decisionPointRepository: DecisionPointRepository,
    @InjectRepository() protected experimentAuditLogRepository: ExperimentAuditLogRepository,
    @InjectRepository() protected individualExclusionRepository: IndividualExclusionRepository,
    @InjectRepository() protected groupExclusionRepository: GroupExclusionRepository,
    @InjectRepository() protected monitoredDecisionPointRepository: MonitoredDecisionPointRepository,
    @InjectRepository() protected userRepository: ExperimentUserRepository,
    @InjectRepository() protected metricRepository: MetricRepository,
    @InjectRepository() protected queryRepository: QueryRepository,
    @InjectRepository() protected stateTimeLogsRepository: StateTimeLogsRepository,
    @InjectRepository() protected experimentSegmentInclusionRepository: ExperimentSegmentInclusionRepository,
    @InjectRepository() protected experimentSegmentExclusionRepository: ExperimentSegmentExclusionRepository,
    @InjectRepository() protected segmentRepository: SegmentRepository,
    @InjectRepository() protected conditionPayloadRepository: ConditionPayloadRepository,
    @InjectRepository() protected factorRepository: FactorRepository,
    @InjectRepository() protected levelRepository: LevelRepository,
    @InjectRepository() protected levelCombinationElementsRepository: LevelCombinationElementRepository,
    @InjectRepository() protected archivedStatsRepository: ArchivedStatsRepository,
    @InjectRepository() protected stratificationRepository: StratificationFactorRepository,
    @InjectDataSource() protected dataSource: DataSource,
    protected previewUserService: PreviewUserService,
    protected segmentService: SegmentService,
    protected experimentSchedulerService: ExperimentSchedulerService,
    protected errorService: ErrorService,
    protected cacheService: CacheService,
    protected queryService: QueryService,
    protected metricService: MetricService,
    protected experimentPrecomputedSegmentService: ExperimentPrecomputedSegmentService
  ) {}

  public async find(logger?: UpgradeLogger): Promise<ExperimentDTO[]> {
    if (logger) {
      logger.info({ message: `Find all experiments` });
    }
    const experiments = await this.experimentRepository.findAllExperiments();
    return experiments.map((experiment) => {
      experiment.state = EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[experiment.state] || experiment.state;
      experiment.stateTimeLogs = this.transformStateTimeLogs(experiment.stateTimeLogs);
      return this.reducedConditionPayload(this.formattingPayload(this.formattingConditionPayload(experiment)));
    });
  }

  public findAllName(logger: UpgradeLogger): Promise<Array<Pick<Experiment, 'id' | 'name'>>> {
    logger.info({ message: `Find all experiment names` });
    return this.experimentRepository.findAllName();
  }

  public async findPaginated(
    skip: number,
    take: number,
    logger: UpgradeLogger,
    searchParams?: IExperimentSearchParams,
    sortParams?: IExperimentSortParams
  ): Promise<[Experiment[], number]> {
    logger.info({ message: `Find paginated experiments` });

    let paginatedParentSubQuery = this.experimentRepository
      .createQueryBuilder()
      .subQuery()
      .from(Experiment, 'experiment')
      .select('experiment.id')
      .leftJoin('experiment.partitions', 'partitions')
      .groupBy('experiment.id');
    let listValueSearchPattern: string | undefined;

    if (searchParams && searchParams.string !== '') {
      const whereClause = this.paginatedSearchString(searchParams);
      paginatedParentSubQuery = paginatedParentSubQuery.andWhere(whereClause);
      if (isListValueSearchKey(searchParams.key)) {
        listValueSearchPattern = buildListValueSearchPattern(searchParams.string);
        paginatedParentSubQuery = paginatedParentSubQuery.setParameter(
          LIST_VALUE_SEARCH_PATTERN_PARAMETER,
          listValueSearchPattern
        );
      }
    }

    // Filter out archived experiments unless specifically searching by status
    if (searchParams?.key !== EXPERIMENT_SEARCH_KEY.STATUS) {
      paginatedParentSubQuery = paginatedParentSubQuery.andWhere(`experiment.state != 'archived'`);
    }

    if (sortParams) {
      paginatedParentSubQuery = paginatedParentSubQuery
        .addGroupBy(`experiment.${sortParams.key}`)
        .orderBy(`experiment.${sortParams.key}`, sortParams.sortAs)
        .addOrderBy('experiment.id', 'ASC');
    } else {
      paginatedParentSubQuery = paginatedParentSubQuery
        .addGroupBy('experiment.updatedAt')
        .orderBy('experiment.updatedAt', 'DESC')
        .addOrderBy('experiment.id', 'ASC');
    }

    const countQuery = paginatedParentSubQuery.clone();

    paginatedParentSubQuery = paginatedParentSubQuery.limit(take).offset(skip);

    let queryBuilderToReturn = this.experimentRepository
      .createQueryBuilder('experiment')
      .leftJoinAndSelect('experiment.partitions', 'partitions')
      .leftJoinAndSelect('experiment.experimentSegmentInclusion', 'experimentSegmentInclusion')
      .where(`experiment.id IN ${paginatedParentSubQuery.getQuery()}`);

    if (listValueSearchPattern) {
      queryBuilderToReturn = queryBuilderToReturn.setParameter(
        LIST_VALUE_SEARCH_PATTERN_PARAMETER,
        listValueSearchPattern
      );
    }

    if (sortParams) {
      queryBuilderToReturn = queryBuilderToReturn
        .addOrderBy(`experiment.${sortParams.key}`, sortParams.sortAs)
        .addOrderBy('experiment.id', 'ASC');
    } else {
      queryBuilderToReturn = queryBuilderToReturn
        .addOrderBy('experiment.updatedAt', 'DESC')
        .addOrderBy('experiment.id', 'ASC');
    }
    const [experimentData, count] = await Promise.all([queryBuilderToReturn.getMany(), countQuery.getCount()]);
    return [
      experimentData.map((experiment) => {
        return {
          ...experiment,
          state: EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[experiment.state] || experiment.state,
          stateTimeLogs: this.transformStateTimeLogs(experiment.stateTimeLogs),
        };
      }),
      count || 0,
    ];
  }

  public async getSingleExperiment(id: string, logger?: UpgradeLogger): Promise<ExperimentDTO | undefined> {
    const [experiment, decisionPointUsageCounts] = await Promise.all([
      this.findOne(id, logger),
      this.decisionPointRepository.getUsageCountsForExperiment(id),
    ]);

    if (experiment) {
      return this.attachDecisionPointUsageCounts(
        this.reducedConditionPayload(this.formattingPayload(experiment)),
        decisionPointUsageCounts
      );
    } else {
      return undefined;
    }
  }

  private attachDecisionPointUsageCounts(
    experiment: ExperimentDTO,
    decisionPointUsageCounts: DecisionPointUsageCount[]
  ): ExperimentDTO {
    const decisionPointUsageCountById = new Map(
      decisionPointUsageCounts.map(({ decisionPointId, usedByCount }) => [decisionPointId, Number(usedByCount)])
    );

    return {
      ...experiment,
      partitions: experiment.partitions.map((decisionPoint) => ({
        ...decisionPoint,
        usedByCount: decisionPointUsageCountById.get(decisionPoint.id) ?? 0,
      })),
    };
  }

  public async findOne(id: string, logger?: UpgradeLogger): Promise<Experiment | undefined> {
    if (logger) {
      logger.info({ message: `Find experiment by id => ${id}` });
    }
    const experiment = await this.experimentRepository.findOneExperiment(id);

    if (experiment) {
      experiment.experimentSegmentExclusion = this.inferListTypesForExperimentListForExperimentRedesignDataChange(
        experiment.experimentSegmentExclusion
      );
      experiment.experimentSegmentInclusion = this.inferListTypesForExperimentListForExperimentRedesignDataChange(
        experiment.experimentSegmentInclusion
      );
      experiment.state = EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[experiment.state] || experiment.state;
      experiment.stateTimeLogs = this.transformStateTimeLogs(experiment.stateTimeLogs);
      return this.formattingConditionPayload(experiment);
    } else {
      return undefined;
    }
  }

  public async getExperimentDetailsForCSVDataExport(experimentId: string): Promise<ExperimentDetailsForCSVData[]> {
    return await this.experimentRepository.fetchExperimentDetailsForCSVDataExport(experimentId);
  }

  public getTotalCount(): Promise<number> {
    return this.experimentRepository.count();
  }

  public getContextMetaData(logger: UpgradeLogger): object {
    logger.info({ message: `Get context metadata` });
    return {
      contextMetadata: env.initialization.contextMetadata,
    };
  }

  /**
   * Returns the valid experiments for a context.
   *
   * The cache is an in-memory store, so this hands back the same object reference on every hit. That
   * used to require a defensive `JSON.parse(JSON.stringify(...))` deep copy on every assignment
   * request, because `formattingConditionPayload` mutated what it was given. That function now builds
   * new objects instead, so the cached graph is never written to and the per-request copy is gone.
   *
   * Callers must keep it that way: treat this result, and everything reachable from it, as read-only.
   */
  public async getCachedValidExperiments(context: string): Promise<Experiment[]> {
    const cacheKey = CACHE_PREFIX.EXPERIMENT_KEY_PREFIX + context;
    return this.cacheService.wrap(
      cacheKey,
      this.experimentRepository.getValidExperiments.bind(this.experimentRepository, context)
    );
  }

  public async getFirstValidContextByDecisionPoint(site: string, target: string): Promise<string | null> {
    return this.experimentRepository.findFirstValidContextByDecisionPoint(site, target);
  }

  public async create(
    experiment: ExperimentDTO,
    currentUser: UserDTO,
    logger: UpgradeLogger,
    options?: {
      createType?: string;
      existingEntityManager?: EntityManager;
    }
  ): Promise<ExperimentDTO> {
    logger.info({ message: 'Create a new experiment =>', details: experiment });
    const { existingEntityManager } = options || {};
    const entityManager = existingEntityManager || this.dataSource.manager;

    // order for condition
    experiment.conditions.forEach((condition, index) => {
      const newCondition = { ...condition, order: index + 1 };
      experiment.conditions[index] = newCondition;
    });

    // order for decisionPoint
    experiment.partitions.forEach((decisionPoint, index) => {
      const newDecisionPoint = { ...decisionPoint, order: index + 1 };
      experiment.partitions[index] = newDecisionPoint;
    });
    experiment.postExperimentRule = POST_EXPERIMENT_RULE.CONTINUE;
    experiment.backendVersion = env.app.version;

    const createdExperiment = await this.addExperimentInDB(experiment, currentUser, logger, entityManager);
    const addListPromises = [];
    if (experiment.experimentSegmentExclusion?.length > 0) {
      addListPromises.push(
        ...experiment.experimentSegmentExclusion.map((exclusion) =>
          this.addList(
            this.getListSegment(exclusion, createdExperiment.context),
            createdExperiment.id,
            LIST_FILTER_MODE.EXCLUSION,
            currentUser,
            logger,
            entityManager
          )
        )
      );
    }
    if (experiment.experimentSegmentInclusion?.length > 0) {
      addListPromises.push(
        ...experiment.experimentSegmentInclusion.map((inclusion) =>
          this.addList(
            this.getListSegment(inclusion, createdExperiment.context),
            createdExperiment.id,
            LIST_FILTER_MODE.INCLUSION,
            currentUser,
            logger,
            entityManager
          )
        )
      );
    }

    // Await EVERY attached list (inclusion AND exclusion) before returning. This must be
    // unconditional: when a caller owns the transaction (existingEntityManager) these inserts run on
    // that transaction, so create() must not return with them still in flight or they would race the
    // caller's commit — and an exclusion-only experiment must still be awaited even though the
    // inclusion branch above was skipped.
    await Promise.all(addListPromises);

    // Populate the experiment_precomputed_segment row from the just-attached lists. When an
    // existingEntityManager was provided the caller owns the (still-open) transaction, so it — not
    // create — must recompute after commit; recomputing here would
    // read uncommitted writes. recomputeForExperiment yields empty arrays when the experiment has no
    // lists, so this also seeds list-less experiments (no separate empty-seed needed).
    if (!existingEntityManager) {
      await this.experimentPrecomputedSegmentService.recomputeForExperiment(createdExperiment.id, logger);
    }

    return createdExperiment;
  }

  public async delete(
    experimentId: string,
    currentUser: UserDTO,
    options?: {
      logger?: UpgradeLogger;
      existingEntityManager?: EntityManager;
      executeTransaction?: DeletionTransaction;
    }
  ): Promise<Experiment | undefined> {
    const { logger, existingEntityManager, executeTransaction } = options;
    if (logger) {
      logger.info({ message: `Delete experiment =>  ${experimentId}` });
    }
    const entityManager = existingEntityManager || this.dataSource.manager;
    const transaction: DeletionTransaction = executeTransaction || ((work) => entityManager.transaction(work));
    return await transaction(async (transactionalEntityManager) => {
      const experiment = await this.experimentRepository.findOneExperiment(experimentId, transactionalEntityManager);

      if (experiment) {
        await this.clearExperimentCacheDetail(experiment.context[0]);

        const deletedExperiment = await this.experimentRepository.deleteById(experimentId, transactionalEntityManager);

        // adding entry in audit log
        const deleteAuditLogData = {
          experimentId: experiment.id,
          experimentName: experiment.name,
        };

        // Add log for experiment deleted
        await this.experimentAuditLogRepository.saveRawJson(
          LOG_TYPE.EXPERIMENT_DELETED,
          deleteAuditLogData,
          currentUser,
          transactionalEntityManager
        );

        await Promise.all(
          experiment.experimentSegmentInclusion.map(async (segmentInclusion) => {
            try {
              await transactionalEntityManager.getRepository(Segment).delete(segmentInclusion.segment.id);
            } catch (err) {
              const error = err as ErrorWithType;
              error.details = 'Error in deleting Experiment Included Segment from DB';
              error.type = SERVER_ERROR.QUERY_FAILED;
              logger.error(error);
              throw error;
            }
          })
        );
        await Promise.all(
          experiment.experimentSegmentExclusion.map(async (segmentExclusion) => {
            try {
              await transactionalEntityManager.getRepository(Segment).delete(segmentExclusion.segment.id);
            } catch (err) {
              const error = err as ErrorWithType;
              error.details = 'Error in deleting Experiment Excluded Segment from DB';
              error.type = SERVER_ERROR.QUERY_FAILED;
              logger.error(error);
              throw error;
            }
          })
        );
        return deletedExperiment;
      }
      return undefined;
    });
  }

  public async update(
    experiment: ExperimentDTO,
    currentUser: UserDTO,
    logger: UpgradeLogger,
    entityManager?: EntityManager
  ): Promise<ExperimentDTO> {
    if (logger) {
      logger.info({ message: `Update the experiment`, details: experiment });
    }
    const updatedExperiment = this.reducedConditionPayload(
      await this.updateExperimentInDB(experiment, currentUser, logger, entityManager)
    );
    const decisionPointUsageCounts = await this.decisionPointRepository.getUsageCountsForExperiment(
      updatedExperiment.id,
      entityManager
    );

    return this.attachDecisionPointUsageCounts(updatedExperiment, decisionPointUsageCounts);
  }

  public async getExperimentalConditions(experimentId: string, logger: UpgradeLogger): Promise<ExperimentCondition[]> {
    logger.info({ message: `getExperimentalConditions experiment => ${experimentId}` });
    const experiment: Experiment = await this.findOne(experimentId, logger);
    return experiment?.conditions;
  }

  public async getExperimentPartitions(experimentId: string, logger: UpgradeLogger): Promise<DecisionPoint[]> {
    logger.info({ message: `getExperimentPartitions experiment => ${experimentId}` });
    const experiment: Experiment = await this.findOne(experimentId, logger);
    return experiment?.partitions;
  }

  public async getAllExperimentPartitions(
    logger: UpgradeLogger
  ): Promise<Array<Pick<DecisionPoint, 'site' | 'target'>>> {
    logger.info({ message: 'getAllExperimentPartitions experiment' });
    return this.decisionPointRepository.partitionPointAndName();
  }

  public async prepareStateTimeLogDoc(
    experimentDoc: Experiment,
    fromState: EXPERIMENT_STATE,
    toState: EXPERIMENT_STATE
  ) {
    const stateTimeLogDoc = new StateTimeLog();
    stateTimeLogDoc.id = crypto.randomUUID();
    stateTimeLogDoc.fromState = fromState;
    stateTimeLogDoc.toState = toState;
    stateTimeLogDoc.timeLog = new Date();
    stateTimeLogDoc.experiment = experimentDoc;
    return stateTimeLogDoc;
  }

  public async updateState(
    experimentId: string,
    state: EXPERIMENT_STATE,
    user: UserDTO,
    logger: UpgradeLogger,
    scheduleDate?: Date,
    entityManager?: EntityManager
  ): Promise<ExperimentDTO> {
    const oldExperiment = await this.experimentRepository.findOneExperiment(experimentId);
    await this.clearExperimentCacheDetail(oldExperiment.context[0]);
    state = EXPERIMENT_STATE_INTERNAL_NAME_OVERRIDES[state] || state;

    // Exclude the user only when the experiment is enrolling. For Preview state we don't need to exclude the user. The client need to provide explicit assignment for preview user to work correctly.
    if (state === EXPERIMENT_STATE.ENROLLING && oldExperiment.state !== EXPERIMENT_STATE.ENROLLMENT_COMPLETE) {
      await this.populateExclusionTable(experimentId, state, logger);
    }

    if (state === EXPERIMENT_STATE.ENROLLING) {
      await this.decisionPointRepository.setAllPendingActivationFalse(experimentId, entityManager);
    }

    if (state === EXPERIMENT_STATE.ARCHIVED) {
      const queryIds = oldExperiment.queries.map((query) => query.id);
      const results = await this.queryService.analyze(queryIds, logger);
      const archivedStatsData: Array<Omit<ArchivedStats, 'createdAt' | 'updatedAt' | 'versionNumber'>> = results.map(
        (result) => {
          const queryId = result.id;
          delete result.id;
          const archivedStats: Omit<ArchivedStats, 'createdAt' | 'updatedAt' | 'versionNumber'> = {
            id: crypto.randomUUID(),
            result: result,
            query: { id: queryId } as Query,
          };
          return archivedStats;
        }
      );
      await this.archivedStatsRepository.saveRawJson(archivedStatsData);
    }

    let data: AuditLogData = {
      experimentId,
      experimentName: oldExperiment.name,
      previousState: oldExperiment.state,
      newState: state,
    };
    if (scheduleDate) {
      data = { ...data, startOn: scheduleDate };
    }
    // add experiment audit logs
    await this.experimentAuditLogRepository.saveRawJson(LOG_TYPE.EXPERIMENT_STATE_CHANGED, data, user, entityManager);

    const stateTimeLogDoc = await this.prepareStateTimeLogDoc(oldExperiment, oldExperiment.state, state);

    // updating the experiment and stateTimeLog
    const stateTimeLogRepo = entityManager ? entityManager.getRepository(StateTimeLog) : this.stateTimeLogsRepository;
    logger.info({ message: `stateTimeLogDoc =>`, details: stateTimeLogDoc });
    await Promise.all([
      this.experimentRepository.updateState(experimentId, state, scheduleDate, entityManager),
      stateTimeLogRepo.save(stateTimeLogDoc),
    ]);

    // updating experiment schedules
    await this.updateExperimentSchedules(experimentId, logger, entityManager);

    oldExperiment.state = EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[state] || state;
    if (scheduleDate) {
      oldExperiment.startOn = scheduleDate;
    }

    const responseStateTimeLog = {
      ...stateTimeLogDoc,
      experiment: { id: oldExperiment.id },
    } as StateTimeLog;

    oldExperiment.stateTimeLogs = [
      ...this.transformStateTimeLogs(oldExperiment.stateTimeLogs),
      this.transformStateTimeLogs([responseStateTimeLog])[0],
    ];

    const updatedExperiment = this.reducedConditionPayload(
      this.formattingPayload(this.formattingConditionPayload(oldExperiment))
    );
    const decisionPointUsageCounts = await this.decisionPointRepository.getUsageCountsForExperiment(
      experimentId,
      entityManager
    );

    return this.attachDecisionPointUsageCounts(updatedExperiment, decisionPointUsageCounts);
  }

  public async verifyExperiments(
    experimentFiles: ExperimentFile[],
    logger: UpgradeLogger
  ): Promise<{ experiments: ExperimentDTO[]; validatedExperiments: ValidatedExperimentError[] }> {
    const validatedExperiments = await this.validateExperiments(experimentFiles, logger);

    const nonErrorExperiments = experimentFiles.filter((file) => {
      // Find the corresponding validation error entry for the file
      const errorEntry = validatedExperiments.find((errorFile) => errorFile.fileName === file.fileName);
      // if error starts with Warning or null is should pass
      return !errorEntry || !errorEntry.error || errorEntry.error.startsWith('Warning');
    });
    const experiments = nonErrorExperiments.map((experimentFile) => {
      let experiment = JSON.parse(experimentFile.fileContent);
      experiment = this.autoFillSomeMissingProperties(experiment);
      experiment = this.deduceExperimentDetails(experiment);
      return experiment;
    });
    for (const experiment of experiments) {
      const duplicateExperiment = await this.experimentRepository.findOneBy({ id: experiment.id });
      if (duplicateExperiment && experiment.id) {
        const error = new Error('Duplicate experiment');
        (error as any).type = SERVER_ERROR.QUERY_FAILED;
        logger.error(error);
        throw error;
      }
      const experimentDecisionPoints = experiment.partitions;
      // Remove the decision points which already exist
      for (const decisionPoint of experimentDecisionPoints) {
        const decisionPointExists = await this.decisionPointRepository.findOneBy({ id: decisionPoint.id });
        if (decisionPointExists) {
          // provide new uuid:
          experimentDecisionPoints[experimentDecisionPoints.indexOf(decisionPoint)].id = crypto.randomUUID();
        }
      }
      // Normalize null or undefined decision point targets to ''
      experimentDecisionPoints.forEach((decisionPoint) => {
        decisionPoint.target = decisionPoint.target || '';
      });

      // Always set the imported experiment to "inactive".
      experiment.state = EXPERIMENT_STATE.INACTIVE;
    }
    return { experiments, validatedExperiments };
  }

  private async updateExperimentSchedules(
    experimentId: string,
    logger: UpgradeLogger,
    entityManager?: EntityManager
  ): Promise<void> {
    const experimentRepo = entityManager ? entityManager.getRepository(Experiment) : this.experimentRepository;
    logger.info({ message: `Updating experiment schedules for experiment ${experimentId}` });
    const experiment = await experimentRepo.findBy({ id: experimentId });
    if (experiment.length > 0) {
      await this.experimentSchedulerService.updateExperimentSchedules(experiment[0], logger, entityManager);
    }
  }

  private async getValidMoniteredDecisionPoints(excludeIfReachedDecisionPoints) {
    return await this.monitoredDecisionPointRepository.find({
      relations: {
        user: true,
      },
      where: {
        site: In(excludeIfReachedDecisionPoints.map((x) => x.site)),
        target: In(excludeIfReachedDecisionPoints.map((x) => x.target)),
      },
    });
  }

  private async populateExclusionTable(
    experimentId: string,
    state: EXPERIMENT_STATE,
    logger: UpgradeLogger
  ): Promise<void> {
    // query all sub-experiment
    const experiment: Experiment = await this.experimentRepository.findOne({
      where: { id: experimentId },
      relations: {
        partitions: true,
      },
    });

    const { consistencyRule, group } = experiment;
    const excludeIfReachedDecisionPoints = experiment.partitions
      .filter((partition) => {
        return partition.excludeIfReached;
      })
      .map(({ site, target }) => {
        return { site: site, target: target };
      });
    // get all preview usersData
    const previewUsers = await this.previewUserService.find(logger);

    // query all monitored experiment point for this experiment Id
    let monitoredDecisionPoints: MonitoredDecisionPoint[] = [];
    if (state === EXPERIMENT_STATE.ENROLLING) {
      monitoredDecisionPoints = await this.getValidMoniteredDecisionPoints(excludeIfReachedDecisionPoints);
    }

    const uniqueUserIds = new Set(
      monitoredDecisionPoints.map((monitoredPoint: MonitoredDecisionPoint) => monitoredPoint.user.id)
    );
    logger.info({
      message: `Found ${monitoredDecisionPoints.length} monitored experiment points`,
      details: monitoredDecisionPoints,
    });

    // end the loop if no users
    if (uniqueUserIds.size === 0) {
      return;
    }

    const userDetails = await this.userRepository.findBy({ id: In([...uniqueUserIds]) });
    // populate Individual and Group Exclusion Table
    if (consistencyRule === CONSISTENCY_RULE.GROUP) {
      const workingGroups = userDetails
        .map((userDetail) => {
          return userDetail.workingGroup && userDetail.workingGroup[group];
        })
        .filter((groupName) => !!groupName);

      // query all user information
      const groupsToExclude = new Set(workingGroups);

      // group exclusion documents
      const groupExclusionDocs: Array<Omit<GroupExclusion, 'id' | 'createdAt' | 'updatedAt' | 'versionNumber'>> = [
        ...groupsToExclude,
      ].map((groupId) => {
        return {
          experiment,
          groupId,
          exclusionCode: EXCLUSION_CODE.REACHED_PRIOR,
        };
      });

      await this.groupExclusionRepository.saveRawJson(groupExclusionDocs);
    }

    if (
      consistencyRule === CONSISTENCY_RULE.INDIVIDUAL ||
      consistencyRule === CONSISTENCY_RULE.GROUP ||
      experiment.assignmentUnit === ASSIGNMENT_UNIT.WITHIN_SUBJECTS
    ) {
      // individual exclusion document
      const individualExclusionDocs: Array<
        Omit<IndividualExclusion, 'id' | 'createdAt' | 'updatedAt' | 'versionNumber'>
      > = [...uniqueUserIds].map((userId) => {
        const user = userDetails.find((userDetail) => userDetail.id === userId);
        const isPreviewUser = previewUsers.find((previewUser) => previewUser.id === userId);
        return {
          user,
          experiment,
          assignmentType: isPreviewUser ? ASSIGNMENT_TYPE.MANUAL : ASSIGNMENT_TYPE.ALGORITHMIC,
          exclusionCode: EXCLUSION_CODE.REACHED_PRIOR,
        };
      });
      await this.individualExclusionRepository.saveRawJson(individualExclusionDocs);
    }
  }

  private checkConditionCodeDefault(conditions: ConditionValidator[]): any {
    // Check for conditionCode is 'default' then return error:
    const hasDefaultConditionCode = conditions.filter(
      (condition) => condition.conditionCode?.toUpperCase() === 'DEFAULT'
    );
    if (hasDefaultConditionCode.length) {
      // TODO remove this validation in the class validator end
      throw new BadRequestError("'default' as ConditionCode is not allowed.");
    }
  }

  private async updateExperimentInDB(
    experiment: ExperimentDTO,
    user: UserDTO,
    logger: UpgradeLogger,
    existingEntityManager?: EntityManager
  ): Promise<Experiment> {
    const entityManager = existingEntityManager || this.dataSource.manager;

    await this.clearExperimentCacheDetail(experiment.context[0]);
    experiment.state = EXPERIMENT_STATE_INTERNAL_NAME_OVERRIDES[experiment.state] || experiment.state;

    // get old experiment document
    const oldExperiment = await this.findOne(experiment.id, logger);
    oldExperiment.state = EXPERIMENT_STATE_INTERNAL_NAME_OVERRIDES[oldExperiment.state] || oldExperiment.state;

    const oldConditions = oldExperiment.conditions;
    const oldDecisionPoints = oldExperiment.partitions;
    const oldQueries = oldExperiment.queries;
    const oldConditionPayloads = oldExperiment.conditionPayloads;
    const isChangingContext = oldExperiment.context[0] !== experiment.context[0];

    let includeListsToReturn = [...oldExperiment.experimentSegmentInclusion];
    let excludeListsToReturn = [...oldExperiment.experimentSegmentExclusion];

    if (isChangingContext) {
      // If the context is changing, we need to delete all lists from the experiment
      logger.info({
        message: `Changing context from ${oldExperiment.context[0]} to ${experiment.context[0]}. Deleting all lists from the experiment.`,
      });
      await this.deleteAllListsFromExperiment(oldExperiment, user, logger, entityManager);
      includeListsToReturn = [];
      excludeListsToReturn = [];
      experiment.filterMode = FILTER_MODE.EXCLUDE_ALL;
    }

    if (this.experimentSchedulerService) {
      this.experimentSchedulerService.updateExperimentSchedules(experiment as any, logger);
    }

    const updatedExperimentResult = await entityManager
      .transaction(async (transactionalEntityManager) => {
        experiment.context = experiment.context.map((context) => context.toLocaleLowerCase());

        const {
          conditions,
          partitions: decisionPoints,
          factors,
          conditionPayloads,
          queries,
          experimentSegmentExclusion,
          experimentSegmentInclusion,
          ...expDoc
        } = experiment;
        const newQueries = isChangingContext ? [] : queries;

        let experimentDoc: Experiment;
        try {
          experimentDoc = await transactionalEntityManager.getRepository(Experiment).save(expDoc);
          // Store state time log for the experiment
          if (oldExperiment.state !== experimentDoc.state) {
            const stateTimeLogDoc = await this.prepareStateTimeLogDoc(
              experimentDoc,
              oldExperiment.state,
              experimentDoc.state
            );
            await transactionalEntityManager.getRepository(StateTimeLog).save(stateTimeLogDoc);
          }
        } catch (err) {
          const error = err as ErrorWithType;
          error.details = `Error in updating experiment document "updateExperimentInDB"`;
          error.type = SERVER_ERROR.QUERY_FAILED;
          logger.error(error);
          throw error;
        }

        // Check for conditionCode is 'default' then return error:
        this.checkConditionCodeDefault(conditions);

        // creating condition docs
        const conditionDocToSave: Array<Partial<Omit<ExperimentCondition, 'levelCombinationElements'>>> =
          (conditions &&
            conditions.length > 0 &&
            conditions.map((condition: ConditionValidator) => {
              condition.id = condition.id || crypto.randomUUID();
              return { ...condition, experiment: experimentDoc };
            })) ||
          [];

        // Only keep payloads for current decision points
        const decisionPointIds = new Set(decisionPoints.map((dp) => dp.id));
        const filteredConditionPayloads = conditionPayloads.reduce((acc, payload) => {
          if (!decisionPointIds.has(payload.decisionPoint)) {
            return acc;
          }
          if (!acc[payload.decisionPoint]) {
            acc[payload.decisionPoint] = {};
          }
          acc[payload.decisionPoint][payload.parentCondition] = payload;
          return acc;
        }, {});

        const oldConditionsById = oldConditions.reduce((acc, oldCondition) => {
          acc[oldCondition.id] = oldCondition;
          return acc;
        }, {});

        const newPayloads = decisionPoints.flatMap((decisionPoint) => {
          return conditions.map((condition) => {
            const payload = filteredConditionPayloads[decisionPoint.id]?.[condition.id];
            if (!payload) {
              const payloadToAdd: ConditionPayloadValidator = {
                id: crypto.randomUUID(),
                parentCondition: condition.id,
                decisionPoint: decisionPoint.id,
                payload: {
                  type: PAYLOAD_TYPE.STRING,
                  value: condition.conditionCode,
                },
              };
              return payloadToAdd;
            }
            // If it's not a custom payload, keep it in sync with conditionCode
            if (payload.payload.value === oldConditionsById[condition.id]?.conditionCode) {
              payload.payload.value = condition.conditionCode;
            }
            return payload;
          });
        });

        const conditionPayloadDocToSave: Array<Partial<ConditionPayload>> =
          (newPayloads &&
            newPayloads.length > 0 &&
            newPayloads.map((conditionPayload) => {
              const conditionPayloadToReturn = {
                id: conditionPayload.id,
                payloadType: conditionPayload.payload.type,
                payloadValue: conditionPayload.payload.value,
                parentConditionId: conditionPayload.parentCondition,
                decisionPointId: conditionPayload.decisionPoint,
              };
              return conditionPayloadToReturn;
            })) ||
          [];

        // creating decision point docs
        const oldDecisionPointsById = new Map(oldDecisionPoints.map((dp) => [dp.id, dp]));
        let promiseArray = [];
        const decisionPointDocToSave =
          (decisionPoints &&
            decisionPoints.length > 0 &&
            decisionPoints.map((decisionPoint: PartitionValidator) => {
              promiseArray.push(
                this.decisionPointRepository.findOne({
                  where: {
                    site: decisionPoint.site,
                    target: decisionPoint.target,
                  },
                })
              );
              decisionPoint.id = decisionPoint.id || crypto.randomUUID();
              const existingDp = oldDecisionPointsById.get(decisionPoint.id);
              const pendingActivation = existingDp ? existingDp.pendingActivation : true;
              return { ...decisionPoint, experiment: experimentDoc, pendingActivation };
            })) ||
          [];

        // creating queries docs
        promiseArray = [];
        let queriesDocToSave =
          (newQueries?.[0] &&
            newQueries.length > 0 &&
            newQueries.map((query: any, index: number) => {
              promiseArray.push(this.metricRepository.findOne({ where: { key: query.metric.key } }));
              // eslint-disable-next-line @typescript-eslint/no-unused-vars
              const { createdAt, updatedAt, versionNumber, metric, ...rest } = query;
              rest.experiment = experimentDoc;
              rest.id = rest.id || crypto.randomUUID();
              rest.order = index + 1;
              return rest;
            })) ||
          [];

        if (promiseArray.length) {
          const metricsDocs = await Promise.all([...promiseArray]);
          queriesDocToSave = queriesDocToSave.map((queryDoc, index) => {
            metricsDocs[index] ? (queryDoc.metric = metricsDocs[index]) : null;
            return queryDoc;
          });
        }

        // delete conditions which don't exist in new experiment document
        const toDeleteConditions = [];
        oldConditions.forEach(({ id }) => {
          if (
            !conditionDocToSave.find((doc) => {
              return doc.id === id;
            })
          ) {
            toDeleteConditions.push(this.experimentConditionRepository.deleteCondition(id, transactionalEntityManager));
          }
        });

        // delete decision points which don't exist in new experiment document
        const activeStates = [EXPERIMENT_STATE.ENROLLING, EXPERIMENT_STATE.ENROLLMENT_COMPLETE];
        const toDeleteDecisionPoints = [];
        oldDecisionPoints.forEach(({ id, site, target, pendingActivation }) => {
          if (
            !decisionPointDocToSave.find((doc) => {
              // normalize undefined/null for target so null-target DPs are not falsely deleted
              return doc.id === id && doc.site === site && (doc.target ?? null) === (target ?? null);
            })
          ) {
            if (activeStates.includes(oldExperiment.state as EXPERIMENT_STATE) && !pendingActivation) {
              throw new BadRequestError(
                `Cannot remove decision point site="${site}" target="${target ?? ''}" from an experiment in state "${
                  oldExperiment.state
                }" — it has already been activated.`
              );
            }
            toDeleteDecisionPoints.push(
              this.decisionPointRepository.deleteDecisionPoint(id, transactionalEntityManager)
            );
          }
        });

        // delete queries which don't exist in new experiment document
        const toDeleteQueries = [];
        const toDeleteQueriesDoc = [];
        oldQueries.forEach((queryDoc) => {
          if (
            !queriesDocToSave.find((doc) => {
              return doc.id === queryDoc.id;
            })
          ) {
            toDeleteQueries.push(this.queryRepository.deleteQuery(queryDoc.id, transactionalEntityManager));
            toDeleteQueriesDoc.push(queryDoc);
          }
        });

        // delete condition payloads which don't exist in new experiment document
        const toDeleteConditionPayloads = [];
        oldConditionPayloads.forEach(({ id }) => {
          if (
            !conditionPayloadDocToSave.find((doc) => {
              return doc.id === id;
            })
          ) {
            toDeleteConditionPayloads.push(
              this.conditionPayloadRepository.deleteConditionPayload(id, transactionalEntityManager, logger)
            );
          }
        });

        // delete old decision points, conditions and queries
        await Promise.all([
          ...toDeleteConditions,
          ...toDeleteDecisionPoints,
          ...toDeleteQueries,
          ...toDeleteConditionPayloads,
          transactionalEntityManager
            .createQueryBuilder()
            .delete()
            .from(Factor)
            .where('experiment IN (:...ids)', { ids: [experimentDoc.id] })
            .execute(),
          // Level combination elements need no delete of their own: deleting the factors cascades to their
          // levels, and each element's level FK is ON DELETE CASCADE. (A separate delete keyed on condition
          // ids used to sit here, but was never executed, and would fail with `IN ()` for an experiment with
          // no conditions.)
        ]);

        // saving conditions, saving decision points and saving queries
        let conditionDocs: ExperimentCondition[];
        let decisionPointDocs: DecisionPoint[];
        let queryDocs: Query[];
        try {
          [conditionDocs, decisionPointDocs, queryDocs] = await Promise.all([
            Promise.all(
              conditionDocToSave.map(async (conditionDoc) => {
                return this.experimentConditionRepository.upsertExperimentCondition(
                  conditionDoc,
                  transactionalEntityManager
                );
              })
            ) as any,
            Promise.all(
              decisionPointDocToSave.map(async (decisionPointDoc) => {
                return this.decisionPointRepository.upsertDecisionPoint(
                  await decisionPointDoc,
                  transactionalEntityManager
                );
              })
            ) as any,
            Promise.all(
              queriesDocToSave.map(async (queryDoc) => {
                return this.queryRepository.upsertQuery(queryDoc, transactionalEntityManager);
              })
            ) as any,
          ]);
        } catch (err) {
          const error = err as Error;
          error.message = `Error in creating conditions, decision points, queries "updateExperimentInDB"`;
          logger.error(error);
          throw error;
        }

        try {
          await Promise.all(
            conditionPayloadDocToSave.map(async (conditionPayload) => {
              return this.conditionPayloadRepository.upsertConditionPayload(
                conditionPayload,
                transactionalEntityManager
              );
            })
          );
        } catch (err) {
          const error = err as Error;
          error.message = `Error in creating conditionPayloads "updateExperimentInDB"`;
          logger.error(error);
          throw error;
        }

        let conditionDocToReturn = conditionDocs.map((conditionDoc) => {
          return { ...conditionDoc, experiment: conditionDoc.experiment };
        });

        const decisionPointDocToReturn = decisionPointDocs.map((decisionPointDoc) => {
          return { ...decisionPointDoc, experiment: decisionPointDoc.experiment };
        });

        const conditionPayloadDocToReturn = conditionPayloadDocToSave.map((conditionPayload) => {
          const parentCondition = conditionDocs.find((c) => c.id === conditionPayload.parentConditionId);
          const decisionPoint = decisionPointDocs.find((dp) => dp.id === conditionPayload.decisionPointId);
          return {
            ...conditionPayload,
            parentCondition: parentCondition,
            decisionPoint: decisionPoint,
          };
        });
        // sort the payloads by decision point order and condition order
        conditionPayloadDocToReturn.sort((a, b) => {
          if (a.decisionPoint.order === b.decisionPoint.order) {
            return a.parentCondition.order - b.parentCondition.order;
          }
          return a.decisionPoint.order - b.decisionPoint.order;
        });

        let factorDocToReturn = [];
        if (experiment.type === EXPERIMENT_TYPE.FACTORIAL) {
          const [factorDoc, levelDoc, levelCombinationElementDoc] = await this.addFactorialDataInDB(
            factors,
            conditionDocToSave as any[],
            experimentDoc,
            transactionalEntityManager,
            logger
          );
          factorDocToReturn = this.formatingFactorAndLevels(factorDoc, levelDoc);
          conditionDocToReturn = this.formatingElements(conditionDocToReturn, levelCombinationElementDoc, levelDoc);
        }

        const queryDocToReturn =
          !!queryDocs &&
          queryDocs.map((queryDoc, index) => {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { metricKey, ...rest } = queryDoc as any;
            return { ...rest, metric: queriesDocToSave[index].metric };
          });

        const newExperiment = {
          ...experimentDoc,
          conditions: conditionDocToReturn as any,
          partitions: decisionPointDocToReturn as any,
          factors: factorDocToReturn as any,
          conditionPayloads: conditionPayloadDocToReturn as any,
          queries: (queryDocToReturn as any) || [],
        };
        const updatedExperiment = this.formattingPayload(newExperiment);

        // removing unwanted params for diff
        const oldExperimentClone: Experiment = JSON.parse(JSON.stringify(oldExperiment));
        delete oldExperimentClone.versionNumber;
        delete oldExperimentClone.updatedAt;
        delete oldExperimentClone.createdAt;
        // Segments are managed via separate actions and not part of this update operation
        delete (oldExperimentClone as any).experimentSegmentInclusion;
        delete (oldExperimentClone as any).experimentSegmentExclusion;

        // Sort based on createdAt to make correct diff
        oldExperimentClone.partitions.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        oldExperimentClone.conditions.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

        oldExperimentClone.partitions.map((decisionPoint) => {
          delete decisionPoint.versionNumber;
          delete decisionPoint.updatedAt;
          delete decisionPoint.createdAt;
          delete (decisionPoint as any).experimentId;
        });
        oldExperimentClone.conditions.map((condition) => {
          delete condition.versionNumber;
          delete condition.updatedAt;
          delete condition.createdAt;
          delete (condition as any).experimentId;
          delete (condition as any).conditionPayloads;
          delete (condition as any).levelCombinationElements;
        });
        (oldExperimentClone.queries || []).map((query: any) => {
          delete query.versionNumber;
          delete query.updatedAt;
          delete query.createdAt;
          delete query.experiment;
          delete query.archivedStats;
        });

        // Ensure this formatting has happened
        const formattedOldClone = this.formattingPayload(oldExperimentClone);

        // removing unwanted params for diff
        const newExperimentClone = JSON.parse(JSON.stringify(updatedExperiment));
        delete newExperimentClone.versionNumber;
        delete newExperimentClone.updatedAt;
        delete newExperimentClone.createdAt;
        // Sort based on createdAt to make correct diff
        newExperimentClone.partitions.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        newExperimentClone.conditions.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

        newExperimentClone.partitions.map((decisionPoint) => {
          delete decisionPoint.versionNumber;
          delete decisionPoint.updatedAt;
          delete decisionPoint.createdAt;
          delete (decisionPoint as any).experimentId;
        });
        newExperimentClone.conditions.map((condition) => {
          delete condition.versionNumber;
          delete condition.updatedAt;
          delete condition.createdAt;
          delete (condition as any).experimentId;
        });
        (newExperimentClone.queries || []).map((query: any) => {
          delete query.versionNumber;
          delete query.updatedAt;
          delete query.createdAt;
          delete query.experiment;
          delete query.archivedStats;
        });

        // Strip timestamps from conditionPayload items and their nested relation objects
        [formattedOldClone, newExperimentClone].forEach((clone) => {
          (clone.conditionPayloads || []).forEach((cp: any) => {
            delete cp.updatedAt;
            delete cp.createdAt;
            delete cp.versionNumber;
            if (cp.parentCondition) {
              delete cp.parentCondition.updatedAt;
              delete cp.parentCondition.createdAt;
              delete cp.parentCondition.versionNumber;
            }
            if (cp.decisionPoint) {
              delete cp.decisionPoint.updatedAt;
              delete cp.decisionPoint.createdAt;
              delete cp.decisionPoint.versionNumber;
            }
          });
        });

        logger.info({ message: 'Updated experiment:', details: updatedExperiment });
        // add AuditLogs here
        const updateAuditLog: AuditLogData = {
          experimentId: experiment.id,
          experimentName: experiment.name,
          diff: diffString(formattedOldClone, newExperimentClone),
        };

        await this.experimentAuditLogRepository.saveRawJson(LOG_TYPE.EXPERIMENT_UPDATED, updateAuditLog, user);
        return { updatedExperiment, toDeleteQueriesDoc };
      })
      .then(async ({ updatedExperiment }) => {
        return {
          ...updatedExperiment,
          stateTimeLogs: this.transformStateTimeLogs(updatedExperiment.stateTimeLogs),
          state: EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[updatedExperiment.state] || updatedExperiment.state,
          experimentSegmentExclusion: excludeListsToReturn,
          experimentSegmentInclusion: includeListsToReturn,
        };
      });

    // If the context changed, deleteAllListsFromExperiment (above) removed every segment list and the
    // filterMode was forced to EXCLUDE_ALL, but the experiment_precomputed_segment row still holds the
    // old member IDs. Recompute it (to empty) after commit so the assignment read path never serves
    // stale inclusion/exclusion data. Mirrors FeatureFlagService.updateFeatureFlagInDB's withRecompute.
    // When a caller owns the transaction (existingEntityManager), the
    // writes are not committed yet, so the caller recomputes after its own commit (see syncUpdate) —
    // the same deferral create() uses.
    if (isChangingContext && !existingEntityManager) {
      this.experimentPrecomputedSegmentService.scheduleRecomputeForExperiments([experiment.id], logger);
    }

    return updatedExperimentResult;
  }

  // private async cleanLogsForQuery(query: Query[]): Promise<void> {
  //   const result = await Promise.all(
  //     query.map(({ metric: { key } }) => {
  //       return this.queryRepository.checkIfQueryExists(key);
  //     })
  //   );

  //   for (let i = 0; i < result.length; i++) {
  //     const value = result[i];
  //     if (!value) {
  //       await this.logRepository.deleteByMetricId(query[i].metric.key);
  //     }
  //   }
  // }

  private async addExperimentInDB(
    experiment: ExperimentDTO,
    user: UserDTO,
    logger: UpgradeLogger,
    entityManager: EntityManager
  ): Promise<ExperimentDTO> {
    await this.clearExperimentCacheDetail(experiment.context[0]);

    const createdExperiment = await entityManager.transaction(async (transactionalEntityManager) => {
      experiment.id = experiment.id || crypto.randomUUID();
      experiment.description = experiment.description || '';

      experiment.context = experiment.context.map((context) => context.toLocaleLowerCase());
      const {
        conditions,
        partitions,
        factors,
        queries,
        experimentSegmentInclusion,
        experimentSegmentExclusion,
        conditionPayloads,
        ...expDoc
      } = experiment;
      // Check for conditionCode is 'default' then return error:
      this.checkConditionCodeDefault(conditions);

      // saving experiment docs
      let experimentDoc: Experiment;
      try {
        experimentDoc = await transactionalEntityManager.getRepository(Experiment).save(expDoc);
        // Store state time log for the experiment in enrolling state.
        if (experimentDoc.state !== EXPERIMENT_STATE.INACTIVE) {
          const stateTimeLogDoc = await this.prepareStateTimeLogDoc(
            experimentDoc,
            EXPERIMENT_STATE.INACTIVE,
            experimentDoc.state
          );
          await transactionalEntityManager.getRepository(StateTimeLog).save(stateTimeLogDoc);
        }
      } catch (err) {
        const error = err as ErrorWithType;
        error.details = 'Error in adding experiment in DB';
        error.type = SERVER_ERROR.QUERY_FAILED;
        logger.error(error);
        throw error;
      }

      // creating condition docs
      const conditionIdMap = new Map<string, string>();
      const conditionDocsToSave: Array<Partial<Omit<ExperimentCondition, 'levelCombinationElements'>>> =
        conditions && conditions.length > 0
          ? conditions.map((condition: ConditionValidator) => {
              const newId = crypto.randomUUID();
              conditionIdMap.set(condition.id, newId);
              condition.id = newId;
              return { ...condition, experiment: experimentDoc };
            })
          : [];

      // creating decision point docs
      // DPs are pending unless the experiment starts directly in an enrolling state
      const internalCreationState = EXPERIMENT_STATE_INTERNAL_NAME_OVERRIDES[experiment.state] || experiment.state;
      const startsPending = internalCreationState !== EXPERIMENT_STATE.ENROLLING;
      const decisionPointIdMap = new Map<string, string>();
      const decisionPointDocsToSave: Array<Partial<DecisionPoint>> =
        partitions && partitions.length > 0
          ? partitions.map((decisionPoint) => {
              const newId = crypto.randomUUID();
              decisionPointIdMap.set(decisionPoint.id, newId);
              decisionPoint.id = newId;
              decisionPoint.description = decisionPoint.description || '';
              return { ...decisionPoint, experiment: experimentDoc, pendingActivation: startsPending };
            })
          : [];

      // creating queries docs
      const promiseArray = [];
      let queryDocsToSave =
        (queries &&
          queries.length > 0 &&
          queries[0] &&
          queries.map((query: any, index: number) => {
            promiseArray.push(this.metricRepository.findOne({ where: { key: query.metric.key } }));
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { createdAt, updatedAt, versionNumber, metric, ...rest } = query;
            rest.experiment = experimentDoc;
            rest.id = crypto.randomUUID();
            rest.order = index + 1;
            return rest;
          })) ||
        [];
      if (promiseArray.length) {
        const metricsDocs = await Promise.all([...promiseArray]);
        queryDocsToSave = queryDocsToSave.map((queryDoc, index) => {
          metricsDocs[index] ? (queryDoc.metric = metricsDocs[index]) : null;
          return queryDoc;
        });

        // filter document which is not having valid metrics
        queryDocsToSave = queryDocsToSave.filter((doc) => doc.metric);
      }

      // saving conditions, decision points, queries, segmentInclude, segmentExclude
      let conditionDocs: ExperimentCondition[];
      let decisionPointDocs: DecisionPoint[];
      let conditionPayloadDoc: ConditionPayload[];
      let queryDocs: any;

      // Helper functions to create promises conditionally
      const createConditionsPromise = () => {
        return conditionDocsToSave.length > 0
          ? this.experimentConditionRepository.insertConditions(conditionDocsToSave, transactionalEntityManager)
          : Promise.resolve([]);
      };

      const createDecisionPointsPromise = () => {
        return decisionPointDocsToSave.length > 0
          ? this.decisionPointRepository.insertDecisionPoint(decisionPointDocsToSave, transactionalEntityManager)
          : Promise.resolve([]);
      };

      const createQueriesPromise = () => {
        return queryDocsToSave.length > 0
          ? this.queryRepository.insertQueries(queryDocsToSave, transactionalEntityManager)
          : Promise.resolve([]);
      };

      try {
        [conditionDocs, decisionPointDocs, queryDocs] = await Promise.all([
          createConditionsPromise(),
          createDecisionPointsPromise(),
          createQueriesPromise(),
        ]);
      } catch (err) {
        const error = err as Error;
        error.message = `Error in creating conditions, decision points, conditionPayloads and queries "addExperimentInDB"`;
        logger.error(error);
        throw error;
      }

      // creating condition payload docs after getting conditionDocs and decisionPointDocs
      if (!conditionPayloads) {
        experiment = { ...experiment, conditionPayloads: [] };
      }
      const conditionPayloadDocToSave: Array<Partial<ConditionPayload>> =
        (conditionPayloads &&
          conditionPayloads.length > 0 &&
          conditionPayloads.map((conditionPayload) => {
            const parentCondition = conditionDocs.find(
              (doc) => doc.id === conditionIdMap.get(conditionPayload.parentCondition)
            );
            if (conditionPayload.parentCondition && !parentCondition) {
              throw new Error(`Parent condition not found for condition payload: ${conditionPayload.id}`);
            }
            const decisionPoint = decisionPointDocs.find(
              (doc) => doc.id === decisionPointIdMap.get(conditionPayload.decisionPoint)
            );
            if (conditionPayload.decisionPoint && !decisionPoint) {
              throw new Error(`Decision point not found for condition payload: ${conditionPayload.id}`);
            }
            const conditionPayloadToReturn = {
              id: crypto.randomUUID(),
              payloadType: conditionPayload.payload.type,
              payloadValue: conditionPayload.payload.value,
              parentCondition,
              decisionPoint,
            };
            return conditionPayloadToReturn;
          })) ||
        [];

      const createConditionPayloadsPromise = () => {
        return conditionPayloadDocToSave.length > 0
          ? this.conditionPayloadRepository.insertConditionPayload(
              conditionPayloadDocToSave,
              transactionalEntityManager
            )
          : Promise.resolve([]);
      };

      try {
        conditionPayloadDoc = await createConditionPayloadsPromise();
      } catch (err) {
        const error = err as Error;
        error.message = `Error in creating conditionPayloads "addExperimentInDB"`;
        logger.error(error);
        throw error;
      }
      let conditionDocToReturn = conditionDocs.map((conditionDoc) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { experimentId, ...restDoc } = conditionDoc as any;
        return restDoc;
      });
      const decisionPointDocToReturn = decisionPointDocs.map((decisionPointDoc) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { experimentId, ...restDoc } = decisionPointDoc as any;
        return restDoc;
      });

      const conditionPayloadDocToReturn = await transactionalEntityManager.getRepository(ConditionPayload).find({
        relations: {
          parentCondition: true,
          decisionPoint: true,
        },
        where: { id: In(conditionPayloadDoc.map((conditionPayload) => conditionPayload.id)) },
      });

      let queryDocToReturn = [];
      if (queryDocs.length > 0) {
        queryDocToReturn = queryDocsToSave;
      }

      let factorDocToReturn = [];
      if (experiment.type === EXPERIMENT_TYPE.FACTORIAL) {
        const [factorDoc, levelDoc, levelCombinationElementDoc] = await this.addFactorialDataInDB(
          factors,
          conditions,
          experimentDoc,
          transactionalEntityManager,
          logger
        );
        factorDocToReturn = this.formatingFactorAndLevels(factorDoc, levelDoc);
        conditionDocToReturn = this.formatingElements(conditionDocToReturn, levelCombinationElementDoc, levelDoc);
      }
      let newExperimentObject;
      if (experimentDoc.experimentSegmentInclusion && experimentDoc.experimentSegmentExclusion) {
        newExperimentObject = {
          ...experimentDoc,
          conditions: conditionDocToReturn as any,
          partitions: decisionPointDocToReturn as any,
          factors: factorDocToReturn as any,
          conditionPayloads: conditionPayloadDocToReturn as any,
          queries: (queryDocToReturn as any) || [],
        };
      } else {
        newExperimentObject = {
          ...experimentDoc,
          conditions: conditionDocToReturn as any,
          partitions: decisionPointDocToReturn as any,
          factors: factorDocToReturn as any,
          conditionPayloads: conditionPayloadDocToReturn as any,
          queries: (queryDocToReturn as any) || [],
        };
      }
      const newExperiment = newExperimentObject;
      return newExperiment;
    });

    // create schedules to start experiment and end experiment
    await this.experimentSchedulerService.updateExperimentSchedules(createdExperiment, logger);

    // add auditLog here
    const createAuditLogData: AuditLogData = {
      experimentId: createdExperiment.id,
      experimentName: createdExperiment.name,
    };
    await this.experimentAuditLogRepository.saveRawJson(LOG_TYPE.EXPERIMENT_CREATED, createAuditLogData, user);
    return this.reducedConditionPayload(this.formattingPayload(createdExperiment));
  }

  public async validateExperiments(
    experimentFiles: ExperimentFile[],
    logger: UpgradeLogger
  ): Promise<ValidatedExperimentError[]> {
    logger.info({ message: `Validating experiments` });

    const validationErrors = await Promise.allSettled(
      experimentFiles.map(async (experimentFile) => {
        let experiment;
        try {
          experiment = JSON.parse(experimentFile.fileContent);
        } catch (error) {
          return {
            fileName: experimentFile.fileName,
            error: 'Invalid JSON',
            compatibilityType: IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE,
          };
        }

        const newExperiment = plainToClass(ExperimentDTO, experiment);
        if (!(newExperiment instanceof ExperimentDTO)) {
          return {
            fileName: experimentFile.fileName,
            error: 'Invalid JSON',
            compatibilityType: IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE,
          };
        }
        const experimentJSONValidationError = await this.validateExperimentJSON(newExperiment);
        const fileName = experimentFile.fileName;

        try {
          experiment = this.autoFillSomeMissingProperties(experiment);
          experiment = this.deduceExperimentDetails(experiment);

          let versionStatus = 0;
          if (experiment.backendVersion) {
            versionStatus = this.compareVersions(newExperiment.backendVersion, this.backendVersion);
          }

          if (experimentJSONValidationError !== '') {
            // If JSON is not valid, return error message
            return {
              fileName: fileName,
              error: experimentJSONValidationError,
              compatibilityType: IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE,
            };
          } else if (versionStatus !== 0) {
            // If version is different, return appropriate warning message
            const versionErrorMessage = versionStatus === 1 ? newVersionErrorMessage : oldVersionErrorMessage;
            return {
              fileName: fileName,
              error: versionErrorMessage,
              compatibilityType: IMPORT_COMPATIBILITY_TYPE.WARNING,
            };
          }
          // If JSON is valid and version is the same, return null for no error
          return { fileName: fileName, error: null, compatibilityType: IMPORT_COMPATIBILITY_TYPE.COMPATIBLE };
        } catch (error: any) {
          return {
            fileName: fileName,
            error: experimentJSONValidationError,
            compatibilityType: IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE,
          };
        }
      })
    );

    // Filter out the files that have no errors
    return validationErrors
      .map((result) => {
        if (result.status === 'fulfilled') {
          return result.value;
        } else {
          const { fileName, error } = result.reason;
          return { fileName: fileName, error: error };
        }
      })
      .filter((error) => error !== null);
  }

  public validateExperimentContext(experiment: ExperimentDTO): string | null {
    const experimentContext = experiment.context[0];
    const contextMetadata = env.initialization.contextMetadata;

    if (!contextMetadata[experimentContext]) {
      return `The app context "${experimentContext}" is not defined in CONTEXT_METADATA.`;
    }

    return null;
  }

  private async validateExperimentJSON(experiment: ExperimentDTO): Promise<string> {
    let errorString = '';
    await validate(experiment).then((errors) => {
      if (errors.length > 0) {
        errors.forEach((error) => {
          let validationError = error.toString();
          validationError = validationError.replace(errorRemovePart, '');
          errorString = errorString + validationError + ', ';
        });
        errorString = errorString.slice(0, -2);
      }
    });

    // Validate app context against CONTEXT_METADATA
    const contextValidationError = this.validateExperimentContext(experiment);
    if (contextValidationError) {
      errorString = errorString ? errorString + ', ' + contextValidationError : contextValidationError;
    }

    if (experiment.stratificationFactor?.stratificationFactorName) {
      const factorFound = await this.stratificationRepository.findOneBy({
        stratificationFactorName: experiment.stratificationFactor.stratificationFactorName,
      });
      if (!factorFound) {
        errorString =
          errorString +
          'Missing Stratification Factor ' +
          experiment.stratificationFactor.stratificationFactorName +
          '. ' +
          stratificationErrorMessage;
      }
    }
    return errorString;
  }

  private deduceExperimentDetails(experiment: Experiment): Experiment {
    experiment.id = crypto.randomUUID();
    // delete createdAt and updatedAt dates to let typeorm handle them and initialize versionNumber as fresh experiment version to detect updates
    delete experiment.createdAt;
    delete experiment.updatedAt;
    delete experiment.versionNumber;
    this.deduceFactors(experiment);
    this.deduceConditions(experiment);
    this.deducePartition(experiment);
    this.deduceConditionPayload(experiment);
    this.deduceParticipants(experiment);
    this.deduceQueries(experiment);
    return experiment;
  }

  autoFillSomeMissingProperties(experiment): ExperimentDTO {
    // modify conditionPayloads to support older exported experiments
    if (experiment.conditionPayloads) {
      experiment.conditionPayloads.forEach((conditionPayload) => {
        if (typeof conditionPayload.parentCondition === 'object') {
          conditionPayload.parentCondition = conditionPayload.parentCondition.id;
        }
        if (typeof conditionPayload.decisionPoint === 'object') {
          conditionPayload.decisionPoint = conditionPayload.decisionPoint?.id;
        }
      });
    }

    return {
      ...experiment,
      backendVersion: experiment.backendVersion || this.backendVersion.toString(),
      filterMode: experiment.filterMode || FILTER_MODE.EXCLUDE_ALL,
    };
  }

  deduceConditions(result) {
    result.conditions.forEach((condition) => {
      this.allIdMap[condition.id] = crypto.randomUUID();
      condition.id = this.allIdMap[condition.id];
      condition.levelCombinationElements.forEach((lce) => {
        lce.id = crypto.randomUUID();
        lce.level.id = this.allIdMap[lce.level.id];
      });
    });
    if (result.revertTo && this.allIdMap[result.revertTo]) {
      result.revertTo = this.allIdMap[result.revertTo];
    }
    if (result.thompsonSamplingConfig?.priors) {
      const remappedPriors = {};
      Object.entries(result.thompsonSamplingConfig.priors).forEach(([oldConditionId, prior]) => {
        const newConditionId = this.allIdMap[oldConditionId];
        if (newConditionId) {
          remappedPriors[newConditionId] = prior;
        }
      });
      result.thompsonSamplingConfig.priors = remappedPriors;
    }
  }

  deduceConditionPayload(result) {
    if (result.conditionAliases) {
      result.conditionPayloads = result.conditionAliases;
      result.conditionAliases.forEach((payload, payloadIndex) => {
        result.conditionPayloads[payloadIndex].payload = {};
        result.conditionPayloads[payloadIndex].payload.type = 'string';
        result.conditionPayloads[payloadIndex].payload.value = payload.aliasName;
      });
      delete result.conditionAliases;
    }
    if (result.conditionPayloads) {
      result.conditionPayloads.forEach((conditionPayload) => {
        conditionPayload.id = crypto.randomUUID();
        conditionPayload.parentCondition = this.allIdMap[conditionPayload.parentCondition];
        if (conditionPayload.decisionPoint) {
          conditionPayload.decisionPoint = this.allIdMap[conditionPayload.decisionPoint];
        }
      });
    }
    return result;
  }

  deducePartition(result) {
    result.partitions.forEach((decisionPoint, decisionPointIndex) => {
      this.allIdMap[decisionPoint.id] = crypto.randomUUID();
      decisionPoint.id = this.allIdMap[decisionPoint.id];
      if (decisionPoint.expPoint) {
        result.partitions[decisionPointIndex].site = decisionPoint.expPoint;
        delete result.partitions[decisionPointIndex].expPoint;
      }

      if (decisionPoint.expId) {
        result.partitions[decisionPointIndex].target = decisionPoint.expId;
        delete result.partitions[decisionPointIndex].expId;
      }

      if (decisionPoint.factors) {
        result.partitions[decisionPointIndex].factors.forEach((factor) => {
          result.factors.push(factor);
        });
        delete result.partitions[decisionPointIndex].factors;
      }
    });

    return result;
  }

  deduceFactors(result) {
    result.factors.forEach((factor, factorIndex) => {
      factor.id = crypto.randomUUID();
      factor.levels.forEach((level, levelIndex) => {
        this.allIdMap[level.id] = crypto.randomUUID();
        level.id = this.allIdMap[level.id];
        if (level.alias) {
          result.factors[factorIndex].levels[levelIndex].payload = {};
          result.factors[factorIndex].levels[levelIndex].payload.type = 'string';
          result.factors[factorIndex].levels[levelIndex].payload.value = level.alias;
          delete result.factors[factorIndex].levels[levelIndex].alias;
        }
      });
    });
  }

  deduceParticipants(result) {
    if (!result.experimentSegmentInclusion) {
      result.experimentSegmentInclusion = [];
    }
    result.experimentSegmentInclusion.forEach(
      (segmentInclusion) => (segmentInclusion.segment.id = crypto.randomUUID())
    );

    if (!result.experimentSegmentExclusion) {
      result.experimentSegmentExclusion = [];
    }
    result.experimentSegmentExclusion.forEach(
      (segmentExclusion) => (segmentExclusion.segment.id = crypto.randomUUID())
    );
  }

  deduceQueries(result) {
    result.queries.forEach((query) => {
      query.id = crypto.randomUUID();
    });
  }

  private compareVersions(version1: string, version2: string): number {
    version1 = version1
      .split('.')
      .map((s) => s.padStart(10))
      .join('.');
    version2 = version2
      .split('.')
      .map((s) => s.padStart(10))
      .join('.');

    if (version1 === version2) {
      return 0;
    } else if (version1 > version2) {
      return 1;
    } else {
      return -1;
    }
  }
  private paginatedSearchString(params: IExperimentSearchParams): string {
    const type = params.key;
    const searchString = params.string.replace(/'/g, "''");
    const likeSearchString = searchString.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    if (type === EXPERIMENT_SEARCH_KEY.ID && !isUUID(searchString)) {
      return '';
    }

    const likeString = `ILIKE '%${likeSearchString}%' ESCAPE '\\'`;
    const searchArray: string[] = [];
    const decisionPointDisplaySearch =
      `(CASE WHEN COALESCE(partitions.target, '') = '' THEN partitions.site ` +
      `ELSE CONCAT(partitions.site, ' (', partitions.target, ')') END) ${likeString}`;
    const addDecisionPointSearch = () => {
      searchArray.push(`partitions.site ${likeString}`);
      searchArray.push(`partitions.target ${likeString}`);
      searchArray.push(decisionPointDisplaySearch);
    };
    const listValueSearch = getListValueSearchPredicate('experiment');

    switch (type) {
      case EXPERIMENT_SEARCH_KEY.NAME:
        searchArray.push(`${type} ${likeString}`);
        break;
      case EXPERIMENT_SEARCH_KEY.STATUS:
        searchArray.push(`state::TEXT = '${this.mapStatusStrings(searchString)}'`);
        break;
      case EXPERIMENT_SEARCH_KEY.CONTEXT:
        searchArray.push(`ARRAY_TO_STRING(${type}, ',') ${likeString}`);
        break;
      case EXPERIMENT_SEARCH_KEY.TAG:
        searchArray.push(`ARRAY_TO_STRING(tags, ',') ${likeString}`);
        break;
      case EXPERIMENT_SEARCH_KEY.ID:
        searchArray.push(`experiment.id = '${searchString}'`);
        break;
      case EXPERIMENT_SEARCH_KEY.DECISION_POINT:
        addDecisionPointSearch();
        break;
      case EXPERIMENT_SEARCH_KEY.LIST_VALUE:
        searchArray.push(listValueSearch);
        break;
      default:
        searchArray.push(`name ${likeString}`);
        searchArray.push(`state::TEXT = '${this.mapStatusStrings(searchString)}'`);
        searchArray.push(`ARRAY_TO_STRING(context, ',') ${likeString}`);
        searchArray.push(`ARRAY_TO_STRING(tags, ',') ${likeString}`);
        addDecisionPointSearch();
        if (type === EXPERIMENT_SEARCH_KEY.ALL) {
          searchArray.push(listValueSearch);
        }
        if (isUUID(searchString)) {
          searchArray.push(`experiment.id = '${searchString}'`);
        }
        break;
    }

    const searchStringConcatenated = `(${searchArray.join(' OR ')})`;
    return searchStringConcatenated;
  }

  /**
   * Hoists conditionPayloads from conditions (factorial) or decision points (everything else) up to
   * the root of the experiment.
   *
   * This does not mutate `experiment` or anything reachable from it. That matters because the
   * assignment read path calls this on experiments handed out by the in-memory cache, which returns
   * the same object reference to every request: mutating here would corrupt the cached graph for all
   * subsequent requests, which is why this call site previously needed a full deep copy of the
   * experiment on every request. Stripped conditions/partitions are rebuilt as new objects instead,
   * and the `parentCondition`/`decisionPoint` back-references point at those same rebuilt objects, so
   * reference identity within the returned experiment matches what the old in-place version produced.
   */
  public formattingConditionPayload(experiment: Experiment): Experiment {
    if (experiment.type === EXPERIMENT_TYPE.FACTORIAL) {
      const conditionPayload: ConditionPayload[] = [];
      const conditions = experiment.conditions.map(({ conditionPayloads, ...rest }) => rest as ExperimentCondition);
      const partitions = (experiment.partitions || []).map(({ conditionPayloads, ...rest }) => rest as DecisionPoint);
      const partitionsById = new Map(partitions.map((partition) => [partition.id, partition]));

      experiment.conditions.forEach((condition, index) => {
        (condition.conditionPayloads || []).forEach((payload) => {
          // Factorial payloads are loaded through their condition, so the decisionPoint relation itself
          // isn't joined; resolve it from the raw column. Without it, the payload would round-trip back
          // to updateExperimentInDB with no decisionPoint and be replaced by the conditionCode default.
          conditionPayload.push({
            ...payload,
            parentCondition: conditions[index],
            decisionPoint: partitionsById.get(payload.decisionPointId) ?? payload.decisionPoint,
          });
        });
      });

      return { ...experiment, conditions, partitions, conditionPayloads: conditionPayload };
    }

    const partitions = experiment.partitions.map(({ conditionPayloads, ...rest }) => rest as DecisionPoint);

    const conditionPayload: ConditionPayload[] = [];
    experiment.partitions.forEach((partition, index) => {
      // Copy before sorting — the source array belongs to the (possibly cached) experiment.
      const conditionPayloadData = [...(partition.conditionPayloads || [])];

      conditionPayloadData.sort((a, b) => a.parentCondition.order - b.parentCondition.order);
      conditionPayloadData.forEach((x) => {
        if (x && experiment.conditions.some((con) => con.id === x.parentCondition.id)) {
          conditionPayload.push({ ...x, decisionPoint: partitions[index] });
        }
      });
    });
    return { ...experiment, partitions, conditionPayloads: conditionPayload };
  }

  public reducedConditionPayload(experiment: Experiment): any {
    const updatedCP = experiment.conditionPayloads.map((conditionPayload) => {
      return {
        ...conditionPayload,
        parentCondition: conditionPayload.parentCondition.id,
        decisionPoint: conditionPayload.decisionPoint?.id,
      };
    });
    return { ...experiment, conditionPayloads: updatedCP };
  }

  public formattingPayload(experiment: Experiment): any {
    const updatedConditionPayloads = experiment.conditionPayloads.map((conditionPayload) => {
      const { payloadType, payloadValue, ...rest } = conditionPayload;
      return {
        ...rest,
        payload: { type: payloadType, value: payloadValue },
      };
    });

    const updatedFactors: FactorDTO[] = experiment.factors.map((factor) => {
      const updatedLevels: LevelDTO[] = factor.levels.map((level) => {
        const { payloadType, payloadValue, ...rest } = level;
        return { ...rest, payload: { type: payloadType, value: payloadValue } };
      });
      const { createdAt, updatedAt, versionNumber, experiment, ...rest } = factor;
      return { ...rest, levels: updatedLevels };
    });

    return { ...experiment, factors: updatedFactors, conditionPayloads: updatedConditionPayloads };
  }

  private mapStatusStrings(statusString: string): string {
    const status = statusString.toLowerCase();

    return EXPERIMENT_STATE_INTERNAL_NAME_OVERRIDES[status] || status;
  }

  private inferListTypesForExperimentListForExperimentRedesignDataChange(
    list: ExperimentSegmentExclusion[] | ExperimentSegmentInclusion[]
  ): ExperimentSegmentExclusion[] | ExperimentSegmentInclusion[] {
    return list.reduce((acc, exclusion) => {
      const inferreedListType = this.inferListType(exclusion.segment);
      if (inferreedListType) {
        exclusion.segment.listType = inferreedListType;
        return [...acc, exclusion];
      }
      return acc;
    }, []);
  }

  private inferListType(segment: Segment) {
    if (segment.listType) {
      return normalizeStandardListType(segment.listType);
    }
    if (
      segment.individualForSegment?.length > 0 &&
      segment.groupForSegment?.length === 0 &&
      segment.subSegments?.length === 0
    ) {
      return STANDARD_LIST_TYPE.INDIVIDUAL;
    }
    if (
      segment.individualForSegment?.length === 0 &&
      segment.groupForSegment?.length > 0 &&
      segment.subSegments?.length === 0
    ) {
      const groupType = segment.groupForSegment[0].type;
      if (segment.groupForSegment.every((val) => val.type !== 'All' && val.type === groupType)) return groupType;
    }
    if (
      segment.individualForSegment?.length === 0 &&
      segment.groupForSegment?.length === 0 &&
      segment.subSegments?.length > 0
    ) {
      return STANDARD_LIST_TYPE.SEGMENT;
    }
    return null;
  }

  public async addList(
    listInput: SegmentInputValidator,
    experimentId: string,
    filterType: LIST_FILTER_MODE,
    currentUser: UserDTO,
    logger: UpgradeLogger,
    transactionalEntityManager?: EntityManager
  ): Promise<ExperimentSegmentInclusion | ExperimentSegmentExclusion> {
    logger.info({ message: `Add ${filterType} list to experiment` });

    const executeTransaction = async (manager: EntityManager) => {
      const segmentToCreate = { type: SEGMENT_TYPE.PRIVATE, ...listInput };

      let newSegment: Segment;
      try {
        newSegment = await this.segmentService.upsertSegmentInPipeline(segmentToCreate, logger, manager);
      } catch (err) {
        const error = new Error(`Error in creating private segment for experiment ${filterType} list: ${err}`);
        (error as any).type = SERVER_ERROR.QUERY_FAILED;
        logger.error(error);
        throw error;
      }

      const experiment = await manager.getRepository(Experiment).findOne({
        where: { id: experimentId },
      });

      const experimentSegmentInclusionOrExclusion =
        filterType === LIST_FILTER_MODE.INCLUSION ? new ExperimentSegmentInclusion() : new ExperimentSegmentExclusion();
      experimentSegmentInclusionOrExclusion.experiment = experiment;
      experimentSegmentInclusionOrExclusion.segment = newSegment;
      try {
        if (filterType === LIST_FILTER_MODE.INCLUSION) {
          await this.experimentSegmentInclusionRepository.insertData(
            [experimentSegmentInclusionOrExclusion],
            logger,
            manager
          );
        } else {
          await this.experimentSegmentExclusionRepository.insertData(
            [experimentSegmentInclusionOrExclusion],
            logger,
            manager
          );
        }
      } catch (err) {
        const error = new Error(`Error in adding segment for experiment ${filterType} list: ${err}`);
        (error as any).type = SERVER_ERROR.QUERY_FAILED;
        logger.error(error);
        throw error;
      }

      const updateAuditLog: AuditLogData = {
        experimentId: experiment.id,
        experimentName: experiment.name,
        list: {
          listId: newSegment?.id,
          listName: newSegment?.name,
          filterType: filterType,
          operation: EXPERIMENT_LIST_OPERATION.CREATED,
        },
      };
      await this.experimentAuditLogRepository.saveRawJson(
        LOG_TYPE.EXPERIMENT_UPDATED,
        updateAuditLog,
        currentUser,
        transactionalEntityManager
      );
      return experimentSegmentInclusionOrExclusion;
    };

    if (transactionalEntityManager) {
      // The caller owns the outer transaction. We must NOT recompute here: recomputeForExperiment
      // reads through its own repositories and cannot see this transaction's uncommitted writes, so
      // it would persist a stale experiment_precomputed_segment row that never self-heals. The caller
      // (create / importExperimentLists) recomputes after it commits.
      return await executeTransaction(transactionalEntityManager);
    } else {
      // withRecompute runs the mutation in its own transaction, then fires a fire-and-forget
      // recompute for the affected experiment after commit — the caller never awaits it.
      return await this.experimentPrecomputedSegmentService.withRecompute(
        logger,
        () => [experimentId],
        () => this.dataSource.transaction(async (manager) => executeTransaction(manager))
      );
    }
  }

  public async deleteList(
    segmentId: string,
    filterType: LIST_FILTER_MODE,
    currentUser: UserDTO,
    logger: UpgradeLogger
  ): Promise<Segment> {
    const existingRecords = await this.getExistingInclusionExclusionSegments([segmentId], filterType);
    if (existingRecords.length === 0) {
      throw new Error(`Segment with ID ${segmentId} not found for ${filterType}`);
    }
    await this.createDeleteListAuditLogs(existingRecords, filterType, currentUser);
    await this.cacheService.resetPrefixCache(CACHE_PREFIX.FEATURE_FLAG_KEY_PREFIX);
    return this.segmentService.deleteSegment(segmentId, logger);
  }

  async createDeleteListAuditLogs(
    existingRecords: ExperimentSegmentInclusion[] | ExperimentSegmentExclusion[],
    filterType: LIST_FILTER_MODE,
    currentUser: UserDTO,
    entityManager?: EntityManager
  ): Promise<void> {
    const auditLogPromises = [];
    for (const existingRecord of existingRecords) {
      // Create the delete list audit log data
      const updateAuditLog = {
        experimentId: existingRecord.experiment.id,
        experimentName: existingRecord.experiment.name,
        list: {
          listId: existingRecord.segment.id,
          listName: existingRecord.segment.name,
          filterType: filterType,
          operation: EXPERIMENT_LIST_OPERATION.DELETED,
        },
      };

      const that = entityManager ? entityManager.getRepository(ExperimentAuditLog) : this.experimentAuditLogRepository;
      const savePromise = that.save({
        type: LOG_TYPE.EXPERIMENT_UPDATED,
        data: updateAuditLog,
        user: currentUser,
      });

      auditLogPromises.push(savePromise);
    }

    // Use Promise.all to run all audit log saving operations concurrently
    await Promise.all(auditLogPromises);
  }

  async getExistingInclusionExclusionSegments(
    segmentIds: string[],
    listFilterMode: LIST_FILTER_MODE
  ): Promise<ExperimentSegmentInclusion[] | ExperimentSegmentExclusion[]> {
    const repo =
      listFilterMode === LIST_FILTER_MODE.INCLUSION
        ? this.experimentSegmentInclusionRepository
        : this.experimentSegmentExclusionRepository;

    const records = await repo.getExistingSegments(segmentIds);

    return records;
  }

  public async updateList(
    listInput: SegmentInputValidator,
    experimentId: string,
    filterType: LIST_FILTER_MODE,
    currentUser: UserDTO,
    logger: UpgradeLogger
  ): Promise<ExperimentSegmentInclusion | ExperimentSegmentExclusion> {
    logger.info({ message: `Update ${filterType} list for experiment` });
    await this.cacheService.resetPrefixCache(CACHE_PREFIX.EXPERIMENT_KEY_PREFIX);
    // withRecompute runs the update transaction, then fires a fire-and-forget recompute for the
    // affected experiment after commit — the caller never awaits it.
    return await this.experimentPrecomputedSegmentService.withRecompute(
      logger,
      () => [experimentId],
      () =>
        this.dataSource.transaction(async (transactionalEntityManager) => {
          // Find the existing record
          let existingRecord: ExperimentSegmentInclusion | ExperimentSegmentExclusion;
          const experiment = await this.experimentRepository.findOne({ where: { id: experimentId } });

          if (filterType === LIST_FILTER_MODE.INCLUSION) {
            existingRecord = await this.experimentSegmentInclusionRepository.findOne({
              where: { experiment: { id: experimentId }, segment: { id: listInput.id } },
              relations: {
                experiment: true,
                segment: true,
              },
            });
          } else {
            existingRecord = await this.experimentSegmentExclusionRepository.findOne({
              where: { experiment: { id: experimentId }, segment: { id: listInput.id } },
              relations: {
                experiment: true,
                segment: true,
              },
            });
          }

          if (!existingRecord) {
            throw new Error(
              `No existing ${filterType} record found for experiment ${listInput.id} and segment ${listInput.id}`
            );
          }

          const { versionNumber, createdAt, updatedAt, type, ...oldSegmentDoc } = existingRecord.segment;

          const oldSegmentDocClone = JSON.parse(JSON.stringify(oldSegmentDoc));
          let newSegmentDocClone;

          // Update the segment
          try {
            // Pass skipScheduleRecompute=true because updateList recomputes the affected experiment via
            // withRecompute after this transaction commits — firing scheduleRecomputeForSegment from
            // inside the transaction risks a stale-read race (reading pre-update members).
            const updatedSegment = await this.segmentService.upsertSegmentInPipeline(
              listInput,
              logger,
              transactionalEntityManager,
              true
            );
            existingRecord.segment = updatedSegment;

            const {
              featureFlagSegmentExclusion,
              featureFlagSegmentInclusion,
              experimentSegmentInclusion,
              experimentSegmentExclusion,
              versionNumber,
              createdAt,
              updatedAt,
              type,
              ...newSegmentDoc
            } = updatedSegment;
            newSegmentDocClone = JSON.parse(JSON.stringify(newSegmentDoc));
          } catch (err) {
            const error = new Error(`Error in updating private segment for experiment ${filterType} list: ${err}`);
            (error as any).type = SERVER_ERROR.QUERY_FAILED;
            logger.error(error);
            throw error;
          }

          // Save the updated record
          try {
            if (filterType === LIST_FILTER_MODE.INCLUSION) {
              await transactionalEntityManager.save(ExperimentSegmentInclusion, existingRecord);
            } else {
              await transactionalEntityManager.save(ExperimentSegmentExclusion, existingRecord);
            }
          } catch (err) {
            const error = new Error(`Error in updating segment for experiment ${filterType} list: ${err}`);
            (error as any).type = SERVER_ERROR.QUERY_FAILED;
            logger.error(error);
            throw error;
          }

          const listData = {
            listId: existingRecord.segment.id,
            listName: existingRecord.segment.name,
            filterType: filterType,
            operation: EXPERIMENT_LIST_OPERATION.UPDATED,
            diff: diffString(oldSegmentDocClone, newSegmentDocClone),
          };

          // update list AuditLogs here
          const updateAuditLog: AuditLogData = {
            experimentId: experiment.id,
            experimentName: experiment.name,
            list: listData,
          };

          await this.experimentAuditLogRepository.saveRawJson(LOG_TYPE.EXPERIMENT_UPDATED, updateAuditLog, currentUser);

          return existingRecord;
        })
    );
  }

  public async importExperimentLists(
    experimentListFiles: ExperimentFile[],
    experimentId: string,
    filterType: LIST_FILTER_MODE,
    currentUser: UserDTO,
    logger: UpgradeLogger
  ): Promise<IImportError[]> {
    logger.info({ message: 'Import experiment lists' });
    const validatedExperiments = await this.segmentService.checkSegmentsValidity(experimentListFiles, true);
    const fileStatusArray = experimentListFiles.map((file) => {
      const validation = validatedExperiments.importErrors.find((error) => error.fileName === file.fileName);
      const isCompatible = validation && validation.compatibilityType !== IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE;

      return {
        fileName: file.fileName,
        error: isCompatible ? validation.compatibilityType : IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE,
      };
    });

    const validFiles: any[] = fileStatusArray
      .filter((fileStatus) => fileStatus.error !== IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE)
      .map((fileStatus) => {
        const experimentListFile = experimentListFiles.find((file) => file.fileName === fileStatus.fileName);
        return this.segmentService.convertJSONStringToSegInputValFormat(experimentListFile.fileContent as string);
      });
    const experiment = await this.experimentRepository.findOne({ where: { id: experimentId } });

    const createdLists: (ExperimentSegmentInclusion | ExperimentSegmentExclusion)[] = await this.dataSource.transaction(
      async (transactionalEntityManager) => {
        const listDocs: (ExperimentSegmentInclusion | ExperimentSegmentExclusion)[] = [];
        for (const list of validFiles) {
          const listDoc: SegmentInputValidator = { ...list, id: crypto.randomUUID(), context: experiment.context[0] };
          const createdList = await this.addList(
            listDoc,
            experimentId,
            filterType,
            currentUser,
            logger,
            transactionalEntityManager
          );

          listDocs.push(createdList);
        }

        return listDocs;
      }
    );

    logger.info({ message: 'Imported experiment lists', details: createdLists });

    // Unlike the interactive write paths (which fire-and-forget via withRecompute), import
    // intentionally awaits the recompute so "import complete" means the experiment_precomputed_segment
    // row is ready. The addList calls above ran inside the (now-committed) transaction, so their
    // writes are visible to this read.
    await this.experimentPrecomputedSegmentService.recomputeForExperiment(experimentId, logger);

    fileStatusArray.forEach((fileStatus) => {
      if (fileStatus.error !== IMPORT_COMPATIBILITY_TYPE.INCOMPATIBLE) {
        fileStatus.error = null;
      }
    });
    return fileStatusArray;
  }

  public async exportAllLists(
    id: string,
    filterType: LIST_FILTER_MODE,
    logger: UpgradeLogger
  ): Promise<SegmentInputValidator[] | null> {
    const experiment = await this.findOne(id, logger);
    let listsArray: SegmentInputValidator[] = [];
    if (experiment) {
      let lists: (ExperimentSegmentInclusion | ExperimentSegmentExclusion)[] = [];
      if (filterType === LIST_FILTER_MODE.INCLUSION) {
        lists = experiment.experimentSegmentInclusion;
      } else if (filterType === LIST_FILTER_MODE.EXCLUSION) {
        lists = experiment.experimentSegmentExclusion;
      } else {
        return null;
      }

      if (!lists.length) return [];

      listsArray = lists.map((list) => {
        const { name, description, context, type, listType } = list.segment;

        const userIds = list.segment.individualForSegment.map((individual) => individual.userId);

        const subSegmentIds = list.segment.subSegments.map((subSegment) => subSegment.id);

        const groups = list.segment.groupForSegment.map((group) => {
          return { type: group.type, groupId: group.groupId };
        });

        const listDoc: SegmentInputValidator = {
          name,
          description,
          context,
          type,
          userIds,
          subSegmentIds,
          groups,
          listType,
        };
        return listDoc;
      });
    } else {
      throw new NotFoundException('Experiment not found.');
    }

    return listsArray;
  }

  private async addFactorialDataInDB(
    factors: FactorValidator[],
    conditions: ConditionValidator[],
    experimentDoc: Experiment,
    transactionalEntityManager: EntityManager,
    logger: UpgradeLogger
  ) {
    const allLevels: Level[] = [];
    const allLevelCombinationElements: Partial<Omit<LevelCombinationElement, 'condition' | 'level'>>[] = [];

    //converting factorDTO to factor
    const normalFactors = (factors || []).map((factor) => {
      const normalLevels = factor.levels.map((level) => {
        const { payload, ...rest } = level;
        return { ...rest, payloadType: payload?.type, payloadValue: payload?.value };
      });
      return { ...factor, levels: normalLevels };
    });

    const allFactors: Array<Partial<Factor>> =
      normalFactors &&
      normalFactors.length > 0 &&
      normalFactors.map((factor) => {
        const factorReturn = {
          id: factor.id || crypto.randomUUID(),
          name: factor.name,
          order: factor.order,
          description: factor.description,
          experiment: experimentDoc,
          levels: [],
        };

        factorReturn.levels = factor.levels.map((level) => {
          return {
            id: level.id || crypto.randomUUID(),
            name: level.name,
            order: level.order,
            description: level.description,
            payloadType: level.payloadType,
            payloadValue: level.payloadValue,
            factor: factorReturn,
          };
        });
        allLevels.push(...factorReturn.levels);
        return factorReturn;
      });

    conditions.forEach((condition) => {
      const array = (condition.levelCombinationElements || []).map((elements) => {
        elements.id = elements.id || crypto.randomUUID();
        // elements.condition = condition;
        return { ...elements, condition: condition };
      });
      allLevelCombinationElements.push(...array);
    });

    let factorDoc: Factor[];
    let levelDoc: Level[];
    let levelCombinationElementsDoc: LevelCombinationElement[];

    try {
      // A factorial experiment is built up a factor at a time, so it is legitimately saved with no factors
      // (and so no levels or level combinations) yet. Skip empty inserts rather than issuing an INSERT with
      // no rows.
      [factorDoc, levelDoc, levelCombinationElementsDoc] = await Promise.all([
        allFactors && allFactors.length > 0
          ? this.factorRepository.insertFactor(allFactors, transactionalEntityManager)
          : Promise.resolve([]),
        allLevels.length > 0
          ? this.levelRepository.insertLevel(allLevels, transactionalEntityManager)
          : Promise.resolve([]),
        allLevelCombinationElements.length > 0
          ? this.levelCombinationElementsRepository.insertLevelCombinationElement(
              allLevelCombinationElements,
              transactionalEntityManager
            )
          : Promise.resolve([]),
      ]);
    } catch (err) {
      const error = err as Error;
      error.message = `Error in creating factors & levels`;
      logger.error(error);
      throw error;
    }

    return [factorDoc, levelDoc, levelCombinationElementsDoc];
  }

  private formatingFactorAndLevels(factors, levels): Factor[] {
    const formatedFactors = factors.map((factor) => {
      return { ...factor, levels: levels.filter((x) => x.factorId == factor.id) };
    });

    formatedFactors.forEach((factor) => {
      factor.levels.forEach((level) => {
        delete level.factorId;
      });
      delete factor.experimentId;
    });
    return formatedFactors;
  }

  private formatingElements(conditions, levelCombinationElements, levels): ExperimentCondition[] {
    const formatedData = conditions.map((condition) => {
      return {
        ...condition,
        levelCombinationElements: levelCombinationElements
          .filter((element) => element.conditionId == condition.id)
          .map((element) => {
            return { ...element, level: levels.find((level) => element.levelId === level.id) };
          }),
      };
    });

    formatedData.forEach((condition) => {
      condition.levelCombinationElements.forEach((element) => {
        delete element.conditionId;
        delete element.levelId;
      });
    });
    return formatedData;
  }

  private getListSegment(list: ParticipantsValidator, context): SegmentInputValidator {
    list.segment.id = crypto.randomUUID();

    const userIds = list.segment.individualForSegment?.map((individual) =>
      individual.userId ? individual.userId : null
    );
    const subSegmentIds = list.segment.subSegments?.map((subSegment) => (subSegment.id ? subSegment.id : null));
    const groups = list.segment.groupForSegment?.map((group) => {
      return group.type && group.groupId ? { type: group.type, groupId: group.groupId } : null;
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { subSegments, ...inputSegment } = list.segment;
    const segmentToAdd = { ...inputSegment, userIds, subSegmentIds, groups, context };

    return {
      ...segmentToAdd,
      id: list.segment.id,
      name: list.segment.name || list.segment.id + ' Segment',
      description: list.segment.description || '',
      context: context[0],
      type: SEGMENT_TYPE.PRIVATE,
    };
  }

  private async clearExperimentCacheDetail(context: string): Promise<void> {
    await this.cacheService.delCache(CACHE_PREFIX.EXPERIMENT_KEY_PREFIX + context);
  }

  private async deleteAllListsFromExperiment(
    oldExperiment: Experiment,
    user: UserDTO,
    logger: UpgradeLogger,
    transactionalEntityManager?: EntityManager
  ): Promise<void> {
    const includeListIds = oldExperiment.experimentSegmentInclusion.map((list) => list.segment.id);
    const excludeListIds = oldExperiment.experimentSegmentExclusion.map((list) => list.segment.id);

    const auditLogPromises = [];

    if (includeListIds.length) {
      const existingInclusionRecords = await this.getExistingInclusionExclusionSegments(
        includeListIds,
        LIST_FILTER_MODE.INCLUSION
      );
      auditLogPromises.push(
        this.createDeleteListAuditLogs(
          existingInclusionRecords,
          LIST_FILTER_MODE.INCLUSION,
          user,
          transactionalEntityManager
        )
      );
    }

    if (excludeListIds.length) {
      const existingExclusionRecords = await this.getExistingInclusionExclusionSegments(
        excludeListIds,
        LIST_FILTER_MODE.EXCLUSION
      );
      auditLogPromises.push(
        this.createDeleteListAuditLogs(
          existingExclusionRecords,
          LIST_FILTER_MODE.EXCLUSION,
          user,
          transactionalEntityManager
        )
      );
    }

    // Delete segments
    const segmentIds = [...includeListIds, ...excludeListIds];
    if (segmentIds.length) {
      await this.segmentRepository.deleteSegments(segmentIds, logger, transactionalEntityManager);
    }
    await Promise.all(auditLogPromises);
  }
  private transformStateTimeLogs(stateTimeLogs: StateTimeLog[]): StateTimeLog[] {
    return (
      stateTimeLogs?.map((log) => {
        return {
          ...log,
          fromState: EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[log.fromState] || log.fromState,
          toState: EXPERIMENT_STATE_DISPLAY_NAME_OVERRIDES[log.toState] || log.toState,
        };
      }) || []
    );
  }
}
