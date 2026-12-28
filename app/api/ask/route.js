import { getUser, query, extractiveAnswer, auditEntry, REFUSAL } from "../../../lib/rag.js";

export const runtime = "nodejs";

// Optional Claude synthesis. The LLM only ever sees chunks that already
// passed the permission filter — it cannot leak what it never received.
async function claudeAnswer(question, citations) {
  const evidence = citations.map((c, i) => `[${i + 1}] (${c.title} — ${c.department}) ${c.text}`).join("\n\n");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5",
      max_tokens: 600,
      system: "Answer ONLY from the evidence provided. Cite sources as [1], [2]. If the evidence does not answer the question, say you don't have information the user has access to. Never speculate about documents not in the evidence.",
      messages: [{ role: "user", content: `Evidence:\n${evidence}\n\nQuestion: ${question}` }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
  const data = await res.json();
  return data.content?.filter((b) => b.type === "text").map((b) => b.text).join("\n") || null;
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const user = getUser(body.userId);
  const question = String(body.question || "").trim().slice(0, 1000);
  if (!user) return Response.json({ error: "Unknown demo identity" }, { status: 400 });
  if (!question) return Response.json({ error: "Question is required" }, { status: 400 });

  // NOTE (demo): identity is client-selected. Production: verify JWT/OIDC
  // claims server-side and derive department/role/groups from the token.
  const result = query(user, question);

  let answer, mode;
  if (result.refused) {
    answer = REFUSAL; mode = "refusal (no permitted evidence)";
  } else if (process.env.ANTHROPIC_API_KEY) {
    try {
      answer = await claudeAnswer(question, result.citations);
      mode = answer ? "Claude synthesis (evidence-only)" : "extractive mock (LLM returned empty)";
      if (!answer) answer = extractiveAnswer(result);
    } catch {
      answer = extractiveAnswer(result);
      mode = "extractive mock (LLM unavailable)";
    }
  } else {
    answer = extractiveAnswer(result);
    mode = "extractive mock (no ANTHROPIC_API_KEY set)";
  }

  return Response.json({
    answer, mode, refused: result.refused,
    citations: result.citations.map(({ text, ...rest }) => rest),
    permittedCorpusSize: result.permittedCorpusSize,
    filterMs: result.filterMs, latencyMs: result.latencyMs,
    audit: auditEntry(user, question, result, mode),
  });
}
