# Review (Relecture)

So that pull requests pass review in one round: the team decides together which review remarks it keeps as debt, each with its Jira ticket, sees that debt in one list, and measures the round trips of its pull requests. The review rules are those of the team's reviewer, also used by a pre-review skill before the pull request is opened.

## Use

- **Review** in an agent's toolbar opens the panel, with two tabs.

### Project debt

- For each project, enter once its Jira project key (`RM`) and the debt label, `dette-technique` by default. **List** shows the tickets of

  ```
  project = RM AND labels = "dette-technique" ORDER BY created DESC
  ```

  open ones first, with their status, age and link, and three counters: open, closed, created this month. It is the support of the team's debt review.

- When the team accepts a review remark as debt, ask the agent to call the `relecture_dette` tool with the pull request number, the file and line if any, the remark, the reason the team gives and the severity (`bloquant`, `a_corriger` or `dette`). It creates the ticket in the project's Jira project, with the debt label, and in its description the pull request link (from the `origin` remote on Bitbucket), the file and line, the severity, the remark and the reason; it answers the key and the URL of the ticket. It does not reply in the pull request: the agent or you do.

### Round trips

- Over the last merged pull requests of the project's Bitbucket repository (read from `origin`), 30 by default and up to 100, **Measure** gives for each one the delay from its opening to its merge, the number of review comments and the number of **rounds**, then their median and mean.
- A round is comments from someone other than the author, or a change request, followed by new commits pushed by the author, as the pull request's activity (`/pullrequests/{id}/activity`) tells it. Comments from the author, deleted comments and updates that push no new commit do not count.
- **Compare before / after** splits the pull requests by merge date, for example at the start of a pilot: those merged before the date, and those merged on or after it. The last measure is kept per project; changing the date recomputes it without reading Bitbucket again.

### Pre-review

- **Pre-review my branch**, in an agent's ⋯ menu, asks the agent to use the `relecture:pre-relecture` skill: it reviews the branch against its target (the one you give, else the default branch of `origin`) with exactly the team's rules, [skills/pre-relecture/REVIEW.md](skills/pre-relecture/REVIEW.md), and the project's own `REVIEW.md` when the repository has one. It answers the remarks by severity and the cases the tests do not cover, and publishes nothing.

## What it asks Squadron for

- **A Jira account** of its own (site, e-mail, API token), in Settings › Extensions › Review, to list the debt and create its tickets.
- **A Bitbucket account**, to measure the round trips: server `api.bitbucket.org`, your Atlassian e-mail and an API token with scopes for Bitbucket (`read:user:bitbucket`, `read:repository:bitbucket`, `read:pullrequest:bitbucket`), read only.
- Tokens stay in Squadron's keyring and only reach the site of their account; neither the WebAssembly nor the panel sees them.
- **Run `git`**: only `git remote get-url origin` in the agent's folder, to find the Bitbucket repository and the pull request links.
- **The tool `relecture_dette`** for agents, which Claude Code asks you to allow at each call, and **the skill `relecture:pre-relecture`**.

It keeps each project's settings and its last measure in its state.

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
