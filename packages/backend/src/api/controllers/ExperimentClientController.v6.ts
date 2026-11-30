import {
  JsonController,
  Post,
  Body,
  UseBefore,
  Req,
  InternalServerError,
  Delete,
  Patch,
  Authorized,
  QueryParam,
} from 'routing-controllers';
import { ExperimentService } from '../services/ExperimentService';
import { ExperimentAssignmentService } from '../services/ExperimentAssignmentService';
import { ExperimentAssignmentValidatorv6 } from './validators/ExperimentAssignmentValidator';
import { FeatureFlagRequestValidator } from './validators/FeatureFlagRequestValidator';
import { ExperimentUser } from '../models/ExperimentUser';
import { ExperimentUserService } from '../services/ExperimentUserService';
import { UpdateWorkingGroupValidatorv6 } from './validators/UpdateWorkingGroupValidator';
import { IExperimentAssignment, IGroupMembership, IUserAliases, IWorkingGroup } from 'upgrade_types';
import { FeatureFlagService } from '../services/FeatureFlagService';
import { ClientLibMiddleware } from '../middlewares/ClientLibMiddleware';
import { ClientContextMiddleware } from '../middlewares/ClientContextMiddleware';
import { LogValidatorv6 } from './validators/LogValidator';
import { MetricService } from '../services/MetricService';
import { ExperimentUserAliasesValidatorv6 } from './validators/ExperimentUserAliasesValidator';
import { AppRequest } from '../../types';
import { MarkExperimentValidatorv6 } from './validators/MarkExperimentValidator.v6';
import { Log } from '../models/Log';
import { ExperimentUserValidatorv6 } from './validators/ExperimentUserValidator';
import { UserCheckMiddleware } from '../middlewares/UserCheckMiddleware';
import { RewardValidator } from './validators/RewardValidator';
import {
  IThompsonSamplingRewardResponse,
  ThompsonSamplingRewardService,
} from '../services/ThompsonSamplingRewardService';

interface IMonitoredDecisionPoint {
  id: string;
  user: ExperimentUser;
  site: string;
  target: string;
  experimentId: string;
  condition: string;
}

/**
 * @swagger
 * definitions:
 *   v6Group:
 *     type: object
 *     description: |
 *       Group membership: any group type (e.g. schoolId, classId) mapped to the list of group ids the user
 *       belongs to. Keys and ids must be non-empty strings.
 *     additionalProperties:
 *       type: array
 *       items:
 *         type: string
 *     example:
 *       schoolId: [school1]
 *       classId: [class1, class2]
 *   v6WorkingGroup:
 *     type: object
 *     description: |
 *       Working group: any group type mapped to the single group id the user is currently working in. Each key
 *       should also appear in the user's group membership. Keys and ids must be non-empty strings.
 *     additionalProperties:
 *       type: string
 *     example:
 *       schoolId: school1
 *       classId: class1
 *   v6initResponse:
 *     type: object
 *     properties:
 *       id:
 *         type: string
 *         minLength: 1
 *       group:
 *         $ref: '#/definitions/v6Group'
 *       workingGroup:
 *         $ref: '#/definitions/v6WorkingGroup'
 *     required:
 *       - id
 *   v6GroupMembershipResponse:
 *     type: object
 *     properties:
 *       id:
 *         type: string
 *       group:
 *         $ref: '#/definitions/v6Group'
 *     required:
 *       - id
 *       - group
 *   v6WorkingGroupResponse:
 *     type: object
 *     properties:
 *       id:
 *         type: string
 *       workingGroup:
 *         $ref: '#/definitions/v6WorkingGroup'
 *     required:
 *       - id
 *       - workingGroup
 *   v6LogAttributes:
 *     type: object
 *     description: Metric key mapped to its value. Values must be a number (continuous metrics) or a non-empty string (categorical metrics).
 *     additionalProperties: {}
 *     example:
 *       continuousMetricName: 100
 *       categoricalMetricName: CATEGORY
 */

/**
 * @swagger
 * tags:
 *   - name: Client Side SDK
 *     description: CRUD operations related to experiments points
 */

