// Expanded parametrized cases: 50 distinct scenarios beyond the core suite.
// Each table row registers its own test, so the runner count reflects
// every case.
import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreIssue, rankIssues } from "../src/triage.js";
import { adfToText, mapIssue } from "../src/issue.js";

const NOW = Date.parse("2026-12-12T00:00:00Z");
const assigned = { assignee: "x" };

// Signal wording variants: [title, score, band, sole reason]
const signalCases = [
  ["Checkout is down", 40, "P2", "critical impact (+40)"],
  ["Search unavailable this morning", 40, "P2", "critical impact (+40)"],
  ["Security review for login", 40, "P2", "critical impact (+40)"],
  ["Breach suspected in audit log", 40, "P2", "critical impact (+40)"],
  ["Export is broken", 25, "P3", "failure (+25)"],
  ["Export fails nightly", 25, "P3", "failure (+25)"],
  ["Exception on save", 25, "P3", "failure (+25)"],
  ["Slow for every user", 35, "P2", "affects everyone (+35)"],
  ["Everyone sees a blank page", 35, "P2", "affects everyone (+35)"],
  ["Blocker for the release train", 20, "P3", "blocked work (+20)"],
  ["Deadline today for the filing", 20, "P3", "deadline today (+20)"],
  ["Integration with the billing system", 10, "P4", "external dependency (+10)"],
  ["Third party feed is late", 10, "P4", "external dependency (+10)"],
  ["API partner changed their format", 10, "P4", "external dependency (+10)"],
  ["Client asked for an export", 10, "P4", "customer impact (+10)"],
  ["User report: totals look wrong", 10, "P4", "customer impact (+10)"],
  ["Cosmetic spacing on the settings page", -25, "P4", "low impact (-25)"],
  ["Nice to have keyboard shortcuts", -25, "P4", "low impact (-25)"],
];
for (const [title, score, band, reason] of signalCases) {
  test(`signal: ${title}`, () => {
    const r = scoreIssue({ title, ...assigned }, NOW);
    assert.equal(r.score, score);
    assert.equal(r.band, band);
    assert.deepEqual(r.reasons, [reason]);
  });
}

// Label handling: [name, issue fields, score, reasons]
const labelCases = [
  ["bug label adds twenty", { labels: ["bug"] }, 20, ["label bug (+20)"]],
  ["docs label subtracts five", { labels: ["docs"] }, -5, ["label docs (-5)"]],
  ["label matching ignores case", { labels: ["SECURITY"] }, 35,
    ["label SECURITY (+35)"]],
  ["label whitespace is trimmed", { labels: [" incident "] }, 40,
    ["label incident (+40)"]],
  ["duplicate labels count once", { labels: ["bug", "BUG", " bug "] }, 20,
    ["label bug (+20)"]],
  ["non-string labels are ignored", { labels: [42, null] }, 0, []],
];
for (const [name, fields, score, reasons] of labelCases) {
  test(name, () => {
    const r = scoreIssue({ title: "Hello", ...assigned, ...fields }, NOW);
    assert.equal(r.score, score);
    assert.deepEqual(r.reasons, reasons);
  });
}

// Age, assignee, and body shapes.
const shapeCases = [
  ["thirty six hours floors to one age day",
    { createdAt: "2026-12-10T12:00:00Z" }, 1, ["age 1d (+1)"]],
  ["nineteen days adds nineteen age points",
    { createdAt: "2026-11-23T00:00:00Z" }, 19, ["age 19d (+19)"]],
  ["age points cap at twenty but report true age",
    { createdAt: "2026-11-21T00:00:00Z" }, 20, ["age 21d (+20)"]],
  ["an unparseable creation date adds no age points",
    { createdAt: "not-a-date" }, 0, []],
  ["a zero assignee still counts as unassigned",
    { assignee: 0 }, 5, ["unassigned (+5)"]],
  ["a whitespace assignee counts as assigned",
    { assignee: " " }, 0, []],
  ["an empty title scores only for being unassigned",
    { title: "", assignee: undefined }, 5, ["unassigned (+5)"]],
  ["a numeric body does not crash scoring",
    { body: 42 }, 0, []],
  ["deadline today in the body counts",
    { body: "the deadline today is firm" }, 20, ["deadline today (+20)"]],
];
for (const [name, fields, score, reasons] of shapeCases) {
  test(name, () => {
    const issue = { title: "Hello", ...assigned, ...fields };
    const r = scoreIssue(issue, NOW);
    assert.equal(r.score, score);
    assert.deepEqual(r.reasons, reasons);
  });
}

