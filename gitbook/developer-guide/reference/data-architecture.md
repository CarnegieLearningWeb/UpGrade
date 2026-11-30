---
description: Data Tables and their description
---

# Data Architecture

<figure><img src="../../.gitbook/assets/UpGrade 5.0 ERD.png" alt=""><figcaption></figcaption></figure>

{% hint style="info" %}
This diagram dates from UpGrade 5.0 and does not show tables added in 6.x. In particular, native Thompson Sampling experiments use three tables not pictured here:

* `thompson_sampling_experiment_config`: one row per Thompson Sampling experiment, holding its algorithm parameters (warmup threshold, batch size, minimum draw difference, scaling factor).
* `condition_posterior_state`: one row per condition of that experiment, holding its prior, its success/failure counts, and any rewards still pending in an unflushed batch.
* `thompson_sampling_reward`: one row per reward received, kept as an audit trail.

The migrations in `packages/backend/src/database/migrations` are the authoritative schema.
{% endhint %}
