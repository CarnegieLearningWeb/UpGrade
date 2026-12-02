# Backend Package

## Stack

Express + `routing-controllers` + `TypeDI` — **NOT NestJS**. Despite `@nestjs/common` appearing in some imports, there are no NestJS modules and no NestJS DI bootstrap. The app initializes via `microframework` loaders (`winstonLoader` → `iocLoader` → `typeormLoader` → `expressLoader` → `swaggerLoader`).

## Commands (NPS — use `npm start`, not `npm run`)

```bash
npm start serve                   # dev server with nodemon (watch mode)
npm start serve.inspector         # dev server + Node inspector (debug)
npm start build                   # compile TypeScript to dist/
npm start test.unit.run           # unit tests
npm start test.integration.run    # integration tests
npm start test.coverage           # full test suite with coverage
npm start db.seed                 # seed database
npm start db.drop                 # drop database

# Migrations (these use npm run, not npm start)
npm run migration:generate --name=MigrationName   # script reads $npm_config_name
npm run migration:run
npm run migration:revert
```

## Architecture Layers

Data flows strictly in one direction:

```
models/ → repositories/ → services/ → controllers/
```

- **models/** — TypeORM `@Entity()` classes. No business logic here.
- **repositories/** — Own ALL query-building. Use `createQueryBuilder` here. Services never build queries directly.
- **services/** — Business logic. Decorated with `@Service()` from `typedi`.
- **controllers/** — HTTP layer. Use `@JsonController()` from `routing-controllers`. Always add `@Authorized()` unless the route is intentionally public.
- **DTO/** — Request validation classes using `class-validator` decorators.

## Dependency Injection

The DI decorators are **local copies** in `src/typeorm-typedi-extensions/` — do NOT import from `typeorm` or `@nestjs/*`:

```ts
// Correct
import { InjectRepository } from '../typeorm-typedi-extensions/decorators/InjectRepository';
import { InjectDataSource } from '../typeorm-typedi-extensions/decorators/InjectDataSource';
```

Services are injected via `@Inject()` from `typedi`.

## Database Migrations

Any change to an `@Entity` model **requires a new TypeORM migration**. Never set `TYPEORM_SYNCHRONIZE=true` in production.

```bash
npm run migration:generate --name=DescriptiveMigrationName
npm run migration:run
```

## Auth

- Google OAuth token validation via `authorizationChecker` in `src/auth/`
- `@Authorized()` decorator (from routing-controllers) enforces auth on controllers
- `@CurrentUser()` injects the authenticated `User` object into handler params

## Deletion Policy

`DeletionPolicyService` is the one role/state/usage policy for the user-facing deletion APIs (`DELETE /experiments/:id`, `/flags/:id`, `/segments/:segmentId` and the three `POST /…/batch-delete` routes). Deletable experiment states (`DELETABLE_EXPERIMENT_STATES`) live in `upgrade_types` so the frontend checks the same list.

- The role is checked per request (`assertRoleCanDelete` → `PermissionService.assertPermitted(user, resource, 'delete')` → 403) before any target is locked. Role permissions for every resource and action live in the shared `ROLE_PERMISSIONS` table in `upgrade_types`, which the frontend also uses; enforce other actions through `PermissionService` rather than per-action role lists. State and usage rules stay per action (as `DeletionPolicyService` does for deletion).
- State and usage are checked by `getRefusalReason()` on fields read by `DeletionRepository.findForDeletion()` under the target's `pessimistic_write` lock, in the deletion transaction, never from an earlier unlocked read. Segment usage (`isSegmentInUse`) is evaluated for that one segment and mirrors the Used status from `SegmentService.getSegmentStatus()`.
- Single routes pass `singleDeletionTransaction()` to the entity service and return 409 (`SERVER_ERROR.DELETION_NOT_ALLOWED`) on refusal. Batch items are reported `refused` with a policy `DeletionReasonCode`, and the batch continues.
- Internal deletions (create rollback, private-list removal via `deleteList`) call the entity services without the policy executor, deliberately.

## Environment

Copy `.env.example` to `.env` for local dev. Never commit `.env` files. Key sections: `app`, `db`, `google`, `swagger`, `aws`. See `src/env.ts` for the full typed schema.

## Swagger

Available at `/swagger` when `SWAGGER_ENABLED=true`. Auto-generated from JSDoc `@swagger` annotations in controllers.

## Test Coverage Target

~49% current, 80% goal. Tests live in `test/` (not alongside source files).

## Preview Users

Preview users (`PreviewUserService`, `previewUser` branches in `ExperimentAssignmentService`, `getValidExperimentsWithPreview`) are a feature that is unused but not removed, with no plans to revive it in current state, but also no plans to get rid of it. Ignore them when reasoning about or testing assignment behavior: don't design around them, don't count preview-only divergences (e.g. `/assign` reading `getValidExperimentsWithPreview` while `/mark` reads `getCachedValidExperiments`) as bugs, and don't add preview-user test coverage. The exception would be if it's clear that this dormant code would get in the way and potentially cause bugs, then bring it up.

## Precomputed Segment Lists (Feature Flags)

Segment inclusion/exclusion for **feature flags** is precomputed and stored flat in the `feature_flag_precomputed_segment` table rather than resolved on-the-fly at assignment time.

### How it works

- **`FeatureFlagPrecomputedSegment` entity** (`src/api/models/FeatureFlagPrecomputedSegment.ts`) — one row per feature flag, columns: `featureFlagId` (PK), `inclusionIds: text[]`, `exclusionIds: text[]`. FK to `feature_flag` with `onDelete: CASCADE`.
- **`FeatureFlagPrecomputedSegmentService`** (`src/api/services/FeatureFlagPrecomputedSegmentService.ts`) — owns all computation and cache logic:
  - `recomputeForFlag(flagId)` — flattens all enabled inclusion/exclusion segments (recursive sub-segments) into flat ID arrays and upserts the row. Imports and batch segment deletion await this method directly.
  - `scheduleRecomputeForFlags(flagIds[])` — fire-and-forget recompute for a known set of flags (swallows/logs errors). The flag-side counterpart to `scheduleRecomputeForSegment`.
  - `scheduleRecomputeForSegment(segmentId)` — fire-and-forget; finds all flags referencing a segment (and its parents) and recomputes each.
  - `withRecompute(logger, resolveAffectedFlagIds, work)` — **the wrapper for background recomputation on write paths.** Resolves affected flag IDs *before* `work`, runs `work` (which must own/commit its own transaction), then fires a fire-and-forget recompute *after* commit. Keeps mutation + recompute in one call so a refactor can't drop the recompute. `work` is never blocked on the recompute.
  - `getAffectedFlagIds(segmentId)` — public helper that returns flag IDs affected by a given segment (used as the `resolveAffectedFlagIds` for segment deletes).
  - `getPrecomputedSets(flagIds[])` — cache-wrapped batch fetch, returns a `Map<flagId, FeatureFlagPrecomputedSegment>`.
  - `backfillMissingFlags(logger)` — called at startup; computes rows only for flags that have none yet (no-op once all flags are populated).
  - `recomputeAllFlags(logger)` — full refresh of every flag; not called automatically, available for manual recovery.
- **Assignment read path** — `FeatureFlagService.featureFlagLevelInclusionExclusion()` calls `getPrecomputedSets()` and does in-memory `Set.has()` checks. No recursive segment queries at assignment time.
- **Cache** — keyed by `CACHE_PREFIX.PRECOMPUTED_SEGMENT_KEY_PREFIX + flagId`. Invalidated by `recomputeForFlag`.

### What triggers a recompute

| Event | Trigger |
|---|---|
| Segment list added to a flag | `FeatureFlagService.addList` → `withRecompute` |
| Segment list removed from a flag | `FeatureFlagService.deleteList` → delegates to `SegmentService.deleteSegment` (which owns the recompute) |
| Segment list members updated on a flag | `FeatureFlagService.updateList` → `withRecompute` |
| Flag context changed (deletes all its lists) | `FeatureFlagService.updateFeatureFlagInDB` → `withRecompute` (recomputes to empty; the segment delete does **not** cascade to the precomputed row) |
| Private list added to a shared segment | `SegmentService.addList` → `scheduleRecomputeForSegment` |
| Private list removed from a shared segment | `SegmentService.deleteList` → `scheduleRecomputeForSegment` |
| Segment members/structure updated | `SegmentService.addSegmentDataWithPipeline` → `scheduleRecomputeForSegment` |
| Segment deleted entirely | `SegmentService.deleteSegment` → the single and batch deletion routes collect affected flag IDs after the target lock and **before** deletion, then await recomputation **after** commit; internal callers (`deleteList`) use `withRecompute` |
| Server startup | `app.ts` → `backfillMissingFlags` — backfills any flag with no row |

Ordinary write paths use **fire-and-forget** recomputation. The `import*` paths await `recomputeForFlag` so "import complete" means the rows are ready. Segment deletion through the single and batch routes also awaits post-commit recomputation for both flags and experiments (a batch finishes it before processing the next segment). `SegmentService.deleteSegment` selects this awaited branch when supplied with a deletion transaction executor; internal callers retain background recomputation.

### Key invariant

The `feature_flag_precomputed_segment` row must always be recomputed **after** the structural change commits, so the flat arrays reflect the new state. For deletions specifically, affected flag IDs must be collected **before** the delete because the join table records are gone afterward. `withRecompute` enforces this ordering for background recomputation. The batch branch collects owners inside the supplied transaction, after the target lock is held, and waits for all post-commit updates to settle before propagating any failure.

## Precomputed Segment Lists (Experiments)

Experiments use the **same mechanism** as feature flags, stored in the `experiment_precomputed_segment` table (`experimentId` PK + `inclusionIds`/`exclusionIds` text arrays, FK to `experiment` `ON DELETE CASCADE`). This replaced the old on-the-fly recursive `resolveSegment()` resolution at assignment time.

### Shared engine

The domain-agnostic logic lives in **`PrecomputedSegmentServiceBase`** (`src/api/services/PrecomputedSegmentServiceBase.ts`), which both `FeatureFlagPrecomputedSegmentService` and **`ExperimentPrecomputedSegmentService`** extend. The base owns `recomputeOwner`, `scheduleRecomputeForSegment`, `scheduleRecomputeForOwners`, `withRecompute`, `getPrecomputedSets`, `backfillMissingOwners`, `recomputeAllOwners`, and the affected-owner ancestor walk. Subclasses supply the seams: which join repositories, the precomputed repository, the cache prefix, and (crucially) how to fetch an owner's segment IDs. Pure helpers (`flattenSegmentMembers`, `precomputedGroupKey`, `PRECOMPUTED_GROUP_DELIMITER`) live in `src/api/services/precomputedSegmentHelpers.ts` and are shared by both write paths and both read paths.

`ExperimentPrecomputedSegmentService` exposes domain-named wrappers: `recomputeForExperiment`, `scheduleRecomputeForExperiments`, `getAffectedExperimentIds`, `backfillMissingExperiments`, `recomputeAllExperiments`, `seedEmptyRowForExperiment`, plus the inherited `scheduleRecomputeForSegment` / `withRecompute` / `getPrecomputedSets`.

### Key difference from feature flags

Experiment join tables (`ExperimentSegmentInclusion` / `ExperimentSegmentExclusion`) have **no `enabled` column** — every row is active. So `getListsForOwner` on the experiment subclass does **not** apply the `enabled: true` filter the flag subclass uses, and there is **no** experiment analog of `updateListStatus` (the flag enabled-toggle trigger).

### Assignment read path

`ExperimentAssignmentService.experimentLevelExclusionInclusion(...)` (and its multi-user sibling) call `getPrecomputedSets(experimentIds)` and build the `{ users, groups }`-shaped `includeData`/`excludeData` for the current user via `buildExperimentIncludeExcludeData` (individuals matched bare against `experimentUser.id`, groups matched via `precomputedGroupKey`). That data is fed into the **unchanged** `inclusionExclusionLogic`, so the include/exclude semantics (and the `reason`/`matchedGroup` exclusion details) are identical to before — only the data source changed. A read failure, or any experiment missing a precomputed row, falls back to on-the-fly recursive `resolveSegment` resolution (`fetchExperimentPrecomputedWithFallback`), mirroring the flag read path.

### What triggers a recompute

| Event | Trigger |
|---|---|
| Segment list added to an experiment | `ExperimentService.addList` → `withRecompute` (self-owned-transaction branch only) |
| Segment list members updated | `ExperimentService.updateList` → `withRecompute` (passes `skipScheduleRecompute=true` to the segment upsert) |
| Segment list removed | `ExperimentService.deleteList` → delegates to `SegmentService.deleteSegment` (which owns the recompute) |
| Experiment created | `ExperimentService.create` → `await recomputeForExperiment` after lists attach (only when it owns the commit; recompute yields empty arrays for list-less experiments, so no separate empty-seed) |
| Experiment lists imported | `ExperimentService.importExperimentLists` → `await recomputeForExperiment` after the import transaction commits |
| Experiment context changed (deletes all its lists) | `ExperimentService.updateExperimentInDB` → `scheduleRecomputeForExperiments` after commit (recomputes to empty; `deleteAllListsFromExperiment` deletes the private segments directly, so the precomputed row would otherwise keep stale IDs) |
| Shared segment members/structure changed | `SegmentService.addList` / `deleteList` / `addSegmentDataWithPipeline` → `scheduleRecomputeForSegment` for **both** the flag and experiment services |
| Segment deleted entirely | `SegmentService.deleteSegment` → collects affected experiment IDs **before** deletion and recomputes **after** commit; the single and batch deletion routes collect owners after the target lock and await recomputation, while internal callers schedule background work |
| Server startup | `app.ts` → `backfillExperimentPrecomputedSegments` (guarded by `.catch` — a missing table never crashes startup) |

Same invariant as feature flags: recompute **after** the change commits; for deletes, collect affected experiment IDs **before**. Write-path recomputes are fire-and-forget except the `create` / import paths and segment deletion through the single and batch deletion routes, which await recomputation. A batch finishes each segment's post-commit updates before deleting the next segment.

### INCLUDE_ALL semantics (resolved)

`INCLUDE_ALL` is **not** an explicit inclusion, so **include lists are ignored entirely** for an `INCLUDE_ALL` flag or experiment — neither individual nor group inclusion is consulted. The only way a user is removed from an `INCLUDE_ALL` entity is via **exclusion**: the user is excluded if they are individually on the exclude list, or if any of their groups is on the exclude list. In particular, an individually "included" user whose group is on the exclude list is still **excluded** — individual inclusion never overrides a group exclusion here. (`EXCLUDE_ALL` is unchanged: individual inclusion is explicit and bypasses group checks.)

This is enforced consistently across all read paths:
- `ExperimentAssignmentService.inclusionExclusionLogic` — the `INCLUDE_ALL` branch checks individual exclusion, then group exclusion, then includes; it never reads either inclusion list. Shared by both experiment read paths and the flag on-the-fly fallback.
- `FeatureFlagService.featureFlagLevelInclusionExclusion` — the precomputed read path returns `!inGroupExclusion` for `INCLUDE_ALL` and only consults inclusion in the `EXCLUDE_ALL` branch.

The precomputed rows still store the full inclusion arrays regardless of `filterMode` (the read paths simply ignore them for `INCLUDE_ALL`), so no `filterMode`-change recompute is required for correctness. Trimming the unread inclusion members from `INCLUDE_ALL` rows remains an available storage/cache optimization (the deferred Phase 0.5 in `.claude/plans/precomputed-segments-experiments.md`), not a correctness concern.

## Feature Flag Exposure Counts

The feature flags list shows each flag's unique-user exposure count. It used to be a correlated `COUNT(*)` over `feature_flag_exposure` per flag on every `/flags/paginated` call, which grew with the table (30s+ in prod). It is now a maintained counter in **`feature_flag_exposure_count`** (`FeatureFlagExposureCount` entity: `featureFlagId` PK + `count`, FK to `feature_flag` `ON DELETE CASCADE`), backfilled by migration `1794418860625-featureFlagExposureCount`.

- **Write path** — `FeatureFlagExposureRepository.recordExposureIfNotExists()` runs one raw-SQL statement: insert the (flag, user) exposures `ON CONFLICT DO NOTHING RETURNING "featureFlagId"`, then upsert-increment the counter by the number actually inserted per flag (rows ordered by `featureFlagId` so concurrent statements lock counter rows in the same order). Only first-time exposures come back from `RETURNING`, so each user is counted once per flag even under concurrent requests.
- **Read path** — `FeatureFlagService.findPaginated()` calls `getExposureCountsByFlagIds()` (a PK lookup for the page's flags) and fills `exposureCount`, defaulting to `0` for flags with no counter row. `FeatureFlag.exposureCount` is a plain, non-column property.
- **Why a separate table, not a column on `feature_flag`** — increments must not bump the flag's `updatedAt`/`versionNumber` (the list shows and sorts by Updated At), leak into flag-edit audit diffs or design exports, or contend with admin edits for the flag's row lock.

**Key invariant:** every insert into `feature_flag_exposure` must go through `recordExposureIfNotExists()` (or otherwise increment the counter in the same statement/transaction). An insert path that skips it leaves the counter permanently low, since that exposure will never be "new" again. Exposure rows are only ever deleted by the flag-delete cascade, which removes the counter row too.

**Re-sync** — if the counter ever drifts (e.g. exposures inserted by old app instances still serving traffic while this migration was deployed), recompute it from the exposure table. It overwrites with the statement's snapshot, so an increment committed while it runs can be lost — run it off-peak:

```sql
INSERT INTO "feature_flag_exposure_count" ("featureFlagId", "count")
SELECT "featureFlagId", COUNT(*)::int FROM "feature_flag_exposure" GROUP BY "featureFlagId"
ON CONFLICT ("featureFlagId") DO UPDATE SET "count" = EXCLUDED."count";
```
