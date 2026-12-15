import { scoreIssue } from "../src/triage.js";
const NOW = Date.parse("2026-12-15T00:00:00Z");
const old = "2026-11-01T00:00:00Z";
// 24 labelled scenarios written for validation. This is a scenario set, not real queue data.
const cases = [
 ["Outage: checkout unavailable", "P1", {labels:["incident"], assignee:"x"}],
 ["App crash for all users on launch", "P1", {}],
 ["Urgent blocker, deadline today for release", "P1", {}],
 ["Security breach in login", "P1", {assignee:"x"}],
 ["Data loss after save", "P1", {labels:["bug"], assignee:"x"}],
 ["Customer reports broken export, deadline next week", "P2", {assignee:"x"}],
 ["Blocked integration with vendor", "P2", {}],
 ["Crash on save for one account", "P2", {labels:["bug"], assignee:"x"}],
 ["Urgent customer error in billing", "P2", {assignee:"x"}],
 ["Blocked migration task", "P3", {assignee:"x"}],
 ["Error in admin report", "P3", {assignee:"x"}],
 ["Customer asks for clearer invoice wording", "P4", {assignee:"x"}],
 ["Investigate slow dashboard", "P3", {createdAt:old}],
 ["Enhancement: saved filters", "P4", {labels:["enhancement"], assignee:"x"}],
 ["Wishlist: dark mode themes", "P4", {createdAt:old}],
 ["Nice to have keyboard shortcuts", "P4", {createdAt:old}],
 ["Typo in footer", "P4", {labels:["docs"], assignee:"x"}],
 ["Cosmetic spacing on settings page", "P4", {createdAt:old, assignee:"x"}],
 ["Hello", "P4", {}],
 ["Update onboarding docs", "P4", {labels:["docs"], assignee:"x"}],
 ["Failure in nightly import", "P3", {assignee:"x"}],
 ["Client deadline for proposal draft", "P4", {assignee:"x"}],
 ["Urgent typo on pricing page", "P4", {assignee:"x"}],
 ["Everyone sees unavailable search", "P1", {assignee:"x"}],
];
let exact=0, within=0;
const bandNo={P1:1,P2:2,P3:3,P4:4};
for (const [title, expected, extra] of cases) {
  const r=scoreIssue({title,...extra},NOW);
  const ok=r.band===expected; if(ok)exact++;
  if(Math.abs(bandNo[r.band]-bandNo[expected])<=1)within++;
  console.log(`${ok?"ok  ":"MISS"} expected ${expected} got ${r.band} score ${r.score}  ${title}`);
}
console.log(`\n${exact}/${cases.length} exact band, ${within}/${cases.length} within one band`);
