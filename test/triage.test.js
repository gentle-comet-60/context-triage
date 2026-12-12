import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreIssue, rankIssues } from "../src/triage.js";

const NOW = Date.parse("2026-12-12T00:00:00Z");

test("critical outage ranks P1 with reasons", () => {
  const r = scoreIssue({ title: "Outage: checkout unavailable", labels: ["incident"], assignee: "x" }, NOW);
  assert.equal(r.band, "P1");
  assert.ok(r.reasons.length >= 2);
});

test("cosmetic typo ranks P4", () => {
  const r = scoreIssue({ title: "Typo in footer", labels: ["docs"], assignee: "x" }, NOW);
  assert.equal(r.band, "P4");
});

test("age and unassigned add capped points", () => {
  const r = scoreIssue({ title: "Investigate", createdAt: "2026-10-01T00:00:00Z" }, NOW);
  assert.equal(r.score, 25); // age capped at 20 + unassigned 5
});

test("ranking is deterministic and sorted", () => {
  const ranked = rankIssues([
    { id: "B", title: "Typo", assignee: "x" },
    { id: "A", title: "Crash on save", labels: ["bug"], assignee: "x" },
  ], NOW);
  assert.deepEqual(ranked.map((r) => r.id), ["A", "B"]);
});

test("missing title throws", () => {
  assert.throws(() => scoreIssue({}, NOW), TypeError);
});

test("empty-ish issue does not crash", () => {
  const r = scoreIssue({ title: "Hello" }, NOW);
  assert.equal(r.band, "P4");
});
