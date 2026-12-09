---
description: Step-by-Step User Guide
---

# Creating a New Experiment

## Introduction

The web portal of UpGrade provides an easy way to manage A/B testing in your educational software. This is a step-by-step guide to setting parameters and launching an experiment in the UpGrade UI. In this example, we will set up a **Simple Random** experiment with **Individual** unit of assignment that compares the effectiveness of two different versions of the same lesson: one concrete, and one abstract.&#x20;

## Setting up a new experiment

After UpGrade has been set up on your cloud infrastructure using the instructions in the Developer Guide, navigate to your instance of UpGrade. After logging in using your credentials, you should see the UpGrade home page.&#x20;

If no experiments have been created yet, the experiment list will be empty, and you will see two options to create an experiment.&#x20;

* **Import Experiment** allows you to upload a pre-existing JSON file containing the experiment design parameters, that might have been exported at an earlier point in time.
* **Add Experiment** starts the experiment creation wizard, where you can manually enter the experiment parameters.

<div data-with-frame="true"><img src="../.gitbook/assets/Screenshot 2026-02-02 at 2.28.25 PM.png" alt=""></div>

Click on **Add Experiment** to start creating an experiment.&#x20;

Start by entering a **Name** for the experiment and an optional **Description**.

The **App Context** is where the experiment will run. This is the name of the client application, which was set up in the Developer Guide. &#x20;

**Experiment Type** allows you to choose between different experiment structures. Currently only **Simple** experiments (conditions are independent) can be created. **Factorial** is shown in the form but is not yet available ("Coming soon"); see [Experiment Types](factorial-experiment.md).

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (34).png" alt=""><figcaption></figcaption></figure></div>

Next set the **Unit of Assignment**. UpGrade allows users to be randomly assigned to different conditions at the individual level, group level, or within-subjects. In individual random assignment, participants (such as students in the same class) can be assigned different conditions. In group random assignment, all participants within a group will receive the same condition assignment. If you select group you will be prompted to select a group type. Custom group types are also allowed. For within-subjects experiments, each time a participant reaches a decision point, they will receive a new condition. See [Unit of Assignment](unit-of-assignment.md) for more detail.

The **Consistency Rule** of the experiment is used to control coherence of learning experiences. There are two options:

* **Individual**: individual students have a consistent experience.
* **Group**: all students in a group have a common experience. This option is only available when the unit of assignment is Group.

Within-subjects experiments don't have a consistency rule. Instead, they have a **Condition Order** (Random, Random Round Robin, or Ordered Round Robin) that controls the order in which a participant sees the conditions.

Finally, **Assignment Algorithm** allows you to choose between simple weighted Random (with equally or unequally weighted conditions), Stratified Random Sampling (where subgroup characteristics are uploaded separately and randomization takes into consideration these strata), and Thompson Sampling, an adaptive algorithm that dynamically adjusts condition weights based on a reward metric.

* **Stratified Random Sampling** requires a stratification factor, and is disabled until at least one has been imported (from the Participants menu, under Stratifications).
* **Thompson Sampling** is not available for within-subjects experiments. See [Creating an Adaptive Experiment](../creating-an-adaptive-experiment/README.md) for how it works and how to configure it. &#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/add-experiment.png" alt="Add Experiment modal: Unit of Assignment, Consistency Rule and Assignment Algorithm"><figcaption></figcaption></figure></div>

You can also optionally add tags to the experiment.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (36).png" alt=""><figcaption></figcaption></figure></div>

After entering the parameters, click **Create**. The initial parameters are now set, and you will be taken to the experiment detail page.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (37).png" alt=""><figcaption></figcaption></figure></div>

Every experiment requires at least one **Decision Point**. Each decision point is represented by its corresponding **Site** and **Target**. Decision points are the place or function in the client code where the conditional code execution happens--aka, where the UpGrade API call to `markExperimentPoint` occurs. An example of a **Site** could be a function called `SelectLesson`, and the **Target** could be the specific lesson `Geometry_Area`. From the table in the Experiment Detail page, select Add Decision Point. In the corresponding modal, enter the information for your decision point.&#x20;

An optional parameter within the decision point modal is **Exclude if Reached**, which excludes any users from the experiment if they reached the decision point during the period prior to the experiment creation, or when the experiment has been defined but is in an inactive state. Note that for this parameter to work, the `markExperimentPoint` code needs to exist at the decision point in the client application. One possible use case for this parameter could be if the experimenter expects the users to reach the decision point multiple times in their experience with the client app, and only wants users who never reached the decision point prior to experiment launch to be randomly assigned a condition.&#x20;

After adding the decision point and optionally selecting **Exclude if Reached**, click **Create**.

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (38).png" alt=""><figcaption></figcaption></figure></div>

Your decision point will now appear in the table on the experiment page. You may now optionally add more decision points, if desired.&#x20;

Next, add **Conditions** and **Payloads**, both of which represent the different experiences the experiment will randomly assign to the users. The difference between Condition and Payload is while Condition is a required label for the experimental variables that are manipulated in the experiment, Payload refers to the actual string value associated with the Condition that is passed to the decision point. A Payload can have the same string value as its associated Condition, but can also contain more complex information, such as a URL or json object. Conditions can be equally or unequally weighted.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (39).png" alt=""><figcaption></figcaption></figure></div>

The default Payload will be same as the condition name, but this can be edited to reflect the appropriate value.&#x20;

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (40).png" alt=""><figcaption></figcaption></figure></div>

The process of specifying **Include** and **Exclude** lists is the same. In each type of list, you can add multiple Individuals or Groups (based on Group Type), or a singular Segment that has been previously created. Add additional lists to create combinations of ID types, such as including or excluding both Individual IDs and Group IDs, or multiple Segments.&#x20;

Participants who match any exclude list are never enrolled, even if they also match an include list. Participants in the app context's **Global Exclude** segment are excluded from every experiment in that context, regardless of the experiment's own lists (see [Working with Segments](../working-with-segments.md#global-excludes)).

{% hint style="warning" %}
Changing an experiment's **App Context** clears its existing include lists, exclude lists and metrics.
{% endhint %}

<div data-with-frame="true"><figure><img src="../.gitbook/assets/image (41).png" alt=""><figcaption></figcaption></figure></div>

The experiment is now ready to start. Start the experiment by pressing the blue **Start** button on the top right of the page.&#x20;

Required parameters: An experiment can only start when it has at least one Decision Point, at least one Condition, and condition weights that total 100%. If any of these is missing, the Start button will be greyed out. Include lists, exclude lists and metrics are not required to start, but note that with no include list (and **Include All** turned off), no participants will be enrolled in the experiment.&#x20;

See [Metrics](../developer-guide/reference/metrics.md) in the Developer Guide for detailed information on how metrics are defined and logged. &#x20;

## Exporting experiment data and design

The 3-dot menu at the top right of the experiment details page has three export options:

* **Export Experiment Design** downloads the experiment's design as a JSON file, which can be imported into another UpGrade environment (see [Importing and Exporting Items](../importing-and-exporting-items/experiment.md)).
* **Email Experiment Data** emails the experiment's data to you as a CSV file; it is not downloaded directly. If the email doesn't arrive, see [No email received for export data](../developer-guide/faq-error-resolution/no-email-received-for-export-data.md).
* **Export State Change Logs** downloads the history of the experiment's state changes.

On the **Data** tab, the menus on the enrollment and metrics data cards also offer **Export Enrollment Data** and **Export Metrics Data**. To export the designs of every experiment at once, use **Export All Experiment Designs** on the experiments list page.



