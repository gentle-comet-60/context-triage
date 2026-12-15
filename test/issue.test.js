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

test("ADF text extraction tolerates non-object input", () => {
  assert.equal(adfToText(undefined), "");
  assert.equal(adfToText("plain text"), "");
  assert.equal(adfToText(42), "");
});

test("ADF text extraction walks nested content", () => {
  const adf = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "first" }] },
      { type: "paragraph", content: [
        { type: "text", text: "second" },
        { type: "text", text: "third" },
      ] },
    ],
  };
  assert.equal(adfToText(adf), "first second third");
});

test("ADF nodes without content flatten to empty text", () => {
  assert.equal(adfToText({ type: "doc" }), "");
  assert.equal(adfToText({ type: "doc", content: [] }), "");
});

test("a bare ADF text node returns its text", () => {
  assert.equal(adfToText({ type: "text", text: "hello" }), "hello");
});

test("ADF content that is not a list does not crash", () => {
  assert.equal(adfToText({ type: "doc", content: "oops" }), "");
});

test("an empty payload maps to safe defaults", () => {
  const issue = mapIssue(null);
  assert.equal(issue.id, "unknown");
  assert.equal(issue.title, "(no summary)");
  assert.equal(issue.body, "");
  assert.deepEqual(issue.labels, []);
  assert.equal(issue.createdAt, null);
  assert.equal(issue.assignee, null);
});

test("issue id falls back to the numeric payload id", () => {
  const issue = mapIssue({ id: "10001", fields: { summary: "Hi" } });
  assert.equal(issue.id, "10001");
  assert.equal(issue.title, "Hi");
});

test("labels that are not a list map to an empty list", () => {
  const issue = mapIssue({ key: "OPS-3", fields: { summary: "Hi", labels: "incident" } });
  assert.deepEqual(issue.labels, []);
});

test("assignee display name is carried through", () => {
  const issue = mapIssue({
    key: "OPS-4",
    fields: { summary: "Hi", assignee: { displayName: "Sam" } },
  });
  assert.equal(issue.assignee, "Sam");
});

test("an assignee without a display name maps to null", () => {
  const issue = mapIssue({
    key: "OPS-5",
    fields: { summary: "Hi", assignee: { accountId: "abc" } },
  });
  assert.equal(issue.assignee, null);
});

test("creation date is carried through for age scoring", () => {
  const issue = mapIssue({
    key: "OPS-6",
    fields: { summary: "Hi", created: "2026-12-01T00:00:00.000Z" },
  });
  assert.equal(issue.createdAt, "2026-12-01T00:00:00.000Z");
});
