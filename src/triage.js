// Context Triage: deterministic, explainable issue-priority scoring.
// Pure logic (no network, no credentials) so it can run inside a Forge
// function and be unit-tested locally. Every point awarded carries a reason,
// so a human can audit why an issue was ranked where it was.

const SIGNALS = [
  { pattern: /\b(outage|down|unavailable|data loss|security|breach)\b/i, points: 40, reason: "critical-impact keyword" },
  { pattern: /\b(crash|error|broken|fails?|failure|exception)\b/i, points: 25, reason: "failure keyword" },
  { pattern: /\b(blocked|blocker|urgent|asap|deadline)\b/i, points: 20, reason: "urgency keyword" },
  { pattern: /\b(customer|client|user(s)? (report|complain))\b/i, points: 10, reason: "customer impact" },
  { pattern: /\b(typo|cosmetic|nice to have|wishlist)\b/i, points: -15, reason: "low-impact keyword" },
];

const LABEL_POINTS = { incident: 40, bug: 20, security: 35, enhancement: 5, docs: -5 };

export function scoreIssue(issue, now = Date.now()) {
  if (!issue || typeof issue.title !== "string") {
    throw new TypeError("issue.title (string) is required");
  }
  const text = `${issue.title} ${issue.body ?? ""}`;
  const reasons = [];
  let score = 0;
  for (const s of SIGNALS) {
    if (s.pattern.test(text)) { score += s.points; reasons.push(`${s.reason} (${s.points > 0 ? "+" : ""}${s.points})`); }
  }
  for (const label of issue.labels ?? []) {
    const p = LABEL_POINTS[String(label).toLowerCase()];
    if (p) { score += p; reasons.push(`label ${label} (${p > 0 ? "+" : ""}${p})`); }
  }
  if (issue.createdAt) {
    const ageDays = Math.max(0, (now - new Date(issue.createdAt).getTime()) / 86400000);
    const agePoints = Math.min(20, Math.floor(ageDays));
    if (agePoints > 0) { score += agePoints; reasons.push(`age ${Math.floor(ageDays)}d (+${agePoints})`); }
  }
  if (!issue.assignee) { score += 5; reasons.push("unassigned (+5)"); }
  const band = score >= 60 ? "P1" : score >= 35 ? "P2" : score >= 15 ? "P3" : "P4";
  return { score, band, reasons };
}

export function rankIssues(issues, now = Date.now()) {
  return issues
    .map((issue) => ({ id: issue.id, title: issue.title, ...scoreIssue(issue, now) }))
    .sort((a, b) => b.score - a.score || String(a.id).localeCompare(String(b.id)));
}
