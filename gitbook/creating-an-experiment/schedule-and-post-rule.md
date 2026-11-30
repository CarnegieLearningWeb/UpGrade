# Experiment States and Pause Behavior

An experiment can be in one of five states: Inactive, Running, Paused, Completed, and Archived.&#x20;

### Inactive

An experiment is Inactive when parameters are still being configured and/or when the experimenter has not yet elected to transition it to Running.&#x20;

Required parameters are:

* At least one Decision Point
* At least one Condition
* Condition weights that total 100%

When all required parameters of an experiment have been set, the Start button will be available. If a required parameter is deleted, the Start button will revert to grey. Click **Start** and confirm to start the experiment.&#x20;

Include lists are not required to start, but with no include list (and **Include All** turned off), no participants will be enrolled. See [Inclusion and Exclusion](inclusion-and-exclusion.md).&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/Screenshot 2026-01-26 at 3.51.47 PM.png" alt=""><figcaption></figcaption></figure></div>

### Running

After clicking Start, the experiment is Running. When running, it is collecting enrollment data from participants such as number of enrollments, as well as metrics data, if metrics have been defined in the experiment. All new eligible participants will be enrolled in the experiment. Decision points and conditions cannot be edited while the experiment is running.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (46).png" alt=""><figcaption></figcaption></figure></div>

While running, an experiment can be paused (**Pause**) or stopped (**Stop**).

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (48).png" alt=""><figcaption></figcaption></figure></div>

### Paused

A Paused experiment is temporarily stopped. New eligible participants will not be enrolled, but the experiment is still collecting data on existing enrollments. When selecting Pause, you choose the **Pause Behavior**: how the experiment should behave in terms of condition assignment while in the Paused state.&#x20;

* **Keep Conditions**: Existing participants will receive the same condition they were initially assigned. If a participant was assigned Condition A when the experiment was running, they will continue to receive Condition A while the experiment is paused.
* **No Condition**: Existing participants will receive no condition assignment — in other words, their experience will revert to the default experience while the experiment is paused.&#x20;
* **Assign**: Existing participants will be assigned a specific condition while the experiment is paused. A use case for this may be if one condition is demonstrating a particularly compelling outcome, so the experimenter wants existing enrolled participants to be assigned the "winning" experience during the paused state.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (50).png" alt=""><figcaption></figcaption></figure></div>

While paused, the pause behavior can be updated with the **Change** link next to it on the experiment details page.

Conditions can't be edited while the experiment is paused. Decision points can: new decision points can be added, and edited or deleted until the experiment is resumed. Decision points that were active while the experiment was running stay locked.

While paused, the experiment can either be resumed (**Resume**) to the running state or stopped (**Stop**). Resuming the experiment reverts condition assignments back to how they were originally defined in the experiment.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (51).png" alt=""><figcaption></figcaption></figure></div>

### Completed

Clicking **Stop** (and typing `stop` to confirm) moves the experiment to the Completed state, which is terminal: a completed experiment can't be restarted. The experiment is now read-only, although data and design can be exported, or the experiment can be duplicated (which sets the duplicate to Inactive). While Completed, there are no new enrollments, no participant receives a condition from the experiment, and there is no equivalent of the pause behavior.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (52).png" alt=""><figcaption></figcaption></figure></div>

### Archived

You can only Archive an experiment after it has been Completed. The Archive option is in the 3 dot menu in the top right of the experiment. Archiving the experiment hides the experiment from the main UpGrade UI, and it can only be viewed by filtering on Archived status in the search bar. The data and design are visible for Archived experiments, and they can both be exported. Like Completed experiments, Archived experiments can be duplicated, and the duplicate will be visible in the main UpGrade UI. Metrics for Archived experiments are "frozen" to what they were when the experiment was completed.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (54).png" alt=""><figcaption></figcaption></figure></div>