// Signal combinations and offsets.
const comboCases = [
  ["critical impact offset by low impact lands on P3",
    { title: "Outage typo on the status page" }, 15, "P3"],
  ["failure offset by cosmetic lands on zero",
    { title: "Crash is only cosmetic" }, 0, "P4"],
  ["low impact in the body suppresses age points",
    { title: "Hello", body: "a wishlist item", createdAt: "2026-01-01T00:00:00Z" },
    -25, "P4"],
  ["incident and docs labels net to the P2 boundary",
    { title: "Hello", labels: ["incident", "docs"] }, 35, "P2"],
  ["enhancement plus urgent lands in P3",
    { title: "Urgent request", labels: ["enhancement"] }, 20, "P3"],
];
for (const [name, fields, score, band] of comboCases) {
  test(name, () => {
    const r = scoreIssue({ ...assigned, ...fields }, NOW);
    assert.equal(r.score, score);
    assert.equal(r.band, band);
  });
}

test("ranking an empty list returns an empty list", () => {
  assert.deepEqual(rankIssues([], NOW), []);
});

test("ranking a single issue keeps its title and score", () => {
  const ranked = rankIssues([{ id: "A", title: "Crash", ...assigned }], NOW);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].title, "Crash");
  assert.equal(ranked[0].score, 25);
});

test("ranking ties between numeric ids are deterministic", () => {
  const ranked = rankIssues([
    { id: 2, title: "Hello", ...assigned },
    { id: 10, title: "Hello", ...assigned },
  ], NOW);
  // Ties break on the string form of the id, so "10" sorts before "2".
  assert.deepEqual(ranked.map((r) => r.id), [10, 2]);
});

test("ranking orders three issues by descending score", () => {
  const ranked = rankIssues([
    { id: "low", title: "Typo", ...assigned },
    { id: "high", title: "Outage", ...assigned },
    { id: "mid", title: "Crash", ...assigned },
  ], NOW);
  assert.deepEqual(ranked.map((r) => r.id), ["high", "mid", "low"]);
});

test("ranking an issue without a title throws", () => {
  assert.throws(() => rankIssues([{ id: "A" }], NOW), TypeError);
});

test("scoring does not mutate the issue", () => {
  const issue = { title: "Outage", labels: ["incident"], ...assigned };
  const before = JSON.stringify(issue);
  scoreIssue(issue, NOW);
  assert.equal(JSON.stringify(issue), before);
});

test("ADF text on a node wins over its content", () => {
  assert.equal(adfToText({ text: "top", content: [{ text: "inner" }] }), "top");
});

test("ADF empty text nodes are dropped, not joined as gaps", () => {
  assert.equal(adfToText({ content: [{ text: "" }, { text: "kept" }] }), "kept");
});

test("an undefined payload maps to safe defaults", () => {
  assert.deepEqual(mapIssue(undefined), {
    id: "unknown", title: "(no summary)", body: "",
    labels: [], createdAt: null, assignee: null,
  });
});

test("null fields map to safe defaults but keep the key", () => {
  const issue = mapIssue({ key: "OPS-9", fields: null });
  assert.equal(issue.id, "OPS-9");
  assert.equal(issue.title, "(no summary)");
  assert.equal(issue.assignee, null);
});

test("empty summary and empty display name are kept as empty", () => {
  const issue = mapIssue({
    key: "OPS-10",
    fields: { summary: "", assignee: { displayName: "" } },
  });
  assert.equal(issue.title, "");
  assert.equal(issue.assignee, "");
  // An empty assignee still scores as unassigned downstream.
  assert.equal(scoreIssue(issue, NOW).score, 5);
});

test("a plain string description maps to an empty body", () => {
  const issue = mapIssue({ key: "OPS-11", fields: { summary: "Hi", description: "plain" } });
  assert.equal(issue.body, "");
});
