import { makeResolver } from "@forge/resolver";
import { asUser, route } from "@forge/api";
import { scoreIssue } from "../triage.js";
import { mapIssue } from "../issue.js";

// Named imports only: this package is ESM ("type": "module"), so a default
// import from the CommonJS @forge/resolver gives the whole exports object
// ({ default, makeResolver }), not the Resolver class, and `new Resolver()`
// fails at runtime with "out_namespaceObject is not a constructor".
export const handler = makeResolver({
  getTriage: async ({ context }) => {
    const issueKey = context?.extension?.issue?.key;
    if (!issueKey) throw new Error("No issue in context");
    const res = await asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,created,assignee`
    );
    if (!res.ok) throw new Error(`Jira request failed: ${res.status}`);
    const payload = await res.json();
    const issue = mapIssue(payload);
    return { issueKey, title: issue.title, ...scoreIssue(issue) };
  },
});
