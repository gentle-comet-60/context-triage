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

test("data loss counts as critical impact", () => {
  const r = scoreIssue({ title: "Data loss after save", assignee: "x" }, NOW);
  assert.equal(r.score, 40);
  assert.deepEqual(r.reasons, ["critical impact (+40)"]);
});

test("all customers counts as affects everyone", () => {
  const r = scoreIssue({ title: "Slow for all customers", assignee: "x" }, NOW);
  assert.equal(r.score, 35);
  assert.deepEqual(r.reasons, ["affects everyone (+35)"]);
});

test("asap counts as urgent", () => {
  const r = scoreIssue({ title: "ASAP please", assignee: "x" }, NOW);
  assert.equal(r.score, 15);
  assert.equal(r.band, "P3");
});

test("deadline today is not also counted as a plain deadline", () => {
  const r = scoreIssue({ title: "Deadline is today", assignee: "x" }, NOW);
  assert.equal(r.score, 20);
  assert.deepEqual(r.reasons, ["deadline today (+20)"]);
});

test("a plain deadline mention scores five", () => {
  const r = scoreIssue({ title: "Deadline next week", assignee: "x" }, NOW);
  assert.equal(r.score, 5);
  assert.equal(r.band, "P4");
});

test("vendor work counts as an external dependency", () => {
  const r = scoreIssue({ title: "Vendor review", assignee: "x" }, NOW);
  assert.equal(r.score, 10);
  assert.deepEqual(r.reasons, ["external dependency (+10)"]);
});

test("users complaining counts as customer impact", () => {
  const r = scoreIssue({ title: "Users complain about export", assignee: "x" }, NOW);
  assert.equal(r.score, 10);
  assert.deepEqual(r.reasons, ["customer impact (+10)"]);
});

test("wishlist items score below zero when assigned", () => {
  const r = scoreIssue({ title: "Wishlist: dark mode", assignee: "x" }, NOW);
  assert.equal(r.score, -25);
  assert.equal(r.band, "P4");
});

test("keyword matching ignores case", () => {
  const r = scoreIssue({ title: "OUTAGE and CRASH in checkout", assignee: "x" }, NOW);
  assert.equal(r.score, 65);
  assert.equal(r.band, "P1");
});

test("keywords inside other words do not match", () => {
  const r = scoreIssue({ title: "Downtime crashes in reports", assignee: "x" }, NOW);
  assert.equal(r.score, 0);
  assert.deepEqual(r.reasons, []);
});

test("signals in the body count, not just the title", () => {
  const r = scoreIssue(
    { title: "Hello", body: "the service is unavailable", assignee: "x" }, NOW);
  assert.equal(r.score, 40);
});

test("incident label adds forty", () => {
  const r = scoreIssue({ title: "Hello", labels: ["incident"], assignee: "x" }, NOW);
  assert.equal(r.score, 40);
  assert.deepEqual(r.reasons, ["label incident (+40)"]);
});

test("security label adds thirty five", () => {
  const r = scoreIssue({ title: "Hello", labels: ["security"], assignee: "x" }, NOW);
  assert.equal(r.score, 35);
  assert.equal(r.band, "P2");
});

test("enhancement label adds five", () => {
  const r = scoreIssue({ title: "Hello", labels: ["enhancement"], assignee: "x" }, NOW);
  assert.equal(r.score, 5);
  assert.equal(r.band, "P4");
});

test("unknown labels are ignored", () => {
  const r = scoreIssue({ title: "Hello", labels: ["priority-high"], assignee: "x" }, NOW);
  assert.equal(r.score, 0);
  assert.deepEqual(r.reasons, []);
});

test("labels that are not a list are ignored", () => {
  const r = scoreIssue({ title: "Hello", labels: "incident", assignee: "x" }, NOW);
  assert.equal(r.score, 0);
  assert.deepEqual(r.reasons, []);
});

