---
description: Adaptive condition assignment using Thompson Sampling
---

# Thompson Sampling (Configurable)

### Summary

Thompson Sampling is an "adaptive" experiment type where the condition distribution will update depending on user feedback. "Winning" conditions that accumulate substantively more successes (and fewer failures) than other conditions will see their distribution % go up, and "losing" conditions will trend downward, with the idea that a clear winner will eventually trend toward 100%.

To use it, choose **Thompson Sampling** as the **Assignment Algorithm** when creating the experiment. The **Thompson Sampling (Configurable) Policy Parameters** section then appears in the form.

{% hint style="warning" %}
Restrictions:

* Thompson Sampling can't be used with the **Within-Subjects** unit of assignment. Selecting Within-Subjects disables the Thompson Sampling option and switches an already-selected Thompson Sampling algorithm back to Random.
* An existing experiment can't be switched to or from Thompson Sampling by editing it. Create a new experiment instead.
* Thompson Sampling experiments are not included in `/batch-assign` responses.
{% endhint %}

### Parameters

There are 4 editable parameters when creating a Thompson Sampling experiment, plus a prior for each condition:<br>

<figure><img src="../.gitbook/assets/ts_params.png" alt="Thompson Sampling policy parameters in the experiment form"><figcaption></figcaption></figure>

{% hint style="info" %}
FYI: These 4 parameters CAN be changed while the experiment is running or paused. They become read-only once the experiment is completed or archived. Priors are different: see [Priors](#priors) below.
{% endhint %}

`scalingFactor` — "Scaling factor (α)": number (default: 1, min: 0.01, max: 1,000,000, at most 2 decimal places)\
\
Rewards are multiplied by this factor before being incorporated into the model. Each condition's posterior is `Beta(priorSuccess + α × successes, priorFailure + α × failures)`.\
\
The scaling factor applies to reward counts only, never to the priors. A value below 1 makes each reward count for less, so the model moves more slowly and explores for longer; a value above 1 makes each reward count for more, so the model commits to a winner sooner. The default of 1 is standard Thompson Sampling.\
\
Reward counts are stored unscaled and the factor is applied when sampling, so changing it on a running experiment re-weights every reward already received, not just future ones.

`warmupThreshold` — "Warmup Threshold": integer (default: 0, min: 0, max: 1,000,000)\
\
A "burn-in" period. While the total number of rewards received is at or below this threshold, conditions are assigned uniformly at random rather than by sampling, so every arm gathers evidence on equal footing. Once the threshold is passed, assignment switches to Thompson Sampling.\
\
A value of 0 disables warmup entirely.\
\
Note that this counts **rewards received, not users assigned** — the posteriors only move when rewards arrive, so reward volume is the meaningful measure of how much evidence has actually accumulated. Rewards still sitting in an unflushed batch count toward the threshold, and the count is not affected by the scaling factor.

`minimumDrawDifference` — "Minimum Draw Difference": float (default: 0.0, min: 0.0, max: 1.0)\
\
Controls when the system considers one condition to be meaningfully better than another based on their posterior reward distributions.\
\
On each assignment, one value is drawn from every condition's Beta distribution and the highest draw wins. If the gap between the **top two** draws is smaller than this value, the result is treated as too close to call and a condition is picked uniformly at random instead.\
\
A value of 0.0 disables the check, so the highest draw always wins. Larger values widen the margin a condition must win by, which sprinkles in more equal-weighted random draws whenever conditions are producing similar results.\
\
The theory is that because of variance in small sample sizes, Thompson Sampling results could prematurely crown a winner without a fair fight; when given enough input it should correct eventually, but studies may not have the luxury of a huge pool of participants. This gives a losing condition some extra chances to gather data, with a coin-toss here and there instead of a 1% chance.

`batchSize` — "Batch Size": integer (default: 1, min: 1, max: 1,000,000)\
\
How many rewards to collect before updating the model.\
\
For example, a batch size of 1 will result in the model being updated after every reward is collected. A batch size of 100 will wait until 100 rewards have been collected before adjusting the weights, and then again after another 100, and so on...\
\
The count is experiment-wide, not per condition: 60 rewards on one condition and 40 on another will close a batch of 100 together, and every condition's buffered rewards are folded in at that point.\
\
Ideally for Thompson Sampling, data should be updated after every piece of feedback comes in. However, batching could be valuable for performance if there is a lot of traffic, for instance.<br>

#### Priors

<figure><img src="../.gitbook/assets/conditions-priors.png" alt="Per-condition prior successes and failures"><figcaption></figcaption></figure>

Each condition carries a Beta prior, expressed as a prior success count and a prior failure count: integers with a minimum of 1, defaulting to 1 and 1.\
\
These seed the distribution before any real feedback arrives. Larger priors make the model slower to move away from its starting assumption, while the default of 1 and 1 is an even, uninformative starting point.\
\
For Thompson Sampling experiments, the **Conditions** table shows **Prior Successes** and **Prior Failures** columns in place of the **Weight (%)** column, since adaptive experiments do not have static weights. Edit the priors with the pencil icon in that table. Like the rest of the Conditions table, priors can only be edited while the experiment is Inactive; they are locked once it is running or paused.

<br>

#### Reward Feedback

<figure><img src="../.gitbook/assets/reward-feedback.png" alt="Reward feedback, posteriors and estimated weights"><figcaption></figcaption></figure>

Rewards are binary — either `SUCCESS` or `FAILURE` — and are reported to the `/v6/reward` endpoint. Each reward is attributed to the condition the user was actually assigned, and updates that condition's success or failure count, which in turn shifts its posterior distribution for subsequent assignments.

The **Data** tab of a Thompson Sampling experiment includes a **Reward Feedback** card. Its summary rows are:

* **Scaling factor (α)**: the current scaling factor (always shown).
* **Algorithm in Effect**: "Random Assignment (_received_/_threshold_)" during warmup, then "Thompson Sampling". Hidden when the warmup threshold is 0.
* **Total unique rewards received**: rewards received across all conditions, including any still waiting in an unapplied batch.
* **Pending rewards**: rewards collected toward the current batch. Shown only when the batch size is greater than 1.

Its table has one row per condition, with these columns:

* **Received**: unique rewards received for the condition, including pending ones.
* **Successes** and **Failures**, each split into **Count**, **Prior** and **Posterior**. When α is not 1, Count also shows the scaled count in parentheses (`Count × α`), and Posterior is `Prior + Count × α`.
* **Est. Weight**: the estimated % of Thompson Sampling draws this condition would win based on its current posterior (10,000 simulated draws).

{% hint style="info" %}
Counts and posteriors only include rewards from batches that have been applied. With a batch size greater than 1, a condition's **Received** value can therefore be higher than its success and failure counts combined.
{% endhint %}

#### Posterior Distribution Replay

Below the Reward Feedback card, the **Posterior Distribution Replay** card replays every reward in the order it arrived to show how each condition's posterior changed. Step through rewards one at a time, or drag the slider. Each curve shows a condition's posterior distribution after that reward: the mean of each curve can be interpreted as an estimate of the future success rate for that condition, and taller, narrower curves represent more confidence in that estimate. With batching, each step shows whether the reward was buffered or completed a batch.
