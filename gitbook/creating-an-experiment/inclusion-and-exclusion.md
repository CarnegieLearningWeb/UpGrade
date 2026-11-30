# Inclusion and Exclusion

<figure><img src="../.gitbook/assets/participants tab.png" alt=""><figcaption></figcaption></figure>

Include and exclude lists control which participants can be enrolled in an experiment. They are managed in the **Include Lists** and **Exclude Lists** cards on the experiment details page.

### Include Lists

Only participants who match at least one include list are eligible to enroll. With no include lists defined, no participants will be enrolled in the experiment.

To make every participant eligible, turn on the **Include All** toggle in the Include Lists card. While Include All is on, individual include lists can't be added or edited.

### Exclude Lists

Participants who match any exclude list are never enrolled, even if they also match an include list. Exclude lists are optional.

### Adding a list

Click **Add Include List** or **Add Exclude List** and choose the list **Type**:

* **Segment**: select a previously created segment from the same app context. All the users, groups and segments in that segment's lists are included or excluded. See [Working with Segments](../working-with-segments.md).
* **Individual**: a list of user IDs.
* **Group** types (one option per group type defined for the app context, for example class or school): a list of group IDs of that type.

For Individual and Group lists, give the list a **Name** and an optional **Description** and click **Create**. You'll be taken to the list's details page, where you add its IDs: click **Add Values** to type or paste them (separated by commas or new lines), or use **Import CSV** in the menu to upload a CSV file with one column of IDs and no header. Add more lists to combine ID types, such as excluding both individual IDs and group IDs, or several segments.

Each card's menu also has **Import Include List** / **Import Exclude List** and **Export All Include Lists** / **Export All Exclude Lists**, which use the same JSON format as [lists](../importing-and-exporting-items/list.md).

{% hint style="info" %}
Changing an experiment's **App Context** clears its existing include lists, exclude lists and metrics.
{% endhint %}

Participants in the app context's **Global Exclude** segment are excluded from every experiment in that context, regardless of the experiment's own lists. See [Working with Segments](../working-with-segments.md#global-excludes).