// Every route here returns plain data (literals, raw rows, string arrays, or objects already built in the response
// shape), so routing-controllers' class-transformer pass (instanceToPlain) would only deep-copy each response before
// JSON.stringify — CPU on every client SDK request, same JSON out. A route that ever needs class-transformer on its
// response (e.g. @Exclude/@Expose on a returned class) can opt back in with `{ transformResponse: true }`. Request
// bodies are unaffected: @Body is still transformed into its validator class and validated.
@JsonController('/v6/', { transformResponse: false })
@UseBefore(ClientLibMiddleware)
@UseBefore(UserCheckMiddleware)
@UseBefore(ClientContextMiddleware)
export class ExperimentClientController {
  constructor(
    public experimentService: ExperimentService,
    public experimentAssignmentService: ExperimentAssignmentService,
    public experimentUserService: ExperimentUserService,
    public featureFlagService: FeatureFlagService,
    public metricService: MetricService,
    public thompsonSamplingRewardService: ThompsonSamplingRewardService
  ) {}

  /**
   * @swagger
   * /v6/init:
   *    post:
   *       description: |
   *         Create or update the experiment user identified by the `User-Id` header. This is the only v6 call that
   *         works for a user that doesn't exist yet. Both body fields are optional; a field left out keeps its stored
   *         value, and the response always returns the user's current `group` and `workingGroup`. Body fields other
   *         than `group` and `workingGroup` are rejected.
   *       consumes:
   *         - application/json
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           example: user123
   *           description: The unique identifier for the user
   *         - in: body
   *           name: experimentUser
   *           required: true
   *           schema:
   *             type: object
   *             additionalProperties: false
   *             properties:
   *               group:
   *                 $ref: '#/definitions/v6Group'
   *               workingGroup:
   *                 $ref: '#/definitions/v6WorkingGroup'
   *           description: ExperimentUser
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: The user's id, group membership and working group
   *            schema:
   *              $ref: '#/definitions/v6initResponse'
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid or unexpected body field
   *          '401':
   *            description: AuthorizationRequiredError
   *          '500':
   *            description: Internal Server Error
   */
  @Post('init')
  public async init(
    @Req()
    request: AppRequest,
    @Body({ validate: { whitelist: true, forbidNonWhitelisted: true } })
    experimentUser: ExperimentUserValidatorv6
  ): Promise<Pick<ExperimentUser, 'id' | 'group' | 'workingGroup'>> {
    request.logger.info({ message: 'Starting the init call for user' });
    // getOriginalUserDoc call for alias
    const experimentUserDoc = request.userDoc;
    // if reinit call is made with any of the below fields not included in the call,
    // then we will fetch the stored values of the field and return them in the response
    // for consistent init response with 3 fields ['userId', 'group', 'workingGroup']
    const { id = request.get('User-Id'), group, workingGroup } = { ...experimentUserDoc, ...experimentUser };
    if (experimentUserDoc) {
      // append userDoc in logger
      request.logger.child({ userDoc: experimentUserDoc });
      request.logger.info({ message: 'Got the original user doc' });
    }

    const upsertResult = await this.experimentUserService.upsertOnChange(
      experimentUserDoc,
      { id, ...experimentUser },
      request.logger
    );

    if (!upsertResult) {
      request.logger.error({
        details: 'user upsert failed',
      });
      throw new InternalServerError('user init failed');
    }

    return { id, group, workingGroup };
  }

