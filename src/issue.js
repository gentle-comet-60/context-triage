// Maps a Jira REST issue payload to the scoring core's input shape.
// Pure functions, unit-tested locally; no Forge imports here.

export function adfToText(node) {
  if (!node || typeof node !== "object") return "";
  if (typeof node.text === "string") return node.text;
  const children = Array.isArray(node.content) ? node.content : [];
  const parts = children.map(adfToText).filter(Boolean);
  return parts.join(" ");
}

export function mapIssue(payload) {
  const fields = payload?.fields ?? {};
  return {
    id: payload?.key ?? payload?.id ?? "unknown",
    title: fields.summary ?? "(no summary)",
    body: adfToText(fields.description),
    labels: Array.isArray(fields.labels) ? fields.labels : [],
    createdAt: fields.created ?? null,
    assignee: fields.assignee?.displayName ?? null,
  };
}