test("one day old adds one age point", () => {
  const r = scoreIssue(
    { title: "Investigate", assignee: "x", createdAt: "2026-12-11T00:00:00Z" }, NOW);
  assert.equal(r.score, 1);
  assert.deepEqual(r.reasons, ["age 1d (+1)"]);
});

test("a future creation date adds no age points", () => {
  const r = scoreIssue(
    { title: "Investigate", assignee: "x", createdAt: "2027-01-01T00:00:00Z" }, NOW);
  assert.equal(r.score, 0);
  assert.deepEqual(r.reasons, []);
});

test("low impact issues do not gain age points", () => {
  const r = scoreIssue(
    { title: "Typo in footer", assignee: "x", createdAt: "2026-01-01T00:00:00Z" }, NOW);
  assert.equal(r.score, -25);
  assert.ok(!r.reasons.some((x) => x.startsWith("age")));
});

test("an empty assignee still counts as unassigned", () => {
  const r = scoreIssue({ title: "Hello", assignee: "" }, NOW);
  assert.equal(r.score, 5);
  assert.deepEqual(r.reasons, ["unassigned (+5)"]);
});

test("sixty points is the P1 boundary", () => {
  const r = scoreIssue({ title: "Outage, work blocked", assignee: "x" }, NOW);
  assert.equal(r.score, 60);
  assert.equal(r.band, "P1");
});

test("fifty nine points stays P2", () => {
  const r = scoreIssue(
    { title: "Outage, urgent", assignee: "x", createdAt: "2026-12-08T00:00:00Z" }, NOW);
  assert.equal(r.score, 59);
  assert.equal(r.band, "P2");
});

test("thirty five points is the P2 boundary", () => {
  const r = scoreIssue({ title: "Blocked and urgent", assignee: "x" }, NOW);
  assert.equal(r.score, 35);
  assert.equal(r.band, "P2");
});

test("thirty four points stays P3", () => {
  const r = scoreIssue(
    { title: "Blocked and urgent", labels: ["docs"], assignee: "x",
      createdAt: "2026-12-08T00:00:00Z" }, NOW);
  assert.equal(r.score, 34);
  assert.equal(r.band, "P3");
});

test("fifteen points is the P3 boundary", () => {
  const r = scoreIssue(
    { title: "Deadline today", labels: ["docs"], assignee: "x" }, NOW);
  assert.equal(r.score, 15);
  assert.equal(r.band, "P3");
});

test("fourteen points stays P4", () => {
  const r = scoreIssue(
    { title: "Urgent", labels: ["docs"], assignee: "x",
      createdAt: "2026-12-08T00:00:00Z" }, NOW);
  assert.equal(r.score, 14);
  assert.equal(r.band, "P4");
});

test("reasons run signals, labels, age, then unassigned", () => {
  const r = scoreIssue(
    { title: "Outage", labels: ["incident"], createdAt: "2026-12-10T00:00:00Z" }, NOW);
  assert.deepEqual(r.reasons, [
    "critical impact (+40)",
    "label incident (+40)",
    "age 2d (+2)",
    "unassigned (+5)",
  ]);
});

test("an issue without a string title throws", () => {
  assert.throws(() => scoreIssue(null, NOW), TypeError);
  assert.throws(() => scoreIssue({ title: 42 }, NOW), TypeError);
});

test("ranking ties break by issue id", () => {
  const ranked = rankIssues([
    { id: "B", title: "Hello", assignee: "x" },
    { id: "A", title: "Hello", assignee: "x" },
  ], NOW);
  assert.deepEqual(ranked.map((r) => r.id), ["A", "B"]);
});

test("ranking leaves the input order untouched", () => {
  const input = [
    { id: "B", title: "Typo", assignee: "x" },
    { id: "A", title: "Crash on save", labels: ["bug"], assignee: "x" },
  ];
  const ranked = rankIssues(input, NOW);
  assert.deepEqual(ranked.map((r) => r.id), ["A", "B"]);
  assert.deepEqual(input.map((r) => r.id), ["B", "A"]);
});
