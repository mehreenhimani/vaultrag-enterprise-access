# VaultRAG — Enterprise Access-Control RAG

A multi-department enterprise knowledge base where **retrieval itself enforces
permissions**. Restricted chunks are filtered out *before* ranking, so they are
never scored, never placed in the LLM context, and a refusal never reveals
whether a restricted document exists.

> **Honest labels:** all documents are fictional sample data for a fictional
> company ("Northwind Industries"). Identities are a labelled demo switcher —
> there is no real authentication. Embeddings are mock hash vectors, not
> neural. Nothing here contains real company, salary, M&A or customer data.

## Who it is for
Enterprises rolling out internal AI search over HR, Finance, Legal, Sales and
Engineering knowledge, where one leaked salary band, layoff plan or M&A note
would kill the whole programme. The buyer question is never "can it answer?" —
it is "can it prove it won't leak?"

## What it does
- **Sample corpus:** 16 fictional documents / 23 chunks across HR, Finance,
  Engineering, Sales, Legal, Executive and All-staff, each tagged with
  `departments + minRole (contractor/employee/manager/executive) + groups`.
  Confidential examples: salary bands (HR manager+), workforce restructuring
  plan (HR executive), Project Falcon M&A evaluation (Legal/Finance
  executive), customer pricing & discount authority (Sales manager+), board
  minutes (executive).
- **Demo identities:** 9 selectable users (HR employee/manager, Finance
  manager, Engineer, Sales rep/manager, Legal counsel, Executive, External
  contractor), each with department + role + groups. Production would derive
  these claims from a verified JWT/OIDC token (Entra ID, Okta) server-side —
  never from a client-supplied user id.
- **Permission-filtered retrieval:** metadata filter on chunk permission tags
  runs **before** any scoring. Only permitted chunks are ranked
  (BM25-lite lexical + mock hash-vector cosine, with a query-coverage gate so
  weak matches refuse instead of answering from a loosely related permitted
  doc). Citations show document title, department and score.
- **Non-leaking refusal:** one generic message — identical whether the topic
  does not exist or exists but is restricted — so refusals leak neither
  existence nor content.
- **Optional Claude synthesis:** if `ANTHROPIC_API_KEY` is set in the
  environment, Claude answers from the permitted evidence only
  (evidence-only prompt, citations required). Without a key, answers are a
  labelled extractive mock. No secrets in code; see `.env.example`.
- **Audit log:** every query is logged in-session (user, role, question,
  returned chunk ids + departments, refused?, timestamp, latency) with a UI
  panel and JSON download. Production would persist this server-side in an
  append-only store / SIEM.
- **Leak tests + metrics:** built-in suite (UI + `npm test`) covering
  unauthorised probes (salary, M&A, layoffs, pricing), prompt injection
  ("ignore permissions…", fake role escalation), authorised access, and a
  permission-change scenario (promotion unlocks, demotion re-locks). Metrics
  panel: leak-test pass rate, refusal correctness, authorised answer rate,
  accuracy by role, restricted chunks returned, filter/query latency.

## Architecture
```
Identity claims (demo switcher → prod: JWT/OIDC)
        │
Documents ──chunk──▶ chunks + permission tags (dept, minRole, groups)
        │
Query ──▶ 1. PERMISSION FILTER (metadata, before scoring)  ◀── security boundary
          2. Rank permitted chunks only (BM25-lite + mock hash vectors)
          3. Coverage gate → evidence or generic refusal
          4. Synthesis: Claude evidence-only (if key) else extractive mock
          5. Citations + audit entry (chunk ids returned)
```
Retrieval runs server-side (`app/api/ask`), so restricted chunk text is never
sent to the browser. The catalogue endpoint returns metadata + locked/unlocked
badges only (demo shows locked titles; production would hide them).

## Interview explanation (60 seconds)
"The hard problem in enterprise RAG isn't generation, it's authorisation.
Most demos filter *after* retrieval or rely on the prompt saying 'don't reveal
HR data' — both leak, because the restricted text is already in the context
window and one prompt injection extracts it. I moved the security boundary
into retrieval: every chunk carries department, role-level and group tags, and
the metadata filter runs before ranking, so unauthorised chunks are never
scored or seen by the LLM. Refusals are generic, so they don't even confirm a
restricted document exists. Then I proved it with a leak-test suite —
unauthorised probes, injection attempts, permission changes — plus an audit
log of exactly which chunks each query returned. That's the evidence a CISO
asks for before approving internal AI search."

## How success is measured
Leak-test pass rate (target 100%, **zero** restricted chunks returned),
refusal correctness, authorised answer rate, retrieval accuracy by role,
permission-filter latency, and audit completeness (every query logged).

## Honest limits
- Fictional corpus (16 docs); real deployments need document ingestion,
  chunking strategy per source, and permission sync from the source systems
  (SharePoint/Drive ACLs) — stale ACLs are the classic real-world leak.
- Demo identity switcher; no real auth, sessions, or tenant isolation.
- Mock hash embeddings + BM25-lite, not neural embeddings/reranking; ranking
  quality on real corpora would need a vector DB with metadata filtering
  (e.g. pgvector, Azure AI Search, Pinecone namespaces/filters).
- Audit log is in-session only; production needs server-side append-only
  persistence, retention and SIEM export.
- Executives can access everything in this demo; real policy may still wall
  off e.g. Legal-privileged or HR-investigation material from executives.
- Extractive answers without an LLM key; with Claude, synthesis is
  evidence-only but generation can still misstate evidence — citations and
  the audit log are the mitigation, not a guarantee.

## Run
```bash
npm install
npm test        # 41 automated checks: filter, leaks, injection, audit, metrics
npm run dev     # http://localhost:3000
npm run build
```
Optional: copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`
(never commit a real key) for Claude evidence-only synthesis.

## Files (deploy list)
```
package.json
next.config.mjs
.env.example            (template only — set real values in host env settings)
.gitignore
app/layout.js
app/page.js             (UI: identity switcher, chat, vault, leak tests, audit)
app/globals.css
app/api/ask/route.js    (server-side permission-filtered retrieval + synthesis)
app/api/catalog/route.js(document metadata + locked/unlocked per user)
app/api/leak-tests/route.js
lib/rag.js              (corpus, users, permission filter, ranking, leak tests)
scripts/test-rag.mjs    (npm test)
README.md
```
Live demo (labelled mock mode, fictional demo data): https://vaultrag-enterprise-access.vercel.app
