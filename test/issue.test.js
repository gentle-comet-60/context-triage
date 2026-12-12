import { test } from "node:test";
import assert from "node:assert/strict";
import { adfToText, mapIssue } from "../src/issue.js";
import { scoreIssue } from "../src/triage.js";

test("ADF description flattens to text", () => {
  const adf = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Checkout is down" }] },
      { type: "paragraph", content: [{ type: "text", text: "for all customers" }] },
    ],
  };
  assert.equal(adfToText(adf), "Checkout is down for all customers");
  assert.equal(adfToText(null), "");
});

test("Jira payload maps and scores as P1 outage", () => {
  const issue = mapIssue({
    key: "OPS-1",
    fields: {
      summary: "Outage: checkout unavailable",
      description: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Customers report errors" }] }] },
      labels: ["incident"],
      created: "2026-12-11T00:00:00.000Z",
      assignee: null,
    },
  });
  assert.equal(issue.id, "OPS-1");
  assert.equal(issue.assignee, null);
  const r = scoreIssue(issue, Date.parse("2026-12-12T00:00:00Z"));
  assert.equal(r.band, "P1");
  assert.ok(r.reasons.some((x) => x.includes("unassigned")));
});

test("missing fields map safely", () => {
  const issue = mapIssue({ key: "OPS-2", fields: {} });
  assert.equal(issue.title, "(no summary)");
  assert.deepEqual(issue.labels, []);
});