  /**
   * @swagger
   * /v6/groupmembership:
   *    patch:
   *       description: Set group membership for a user
   *       consumes:
   *         - application/json
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           example: user123
   *           description: The unique identifier for the user
   *         - in: body
   *           name: experimentUser
   *           required: true
   *           schema:
   *             type: object
   *             properties:
   *               group:
   *                 $ref: '#/definitions/v6Group'
   *           description: The user's complete group membership. It replaces the stored membership.
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: The user's id and new group membership
   *            schema:
   *              $ref: '#/definitions/v6GroupMembershipResponse'
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Patch('groupmembership')
  public async setGroupMemberShip(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    experimentUser: ExperimentUserValidatorv6
  ): Promise<IGroupMembership> {
    request.logger.info({ message: 'Starting the groupmembership call for user' });
    // getOriginalUserDoc call for alias
    const experimentUserDoc = request.userDoc;

    const updateResult = await this.experimentUserService.updateGroupMembership(
      experimentUserDoc.requestedUserId,
      experimentUser.group,
      {
        logger: request.logger,
        userDoc: experimentUserDoc,
      }
    );
    if (!updateResult) {
      request.logger.error({
        details: 'update unexpectedly returned empty object',
      });
      throw new InternalServerError('set group membership failed');
    }

    return { id: experimentUserDoc.id, group: experimentUser.group };
  }

  /**
   * @swagger
   * /v6/workinggroup:
   *    patch:
   *       description: Set working group for a user
   *       consumes:
   *         - application/json
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           example: user123
   *           description: The unique identifier for the user
   *         - in: body
   *           name: params
   *           required: true
   *           schema:
   *             type: object
   *             required:
   *               - workingGroup
   *             properties:
   *               workingGroup:
   *                 $ref: '#/definitions/v6WorkingGroup'
   *           description: The user's working group. It replaces the stored working group.
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: The user's id and new working group
   *            schema:
   *              $ref: '#/definitions/v6WorkingGroupResponse'
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Patch('workinggroup')
  public async setWorkingGroup(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    workingGroupParams: UpdateWorkingGroupValidatorv6
  ): Promise<IWorkingGroup> {
    request.logger.info({ message: 'Starting the workinggroup call for user' });
    // getOriginalUserDoc call for alias
    const experimentUserDoc = request.userDoc;

    const updateResult = await this.experimentUserService.updateWorkingGroup(
      experimentUserDoc.requestedUserId,
      workingGroupParams.workingGroup,
      {
        logger: request.logger,
        userDoc: experimentUserDoc,
      }
    );
    if (!updateResult) {
      request.logger.error({
        details: 'update unexpectedly returned empty object',
      });
      throw new InternalServerError('set working group failed');
    }

    return { id: experimentUserDoc.id, workingGroup: workingGroupParams.workingGroup };
  }

  /**
   * @swagger
   * /v6/mark:
   *    post:
   *       description: |
   *         Record that the user reached a decision point, and which condition (if any) the client applied there.
   *       consumes:
   *         - application/json
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           example: user123
   *           description: The unique identifier for the user
   *         - in: body
   *           name: experimentUser
   *           required: true
   *           schema:
   *             type: object
   *             required:
   *                - data
   *             properties:
   *               data:
   *                type: object
   *                required:
   *                  - site
   *                properties:
   *                  site:
   *                    type: string
   *                    example: SelectSection
   *                  target:
   *                    type: string
   *                    description: Omit (or send null or an empty string) for a decision point without a target.
   *                    example: partition1
   *                  assignedCondition:
   *                    type: object
   *                    description: The condition the client applied, as returned by /v6/assign.
   *                    properties:
   *                      id:
   *                        type: string
   *                      conditionCode:
   *                        type: string
   *                        example: control
   *                      experimentId:
   *                        type: string
   *                        example: exp1
   *               status:
   *                 type: string
   *                 enum: [condition applied, condition not applied, no condition assigned]
   *                 example: condition applied
   *               context:
   *                 type: string
   *                 description: The app context. Optional for compatibility with pre-6.6 clients; send it.
   *                 example: upgrade_internal
   *               uniquifier:
   *                 type: string
   *                 description: Optional. Identifies one visit to the decision point; within-subjects experiments record a repeated enrollment per uniquifier.
   *               clientError:
   *                 type: string
   *                 description: Optional. An error the client hit while applying the condition.
   *           description: Decision point to mark
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: The stored monitored decision point
   *            schema:
   *              type: object
   *              properties:
   *                id:
   *                  type: string
   *                site:
   *                  type: string
   *                target:
   *                  type: string
   *                experimentId:
   *                  type: string
   *                  description: Null when the user isn't enrolled in an experiment at this decision point.
   *                condition:
   *                  type: string
   *                  description: The marked condition code, or null.
   *                user:
   *                  type: object
   *                  description: The experiment user document the mark was recorded for.
   *              required:
   *                - id
   *                - site
   *                - target
   *                - user
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Post('mark')
  public async markExperimentPoint(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    experiment: MarkExperimentValidatorv6
  ): Promise<IMonitoredDecisionPoint> {
    request.logger.info({ message: 'Starting the markExperimentPoint call for user' });
    // getOriginalUserDoc call for alias
    const experimentUserDoc = request.userDoc;
    const { createdAt, updatedAt, versionNumber, ...rest } = await this.experimentAssignmentService.markExperimentPoint(
      experimentUserDoc,
      experiment.data.site,
      experiment.status,
      experiment.data.assignedCondition?.conditionCode ?? null,
      request.logger,
      experiment.context,
      experiment.data.assignedCondition?.experimentId ?? null,
      experiment.data.target,
      experiment.uniquifier ? experiment.uniquifier : null,
      experiment.clientError ? experiment.clientError : null
    );
    return rest;
  }

  /**
   * @swagger
   * /v6/assign:
   *    post:
   *       description: Assign a Experiment Point
   *       consumes:
   *         - application/json
   *       parameters:
   *          - in: header
   *            name: User-Id
   *            required: true
   *            type: string
   *            example: user123
   *            description: The unique identifier for the user
   *          - in: body
   *            name: user
   *            required: true
   *            schema:
   *             type: object
   *             required:
   *               - context
   *             properties:
   *               context:
   *                 type: string
   *                 example: add
   *               decisionPoint:
   *                 type: object
   *                 description: Optional. Returns only this decision point's assignment (or an empty array).
   *                 required:
   *                   - site
   *                 properties:
   *                   site:
   *                     type: string
   *                   target:
   *                     type: string
   *            description: User Document
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: |
   *              One entry per decision point with an assignment for this user in this context. The array is empty
   *              when there are none (or, with decisionPoint, when that decision point has no assignment).
   *            schema:
   *              type: array
   *              items:
   *                type: object
   *                required:
   *                  - site
   *                  - target
   *                  - assignedCondition
   *                  - experimentType
   *                properties:
   *                  site:
   *                    type: string
   *                  target:
   *                    type: string
   *                    description: Empty string for a decision point without a target.
   *                  experimentType:
   *                    type: string
   *                    enum: [Simple, Factorial]
   *                  assignedCondition:
   *                    type: array
   *                    description: The assigned condition(s); more than one for within-subjects experiments.
   *                    items:
   *                      type: object
   *                      properties:
   *                         conditionCode:
   *                          type: string
   *                         payload:
   *                          type: object
   *                          properties:
   *                            type:
   *                              type: string
   *                              enum: [string, json, csv]
   *                            value:
   *                              type: string
   *                         id:
   *                          type: string
   *                         experimentId:
   *                          type: string
   *                  assignedFactor:
   *                    type: array
   *                    description: Factorial experiments only. Factor name mapped to its assigned level and payload.
   *                    items:
   *                      type: object
   *                      additionalProperties:
   *                        type: object
   *                        properties:
   *                          level:
   *                            type: string
   *                          payload:
   *                            type: object
   *                            properties:
   *                              type:
   *                                type: string
   *                              value:
   *                                type: string
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Post('assign')
  public async getAllExperimentConditions(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    experiment: ExperimentAssignmentValidatorv6
  ): Promise<IExperimentAssignment[]> {
    request.logger.info({ message: 'Starting the getAllExperimentConditions call for user' });
    const experimentUserDoc = request.userDoc;
    const assignedData = await this.experimentAssignmentService.getAllExperimentConditions(
      experimentUserDoc,
      experiment.context,
      request.logger,
      experiment.decisionPoint
    );

    return this.experimentAssignmentService.formatAssignments(assignedData);
  }

  /**
   * @swagger
   * /v6/log:
   *    post:
   *       description: Post log data
   *       consumes:
   *         - application/json
   *       parameters:
   *          - in: header
   *            name: User-Id
   *            required: true
   *            type: string
   *            example: user123
   *            description: The unique identifier for the user
   *          - in: body
   *            name: data
   *            required: true
   *            schema:
   *             type: object
   *             required:
   *               - value
   *             properties:
   *               value:
   *                 type: array
   *                 items:
   *                   type: object
   *                   required:
   *                     - timestamp
   *                     - metrics
   *                   properties:
   *                      timestamp:
   *                        type: string
   *                      metrics:
   *                         type: object
   *                         properties:
   *                            attributes:
   *                              $ref: '#/definitions/v6LogAttributes'
   *                            groupedMetrics:
   *                              type: array
   *                              items:
   *                                  type: object
   *                                  required:
   *                                    - groupClass
   *                                    - groupKey
   *                                    - groupUniquifier
   *                                    - attributes
   *                                  properties:
   *                                      groupClass:
   *                                          type: string
   *                                          example: workspaceType
   *                                      groupKey:
   *                                          type: string
   *                                          example: workspaceName
   *                                      groupUniquifier:
   *                                           type: string
   *                                           example: workspaceUniquifier
   *                                      attributes:
   *                                        $ref: '#/definitions/v6LogAttributes'
   *            description: Metric data to log
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: The log rows created or updated by this call (a flat array, one per stored log row)
   *            schema:
   *              type: array
   *              items:
   *                type: object
   *                properties:
   *                  id:
   *                    type: string
   *                  uniquifier:
   *                    type: string
   *                  timeStamp:
   *                    type: string
   *                    format: date-time
   *                  data:
   *                    type: object
   *                    description: The logged metric values
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Post('log')
  public async log(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    logData: LogValidatorv6
  ): Promise<Omit<Log, 'createdAt' | 'updatedAt' | 'versionNumber'>[]> {
    request.logger.info({ message: 'Starting the log call for user' });
    // getOriginalUserDoc call for alias
    const experimentUserDoc = request.userDoc;
    const logs = await this.experimentAssignmentService.dataLog(experimentUserDoc, logData.value, request.logger);
    return logs.map(({ createdAt, updatedAt, versionNumber, ...rest }) => {
      return rest;
    });
  }

  /**
   * @swagger
   * /v6/featureflag:
   *    post:
   *       description: |
   *         Get feature flags that have been assigned to the user.
   *
   *         This endpoint supports three different modes of operation based on the optional parameters:
   *
   *         **Stored-user Mode** (Standard stored user lookup):
   *         - Omit both `groupsForSession` and `includeStoredUserGroups` parameters
   *         - Uses only stored user groups from the database
   *         - User must already have been initialized, will 404 if user does not exist
   *
   *         **Ephemeral Mode** (Session-only groups):
   *         - Set `includeStoredUserGroups` to `false` and provide `groupsForSession`
   *         - Uses only the groups provided in the session, ignoring any stored user groups.
   *         - Does not require the user to be initialized (it will bypass stored user lookup)
   *         - Useful when complete group information is always provided at runtime.
   *
   *         **Merged Mode** (Stored + Session groups):
   *         - Set `includeStoredUserGroups` to `true` and provide `groupsForSession`
   *         - User must already have been initialized, will 404 if user does not exist.
   *         - Session groups are merged with stored groups if they don't already exist for stored user.
   *         - Session groups are never persisted.
   *         - Useful for adding context-specific ephemeral groups to an existing user.
   *
   *       consumes:
   *         - application/json
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           example: user123
   *           description: The unique identifier for the user
   *         - in: body
   *           name: user
   *           required: true
   *           schema:
   *             type: object
   *             required:
   *               - context
   *             properties:
   *               context:
   *                 type: string
   *                 example: "test-context"
   *                 description: The context for feature flag evaluation
   *               groupsForSession:
   *                 type: object
   *                 additionalProperties:
   *                   type: array
   *                   items:
   *                     type: string
   *                 example:
   *                   schoolId: ["temporary-school-id"]
   *                 description: Optional groups to provide for the session (not persisted)
   *               includeStoredUserGroups:
   *                 type: boolean
   *                 description: Whether to include stored user groups in evaluation
   *                 example: false
   *             description: Feature flag request parameters
   *             examples:
   *               normal_mode:
   *                 summary: Normal Mode - Standard stored user lookup
   *                 description: Uses only stored user groups from the database
   *                 value:
   *                   context: "test-context"
   *               ephemeral_mode:
   *                 summary: Ephemeral Mode - Session-only groups
   *                 description: Uses only session groups, ignoring stored user groups
   *                 value:
   *                   context: "test-context"
   *                   groupsForSession:
   *                     schoolId: ["demo-school"]
   *                     classId: ["demo-class-advanced"]
   *                   includeStoredUserGroups: false
   *               merged_mode:
   *                 summary: Merged Mode - Stored + Session groups
   *                 description: Combines stored user groups (if exists) with session groups
   *                 value:
   *                   context: "test-context"
   *                   groupsForSession:
   *                     classId: ["temp-class-123", "special-session"]
   *                   includeStoredUserGroups: true
   *       produces:
   *         - application/json
   *       tags:
   *         - Client Side SDK
   *       responses:
   *          '200':
   *            description: Feature flags list
   *            schema:
   *              type: array
   *              items:
   *                type: string
   *              example: ["NEW_FEATURE", "TEST_FLAG"]
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first). Not returned in Ephemeral Mode.
   *          '500':
   *            description: Internal Server Error
   */
  @Post('featureflag')
  public async getAllFlags(
    @Req() request: AppRequest,
    @Body({ validate: true })
    featureFlagRequest: FeatureFlagRequestValidator
  ): Promise<string[]> {
    const experimentUserDoc = request.userDoc;
    return this.featureFlagService.getKeys(experimentUserDoc, featureFlagRequest.context, request.logger);
  }

