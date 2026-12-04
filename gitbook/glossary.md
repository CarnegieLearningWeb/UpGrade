# Glossary

### App Context

The "app context" of an experiment is really the application within which that experiment takes place. We provide a structure for context metadata to be passed from environment variables.

### Archived

Experiment status for a Completed experiment that has been archived. Archived experiments are hidden from the experiment list (search for the Archived status to find them) and cannot be modified or reactivated. See [Experiment States and Pause Behavior](creating-an-experiment/schedule-and-post-rule.md).

### Completed

Experiment status for an experiment that has been stopped. Completed is a terminal state: no participants receive experiment conditions, and the experiment cannot be restarted or edited, although its data and design can still be exported.

### Condition

Experiment conditions represent the different experiences randomly provided to users as part of the experiment. Every experiment should have at least 2 conditions. Conditions can have different weights, which represent the probability that a student will be assigned the condition.

### Consistency Rule

Experiment setting that controls the coherence of participants' experiences, for example when a user reaches an experiment's decision point before the experiment is running. Within-subjects experiments don't have a consistency rule; they use a **Condition Order** instead (see [Unit of Assignment](creating-an-experiment/unit-of-assignment.md)).

* **Individual consistency**: individual students have a consistent experience. A user is assigned the same experimental condition regardless of whether they complete a unit multiple times, switch groups, etc. Example: if a user reaches the decision point before the experiment is running, that user will keep receiving the default condition, but other users in the group may receive a different condition.
* **Group consistency**: all students in a group have a common experience. Example: if one user reaches the decision point before the experiment is running, all other users in the group will also receive the default condition. Only available when the unit of assignment is Group.

### Decision Point

Point in the software code that is able to check for the existence of an experiment and change behavior based on the student's condition. A decision point is made up of a **Site** and a **Target**. Both of these parameters are strings and can have any value. Site indicates a place in code (e.g. a function) while the target indicates the application component that will undergo the experiment (e.g. name of a software component, unique ID of a lesson, etc.)

Examples of Decision Points from Carnegie Learning's MATHia software:\
1\. Code that responds to user's click on Skillometer\
2\. Code that selects the next workspace for a user\
3\. Code that generates motivational messages

### Decision Point Site, Target

As noted in the Decision Point section, a Site and Target combination uniquely identifies a Decision Point. This may change in future releases of UpGrade if we support multiple experiments at a single decision point.

### Coordinated Decision Point

If one experiment has multiple decision points, they become coordinated decision points that share the condition assignment. In future versions of UpGrade, there may be differences for condition assignments across coordinated decision points. Coordinated Decision Points represent a portion of an experiment that can extends over sequential or otherwise coordinated content. In MATHia, this maps to workspaces (e.g. ws1→ws2), units, or other sequential MATHia objects. Non-sequential types of coordination in MATHia could refer to hint levels, or skillometer.

### Default

The experiment default is the software behavior or feature that is used for users who are not participating in the experiment. Non-participation might be due to a request to be excluded, encountering the experiment point before or after the experiment is active, etc. All experiments have a default. In many cases, the default experience may be identical to one of the experiment conditions, but it is also possible to define an experiment such that the default experience is not the same as any of the experimental conditions.

### Exclude If Reached

An option for each decision point, false by default. If true, excludes any users from the experiment if they reached the decision point during the period prior to the experiment creation, or when the experiment has been defined but is in an inactive state. Note that for this parameter to work, the `markExperimentPoint` code needs to exist at the decision point in the client application. One possible use case for this parameter could be if the experimenter expects the users to reach the decision point multiple times in their experience with the client app, and only wants users who never reached the decision point prior to experiment launch to be randomly assigned a condition.

### Exclusion

Excluded user semantics

1. Student reached experiment before enrollment begins
2. Student is on the explicit exclude list
3. Student's group is on the explicit exclude list
4. Group was excluded for some reason and student is in the group
5. Misc exclusions (to be eventually categorized)

### Experiment

A test in which students are randomly assigned to one of two or more conditions, each of which defines a particular software behavior or feature. Other terms we use to describe experiments: trial, A/B test, variant, fair comparison.

### Feature Flag

A switch, identified by a key, that enables a feature for the users and groups on its include lists, without random assignment. See [Creating a Feature Flag](creating-a-feature-flag.md).

### GetAllExperimentConditions

API call that retrieves all available experiments and corresponding conditions

### Group

Unit of assignment setting. Typically refers to class, school, or district. Custom groups can be defined according to UpGrade developers' needs.

