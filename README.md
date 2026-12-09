# Review (Relecture)

So that pull requests pass review in one round: the team decides together which review remarks it keeps as debt, each with its Jira ticket, sees that debt in one list, and measures the round trips of its pull requests. A pre-review skill reviews your branch with the review rules set in Squadron before you open the pull request.

## Use

**Review** in an agent's toolbar opens the panel: one page with the project's debt, then its round trips. Keys: `/` filter, `J` `K` move, `X` select, `↵` open, `R` refresh, `M` measure, `Esc` clear.

### Debt

- The first time, give the project's Jira project key (`RM`) and the debt label, `dette-technique` by default. The panel lists the tickets of

  ```
  project = RM AND labels = "dette-technique" ORDER BY created DESC
  ```

  with their pull request, status and age, the open ones first, and three counters: open, closed, new this month. **Edit** changes the key and the label.
- Open / Closed / All, a filter and sorting by column support the team's debt review. Select tickets, then **Ask the agent to fix** puts a request in your message to the agent, which you read before sending.
- When the team accepts a review remark as debt, ask the agent to call the `relecture_dette` tool. It reads the review thread with Squadron's `read_pull_comments` and passes its id, the pull request number, the file and line, the remark, the reason the team gives and the severity (`bloquant`, `a_corriger` or `dette`). The tool creates the ticket in the project's Jira project, with the debt label, and in its description the link to the review thread (from the `origin` remote on Bitbucket), the file and line, the severity, the remark and the reason. It answers the key and the URL of the ticket, and a reply to post on the thread; it posts nothing itself.

### Round trips

- Over the last merged pull requests of the project's Bitbucket repository (read from `origin`), 30 by default and up to 100, **Measure** gives for each one the delay from its opening to its merge, the number of review comments and the number of **rounds**, then their median and mean.
- A round is comments from someone other than the author, or a change request, followed by new commits pushed by the author, as the pull request's activity (`/pullrequests/{id}/activity`) tells it. Comments from the author, deleted comments and updates that push no new commit do not count.
- **Before / after** splits the pull requests by merge date, for example at the start of a pilot, with the change of each median. The last measure is kept per project; changing the date recomputes it without reading Bitbucket again.
- **CSV** saves the measured pull requests where you choose.

### Pre-review

- **Pre-review my branch**, in an agent's ⋯ menu, asks the agent to use the `relecture:pre-relecture` skill: it reviews the branch against its target (the one you give, else the default branch of `origin`) with the review prompt set in Squadron for the project, the one Squadron's own pull request review uses (`get_review_prompt`). It answers the remarks by severity and the cases the tests do not cover, and publishes nothing.

## What it asks Squadron for

- **A Jira account** of its own (site, e-mail, API token), to list the debt and create its tickets. **Add a Jira account** in the panel opens its form in Settings.
- **A Bitbucket account**, to measure the round trips: server `api.bitbucket.org`, your Atlassian e-mail and an API token with scopes for Bitbucket (`read:user:bitbucket`, `read:repository:bitbucket`, `read:pullrequest:bitbucket`), read only. **Add a Bitbucket account** opens its form.
- Tokens stay in Squadron's keyring and only reach the site of their account; neither the WebAssembly nor the panel sees them.
- **Run `git`**: only `git remote get-url origin` in the agent's folder, to find the Bitbucket repository and the pull request links.
- **The tool `relecture_dette`** for agents, which Claude Code asks you to allow at each call, and **the skill `relecture:pre-relecture`**.
- **Your message to the agent** (Ask the agent to fix) and **the Save dialog** (CSV), only when you click them.

It keeps each project's settings and its last measure in its state. It speaks Squadron’s language and needs Squadron 0.86.0 or later.

## Build and test

```sh
rustup target add wasm32-wasip2
cargo test
cargo build --release --target wasm32-wasip2
```

The panel test runs the page in Chromium with a fake `window.squadron` and made-up data; it needs `playwright-core` and its Chromium:

```sh
NODE_PATH=<folder holding playwright-core> node tests/panel.mjs
```

Then in Squadron: Settings › Extensions › Add an extension › A folder on this computer.