  /**
   * @swagger
   * /v6/useraliases:
   *    patch:
   *       description: Set aliases for current user
   *       consumes:
   *         - application/json
   *       parameters:
   *          - in: header
   *            name: User-Id
   *            required: true
   *            type: string
   *            example: user123
   *            description: The unique identifier for the user
   *          - in: body
   *            name: user aliases
   *            required: true
   *            schema:
   *             type: object
   *             required:
   *               - aliases
   *             properties:
   *              aliases:
   *                type: array
   *                items:
   *                 type: string
   *                 example: alias123
   *            description: Set user aliases
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: Experiment User aliases added
   *            schema:
   *              type: object
   *              properties:
   *                userId:
   *                  type: string
   *                  minLength: 1
   *                aliases:
   *                  type: array
   *                  items:
   *                    type: string
   *              required:
   *               - userId
   *               - aliases
   *          '400':
   *            description: BadRequestError - missing User-Id header, or an invalid request body
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Patch('useraliases')
  public async setUserAliases(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    user: ExperimentUserAliasesValidatorv6
  ): Promise<IUserAliases> {
    const experimentUserDoc = request.userDoc;
    return this.experimentUserService.setAliasesForUser(experimentUserDoc, user.aliases, request.logger);
  }

  /**
   * @swagger
   * /v6/reward:
   *    post:
   *       description: |
   *         Send a reward signal for an adaptive (Thompson Sampling) experiment.
   *
   *         This endpoint allows sending binary reward feedback (SUCCESS or FAILURE) for adaptive experiments.
   *         The reward is used by the adaptive algorithm to update its learning model and improve future assignments.
   *
   *         **Lookup Methods:**
   *
   *         The endpoint supports two methods to identify the experiment:
   *
   *         1. **Direct Lookup** - Provide the `experimentId` directly
   *         2. **Decision Point Lookup** - Provide `context` and `decisionPoint` (site and target) to look up the experiment
   *
   *         At least one of these methods must be provided.
   *
   *         **Response mode:** By default this endpoint acknowledges receipt immediately and records the reward
   *         (config/enrollment lookup, posterior update) in the background — the response does not wait on it.
   *         A problem with the reward itself (unknown experiment, no matching enrollment, experiment no longer
   *         enrolling, etc.) is therefore not returned to the caller; it is only visible in server-side logs.
   *         Pass `awaitResult=true` to instead wait for that work and receive the real outcome, including a
   *         409 if the reward could not be recorded.
   *       consumes:
   *         - application/json
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           example: user123
   *           description: The unique identifier for the user
   *         - in: query
   *           name: awaitResult
   *           required: false
   *           schema:
   *             type: boolean
   *             default: false
   *           description: |
   *             When true, waits for the reward to be recorded and returns its real outcome (200 on success,
   *             409 if it could not be recorded) instead of an immediate receipt.
   *         - in: body
   *           name: rewardData
   *           required: true
   *           schema:
   *             type: object
   *             required:
   *               - rewardValue
   *             properties:
   *               rewardValue:
   *                 type: string
   *                 enum: [SUCCESS, FAILURE]
   *                 example: SUCCESS
   *                 description: The binary reward value indicating success or failure of the assigned condition
   *               experimentId:
   *                 type: string
   *                 example: uuid-of-adaptive-experiment
   *                 description: The ID of the adaptive experiment. Required if context and decisionPoint are not provided.
   *               context:
   *                 type: string
   *                 example: upgrade-internal
   *                 description: The context for the decision point. Required with decisionPoint if experimentId is not provided.
   *               decisionPoint:
   *                 type: object
   *                 properties:
   *                   site:
   *                     type: string
   *                     example: fakesite
   *                     description: The site of the decision point
   *                   target:
   *                     type: string
   *                     example: faketarget
   *                     description: The target of the decision point
   *                 description: The decision point information. Required with context if experimentId is not provided.
   *           description: Reward data for the adaptive experiment
   *           examples:
   *             direct_lookup:
   *               summary: Direct Lookup - Using experimentId
   *               description: Send reward using the experiment ID directly
   *               value:
   *                 rewardValue: SUCCESS
   *                 experimentId: uuid-of-adaptive-experiment
   *             decision_point_lookup:
   *               summary: Decision Point Lookup - Using context and decisionPoint
   *               description: Send reward by identifying the experiment through decision point
   *               value:
   *                 rewardValue: FAILURE
   *                 context: upgrade-internal
   *                 decisionPoint:
   *                   site: fakesite
   *                   target: faketarget
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: |
   *              With awaitResult unset/false: a receipt confirming the reward was queued (`mode: "accepted"`).
   *              This does not guarantee the reward was recorded - see "Response mode" above.
   *
   *              With awaitResult=true: confirmation that the reward was actually recorded (`mode: "processed"`).
   *            schema:
   *              type: object
   *              properties:
   *                mode:
   *                  type: string
   *                  enum: [accepted, processed]
   *                  description: accepted = queued for background processing; processed = recorded synchronously
   *                success:
   *                  type: boolean
   *                  description: Only present when mode is "processed"
   *                message:
   *                  type: string
   *                  example: Reward received and is being processed.
   *                request:
   *                  type: object
   *                  description: Echo of the original request data
   *                  properties:
   *                    rewardValue:
   *                      type: string
   *                      enum: [SUCCESS, FAILURE]
   *                    experimentId:
   *                      type: string
   *                    context:
   *                      type: string
   *                    decisionPoint:
   *                      type: object
   *                      properties:
   *                        site:
   *                          type: string
   *                        target:
   *                          type: string
   *          '400':
   *            description: BadRequestError - Invalid parameters (e.g., missing required fields, invalid rewardValue)
   *          '401':
   *            description: AuthorizationRequiredError
   *          '409':
   *            description: |
   *              Only possible with awaitResult=true. The reward could not be recorded (unknown experiment,
   *              no matching enrollment, experiment no longer enrolling, etc.).
   *          '500':
   *            description: Only possible with awaitResult=true. An unexpected error while recording the reward.
   */
  @Post('reward')
  public async sendReward(
    @Req()
    request: AppRequest,
    @Body({ validate: true })
    rewardData: RewardValidator,
    @QueryParam('awaitResult')
    awaitResult?: boolean
  ): Promise<IThompsonSamplingRewardResponse> {
    request.logger.info({ message: 'Starting the sendReward call for user' });
    return this.thompsonSamplingRewardService.acceptReward(
      request.userDoc,
      rewardData,
      request.logger,
      awaitResult ?? false
    );
  }

