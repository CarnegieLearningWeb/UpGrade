---
description: Data Tables and their description
---

# Data Architecture

<figure><img src="../../.gitbook/assets/upgrade-6.8-erd.png" alt="UpGrade 6.8 entity relationship diagram"><figcaption><p>UpGrade 6.8 data model, generated from the backend's TypeORM entities</p></figcaption></figure>

The diagram shows every table the 6.8 backend uses, grouped by area:

* **Experiment design**: experiments and their conditions, payloads, decision points, factors and levels, metric queries, and scheduling and state history.
* **Thompson Sampling**: the configuration, per-condition posterior state and reward log for adaptive experiments.
* **Users, enrollment and exclusion**: experiment users and their aliases, enrollments, exclusions, marked decision points and preview users.
* **Segments and lists**: segments and the include and exclude lists that link segments to experiments and feature flags.
* **Feature flags**: feature flags and their exposures.
* **Metrics and logs**: metric definitions and the logged metric values.
* **Admin**: UpGrade admin users, settings and the experiment audit log.

Arrows point from a foreign key column to the table it references. A dashed arrow is a self-reference: `experiment_user.originalUserId` links an alias to its original user. To keep the diagram readable, the `createdAt`, `updatedAt` and `versionNumber` columns that every table except the join tables carries are not shown. A `?` after a type means the column is nullable.

{% hint style="info" %}
The migrations in `packages/backend/src/database/migrations` are the authoritative schema. A database built from them also contains three legacy tables that no current code uses, and which the diagram leaves out: `explicit_group_exclusion`, `explicit_individual_exclusion` and `flag_variation`.
{% endhint %}
