## 0.3.1 · 2026-12-11

- Same features, built against the extension API published for every extension (1.32.0) rather than Squadron's own repository.

## 0.3.0 · 2026-12-09

- Follows Squadron's language (Settings › Preferences) everywhere, including the Jira tickets relecture_dette writes before the panel was ever opened, and switches as soon as you change it.
- Needs Squadron 0.86.0 or later.

## 0.2.0 · 2026-12-09

- The panel follows Squadron's design: the debt and the round trips on one dense page, the Jira project and label behind Edit, empty, loading and error states, and keyboard shortcuts (/ J K X ↵ R M Esc).
- Debt: Open, Closed and All with their counts, a filter, sorting by column, and the pull request of each ticket.
- Select debt tickets, then Ask the agent to fix puts the request in your message to the agent.
- Round trips: All together or Before / after, a summary with the median, the mean under it and the change, and CSV export of the measure.
- Add a Jira account and Add a Bitbucket account open the account form from the panel.
- relecture_dette links the ticket to the review thread the remark comes from, and suggests a reply to post on the thread.
- Pre-review my branch applies the review prompt set in Squadron for the project, the one its pull request review uses.
- The panel speaks Squadron's language from Squadron 0.86, the system's before; texts sent to the agent stay in English.
- Needs Squadron 0.75.0 or later.

## 0.1.0 · 2026-12-01

- First version: the relecture_dette tool lets an agent accept a review remark as debt, with a Jira ticket under the project's debt label that links the pull request.
- Project debt panel: the project's debt tickets, open ones first, with status, age and link, and open, closed and created this month counters.
- Round trips panel: delay to merge, review comments and rounds of the last merged Bitbucket pull requests, median and mean, before and after a date.
- Pre-review my branch, in an agent's menu: the agent reviews your branch with the team's review rules before you open the pull request, without publishing anything.
