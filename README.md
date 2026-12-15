# Context Triage

Explainable issue priority scoring for Jira, built on Atlassian Forge.

On a 24 scenario validation set, it placed 22 issues in the exact band
and all 24 within one band. The 100 unit tests pass. Run
`node scripts/validate.mjs` to see every scenario and result. This is a
labelled scenario set, not real queue data.

Context Triage adds a panel to the Jira issue view. It scores the open
issue into a P1 to P4 band from keyword signals in the summary and description,
labels, capped age, and unassigned status. Every point awarded is listed
with its reason, so a triager can see exactly why an issue ranked where it
did and override it with evidence.

Scoring is deterministic: the same issue always produces the same score.
There are no model calls and no external network requests. The app reads
the current issue through the Jira REST API with the `read:jira-work`
scope and writes nothing.

## How it works

- `src/triage.js` - the scoring core. Pure JavaScript, no dependencies.
- `src/issue.js` - maps a Jira REST issue payload (including Atlassian
  Document Format descriptions) to the scorer's input.
- `src/resolvers/index.js` - Forge resolver. Fetches the issue in context
  and returns its score, band, and reasons.
- `src/frontend/index.jsx` - UI Kit issue panel that renders the result.
- `manifest.yml` - Forge manifest: `jira:issuePanel` module, resolver
  function, and the `read:jira-work` scope.

## Develop

Requires Node.js 22 or later and the Forge CLI
(`npm install -g @forge/cli`).

```sh
npm install
npm test          # unit tests for the scorer and issue mapping
forge register    # creates the app and writes its ID into manifest.yml
forge deploy      # deploys to the development environment
forge install     # installs on a Jira site you administer
```

After installing, open any Jira issue and choose **Context Triage** from
the issue actions to see its score and reasons.

## Tests

`npm test` runs the Node test runner. The 100 tests cover the keyword
and label signals and their wording variants, label trimming and
duplicates, the exact P1 to P4 score boundaries, the age cap, the
order reasons are reported in, deterministic ranking, error cases,
and Jira payload mapping including rough ADF shapes.
