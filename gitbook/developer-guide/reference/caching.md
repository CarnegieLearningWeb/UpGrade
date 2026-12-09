# Caching

We have a few caching options that can improve performance by saving redundant high-frequency, infrequently updated responses in-memory for a set amount of time. While this is likely a low-risk setting to enable, you'll want to be sure of what it's doing under the hood and how to debug it before turning it on.

```
CACHING_ENABLED: boolean (false by default)
CACHING_TTL: number (default TTL in seconds; 900, i.e. 15 minutes, when unset)
CACHING_MAX_KEYS: number (max number of cached keys stored in-memory; 500 when unset, which is plenty, leave as-is until you know why you might need it :) )

# Optional per-category TTL overrides (seconds). Each falls back to CACHING_TTL when unset.
CACHING_TTL_EXPERIMENTS: number
CACHING_TTL_FEATURE_FLAGS: number
CACHING_TTL_SEGMENTS: number
CACHING_TTL_SETTINGS: number

CACHING_REFRESH_THRESHOLD: number (seconds; 0 by default, which disables background refresh)
```

\
What this can do is boost client calls such as `/v6/assign`, `/v6/mark`, `/v6/featureflag` and `/v6/reward` by stashing the high-frequency db query responses that are going to be the same for many/all users, such as valid experiments/flags running at that context, participant lists (segments) associated with those experiments/flags, project settings, and Thompson Sampling experiment configs. Those things get pulled over and over, and don't change often, so we can cache them without much worry about stale experiment assignment states.

Each cached item belongs to one of four categories (buckets), and each bucket can have its own TTL:

| Bucket         | Cache key prefixes                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------- |
| `experiments`  | `validExperiments-`, `experimentPrecomputedSegments-`, `thompsonSamplingConfig-`                    |
| `featureFlags` | `featureFlags-`, `featureFlagPrecomputedSegments-`                                                  |
| `segments`     | `segments-`, `globalExcludeSegment-`                                                                |
| `settings`     | `setting-`                                                                                          |

When `CACHING_REFRESH_THRESHOLD` is set, an entry that keeps getting read is refreshed from the database in the background once it is that many seconds old, and the cached value is served in the meantime. That interval, not the TTL, then bounds staleness; the TTL only decides how long an entry survives once traffic to it stops. A bucket whose TTL is at or below the threshold gets no background refresh.

{% hint style="info" %}
This is naive in-memory caching per running instance using [cache-manager](https://www.npmjs.com/package/cache-manager), i.e. not distributed like a redis type of thing if you've got a cluster of them running. Instances keep their own cached responses, and invalidation is local too, so it's not sophisticated but it doesn't need to be, it takes some heat away from the db without complicating the infrastructure or risking much stale data.
{% endhint %}

### Debugging

\
There's a debugging endpoint, `GET /api/experiments/cache` (requires admin authorization), that you can use to peek at what an instance's cache looks like. Again, this only describes the one instance that answered, so you'll only see whatever your load-balancer is pointing you to; `instanceId` tells you which one.

By default it returns counts only, because cached payloads can be large. Query parameters:

| Parameter               | Effect                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `keys=true`             | Include the key names (and each key's remaining TTL).                                                 |
| `data=true`             | Include the key names and their cached values.                                                        |
| `prefix=<PREFIX_NAME>`  | Restrict keys/data to one prefix, by enum name (e.g. `EXPERIMENT_KEY_PREFIX`). Counts stay store-wide. |

An illustrative response with caching enabled and no overrides:

```json
{
  "instanceId": "…",
  "reportedAt": "2026-11-30T12:00:00.000Z",
  "config": {
    "enabled": true,
    "available": true,
    "maxKeys": 500,
    "refreshThresholdSeconds": 0,
    "refreshJitterFraction": 0.25,
    "bucketsWithoutRefresh": [],
    "ttlSeconds": { "default": 900, "experiments": 900, "featureFlags": 900, "segments": 900, "settings": 900 }
  },
  "totalKeysInCache": 2,
  "capacityUsedPercent": 0,
  "summary": {
    "EXPERIMENT_KEY_PREFIX": { "prefix": "validExperiments-", "bucket": "experiments", "ttlSeconds": 900, "count": 1 },
    "SEGMENT_KEY_PREFIX": { "prefix": "segments-", "bucket": "segments", "ttlSeconds": 900, "count": 0 },
    "GLOBAL_EXCLUDE_SEGMENT_KEY_PREFIX": { "prefix": "globalExcludeSegment-", "bucket": "segments", "ttlSeconds": 900, "count": 0 },
    "FEATURE_FLAG_KEY_PREFIX": { "prefix": "featureFlags-", "bucket": "featureFlags", "ttlSeconds": 900, "count": 0 },
    "FEATURE_FLAG_PRECOMPUTED_SEGMENT_KEY_PREFIX": { "prefix": "featureFlagPrecomputedSegments-", "bucket": "featureFlags", "ttlSeconds": 900, "count": 0 },
    "EXPERIMENT_PRECOMPUTED_SEGMENT_KEY_PREFIX": { "prefix": "experimentPrecomputedSegments-", "bucket": "experiments", "ttlSeconds": 900, "count": 0 },
    "SETTING_KEY_PREFIX": { "prefix": "setting-", "bucket": "settings", "ttlSeconds": 900, "count": 1 },
    "THOMPSON_SAMPLING_CONFIG_KEY_PREFIX": { "prefix": "thompsonSamplingConfig-", "bucket": "experiments", "ttlSeconds": 900, "count": 0 }
  }
}
```

With `keys=true`, each summary entry also gets a `keys` array of `{ "key": "...", "expiresInSeconds": 873 }` objects (plus `data` when `data=true`).

\
\
See [CacheService.ts](https://github.com/CarnegieLearningWeb/UpGrade/blob/dev/packages/backend/src/api/services/CacheService.ts) if you want to poke around in the code and see how it works.
