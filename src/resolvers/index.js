import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";
import { scoreIssue } from "../triage.js";
import { mapIssue } from "../issue.js";

const resolver = new Resolver();

resolver.define("getTriage", async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) throw new Error("No issue in context");
  const res = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,created,assignee`
    );
  if (!res.ok) throw new Error(`Jira request failed: ${res.status}`);
  const payload = await res.json();
  const issue = mapIssue(payload);
  return { issueKey, title: issue.title, ...scoreIssue(issue) };
});

export const handler = resolver.getDefinitions();