### Inactive

Experiment status for an experiment that is still being set up or has not been started yet. A new or duplicated experiment starts as Inactive.

### Metrics

The key "metrics" contains a dictionary of metrics. Metrics can either be primitive values that apply to the student as a whole or they can be values nested in a group. Upgrade should assume that all metrics are optional (that is, any metrics can be omitted for any student). All metrics provided for a student are counted. Every metric should be calculated over all students who provide that metric. For example, if complete data is provided for 9 students but, for the 10th student, data is provided including all metrics except for totalTimeSeconds, then the mean for totalTimeSeconds should be calculated over 9 students, but means for all other metrics will be calculated over 10 students. You can add a single metrics as shown below:

### Metrics (Repeatable)

Repeatable metrics have the characteristic that they represent data about a subset of the student data. For example, there are repeatable metrics for each workspace in MATHia (each workspace contributes multiple metrics - including time to complete, number of problems completed, etc.). Repeatable metrics might represent completion of the same thing (e.g. the same workspace completed twice) or different things (different workspace completions).

### Payload

A "payload" is the actual string value that will be delivered to a decision point when /assign is called when a user is enrolled and assigned a condition. By default, this will be the name of the condition, such that if assigned the "control" condition, a user will receive the string "control" as the payload. But this can be updated to be a different value, such that users assigned to the "control" condition could receive a different string value to direct the application what to do, such as the name of a feature, a url, or even a JSON object.

### Pause Behavior

Experiment setting, chosen when pausing an experiment, that determines which condition already-enrolled participants receive while the experiment is Paused. See [Experiment States and Pause Behavior](creating-an-experiment/schedule-and-post-rule.md).

* **Keep Conditions**: participants keep receiving their assigned condition.
* **No Condition**: participants receive no condition, i.e. the default experience.
* **Assign**: all participants receive one specified condition.

### Paused

Experiment status for a running experiment that has been temporarily stopped. No new participants are enrolled; existing participants receive conditions according to the **Pause Behavior**. A paused experiment can be resumed (back to Running) or stopped (Completed).

### Prior

For a [Thompson Sampling](creating-an-adaptive-experiment/thompson-sampling-configurable.md) experiment, the prior success and failure counts each condition starts with before any rewards are received.

### Repeated Measures

If a metric is repeatable, then it might provide multiple values that represent the same value for a single user. For example, in MATHia, a user might complete a workspace multiple times and so have multiple values for a metric called "timeToCompleteWorkspace." The repeated measures treatment tells UpGrade how to use these multiple values. An experimenter might only care about the time for the first completion of the workspace or the last completion of the workspace - or an experimenter can choose to take the mean or median of the times.

### Reward

For a [Thompson Sampling](creating-an-adaptive-experiment/thompson-sampling-configurable.md) experiment, a binary outcome (`SUCCESS` or `FAILURE`) reported for a user through the `/v6/reward` endpoint. Rewards update the assigned condition's posterior distribution, which shifts future assignment probabilities.

### Roles

Roles in UpGrade are defined as follows.\
Admin: Can create, edit, and launch experiments, feature-flags, and segments. Can manage roles.\
Creator: Can create, edit, and launch experiments, feature-flags, and segments.\
User Manager: Can create and edit segments and preview users only, can view experiments and feature flags.\
Reader (default): Read-only access; can view but cannot make any changes.

### Running

Experiment status for an experiment that has been started and is currently enrolling eligible participants. Decision points and conditions cannot be edited while running.

### Segment

A reusable, named collection of user IDs, group IDs and other segments, used in the include and exclude lists of experiments and feature flags. See [Working with Segments](working-with-segments.md).

### Thompson Sampling

An adaptive assignment algorithm that shifts condition assignment probabilities toward the conditions receiving more successful rewards. See [Thompson Sampling (Configurable)](creating-an-adaptive-experiment/thompson-sampling-configurable.md).

### Unit of Assignment

Defines to whom experiments are assigned. UpGrade defines possible units of assignment and their behavior as follows.

* **Individual:** If unit of assignment is set to individual, users within the same group can receive different conditions of the experiment.
* **Group:** If unit of assignment is set to group, all students within a group are assigned to the same condition. Groups can be defined by the educational app to which UpGrade is connected, but the most common groups are:
  * Class
  * School
  * Teacher
  * District
* **Within-subjects:** each time a participant reaches a decision point, they can receive a different condition, in the order set by the experiment's **Condition Order**.

<br>