  /**
   * @swagger
   * /v6/clearDB:
   *    delete:
   *       description: |
   *         Admin-only demo utility, not a client SDK call. Only acts when the backend runs in DEMO mode. Removes
   *         everything except UpGrade users, metric metadata, UpGrade settings, and migrations, then recreates the
   *         global exclude segment. Like the other v6 routes, it also requires the `User-Id` header of an existing
   *         experiment user.
   *       parameters:
   *         - in: header
   *           name: User-Id
   *           required: true
   *           type: string
   *           description: The unique identifier of an existing experiment user
   *       tags:
   *         - Client Side SDK
   *       produces:
   *         - application/json
   *       responses:
   *          '200':
   *            description: |
   *              A status message: "DB truncate successful", or "DEMO mode is disabled. You cannot clear DB." when
   *              the backend is not in DEMO mode (nothing is removed).
   *            schema:
   *              type: string
   *          '400':
   *            description: BadRequestError - missing User-Id header
   *          '401':
   *            description: AuthorizationRequiredError
   *          '404':
   *            description: Experiment User not defined - no user with this User-Id exists (call /v6/init first)
   *          '500':
   *            description: Internal Server Error
   */
  @Authorized()
  @Delete('clearDB')
  public async clearDB(@Req() request: AppRequest): Promise<string> {
    return this.experimentUserService.clearDB(request.logger);
  }
}
