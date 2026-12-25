import type { Scenario } from "./types";

export const SEED_SCENARIOS: Scenario[] = [
  // Standup (6)
  {
    id: "standup-daily-status",
    category: "standup",
    level: "B1",
    title: "Daily Standup Status Update",
    promptText:
      "Give a concise update on what you finished yesterday, what you are shipping today, and any blocker waiting on another team.",
    targetConcepts: [
      {
        id: "yesterday",
        label: "Yesterday's outcome",
        aliases: ["yesterday", "finished", "merged", "completed", "shipped"],
        tip: "Open with one completed deliverable from yesterday.",
      },
      {
        id: "today",
        label: "Today's focus",
        aliases: ["today", "next", "working on", "deploy", "review"],
        tip: "Name one specific task you will finish or move forward today.",
      },
      {
        id: "blocker",
        label: "Blocker clarity",
        aliases: ["blocker", "blocked", "no blockers", "waiting", "unblock", "dependency"],
        tip: "State clearly whether you are blocked or have no blockers.",
      },
    ],
    modelAnswer:
      "Yesterday I merged the retry logic for failed webhook jobs. Today I will add integration tests and open the staging pull request. I have no blockers right now, though I need a quick schema review before noon.",
    sampleAnswer:
      "So, um, yesterday I was like basically working on the retry logic for the webhook jobs and I actually finished it and got it merged in the afternoon. Today I am kind of planning to write integration tests and maybe like open the pull request for staging if everything goes well, and you know, no blockers right now.",
    followUpQuestion: "What is the riskiest edge case you still need to test before staging?",
    sortOrder: 1,
  },
  {
    id: "standup-migration-delay",
    category: "standup",
    level: "B2",
    title: "Database Migration Delay",
    promptText:
      "A PostgreSQL index migration is taking longer than planned on staging. Explain the impact, your rollback safety plan, and the new ETA.",
    targetConcepts: [
      {
        id: "root-cause",
        label: "Cause or lock risk",
        aliases: ["lock", "concurrently", "backfill", "timeout", "table size", "row count"],
        tip: "Explain briefly why the migration slowed down or risked locking writes.",
      },
      {
        id: "rollback",
        label: "Rollback plan",
        aliases: ["rollback", "revert", "safe", "drop index", "fallback", "feature flag"],
        tip: "Describe how you keep production safe if the migration fails.",
      },
      {
        id: "eta",
        label: "Concrete ETA",
        aliases: ["eta", "hour", "hours", "tomorrow", "afternoon", "today", "minutes"],
        tip: "End with a realistic time window for the next update.",
      },
    ],
    modelAnswer:
      "The new index migration paused because we saw lock contention on the larger staging table. I switched it to CREATE INDEX CONCURRENTLY with a safe rollback script ready. It should finish within two hours, and I will post the benchmark result before standup closes.",
    sampleAnswer:
      "Actually the migration is running slow on staging because there was some lock wait on the big events table, um, so I changed it to build concurrently. If anything fails we can revert quickly with our rollback script. I think the new ETA is about two hours.",
    followUpQuestion: "How will you monitor lock duration before promoting this change to production?",
    sortOrder: 2,
  },
  {
    id: "standup-incident-handoff",
    category: "standup",
    level: "B2",
    title: "Production Incident Handoff",
    promptText:
      "Hand off an overnight API latency incident to the morning engineer in under 45 seconds.",
    targetConcepts: [
      {
        id: "impact",
        label: "User impact",
        aliases: ["impact", "latency", "500", "timeout", "error rate", "users", "affected"],
        tip: "Quantify which endpoints or users saw elevated latency or errors.",
      },
      {
        id: "mitigation",
        label: "Current mitigation",
        aliases: ["mitigation", "rolled back", "scaled", "rate limit", "stable", "recovered"],
        tip: "Say what stabilized the service overnight.",
      },
      {
        id: "owner",
        label: "Next action owner",
        aliases: ["next step", "postmortem", "follow up", "monitor", "root cause", "handoff"],
        tip: "Leave the next engineer with one clear investigation task.",
      },
    ],
    modelAnswer:
      "Around 2 AM the search endpoint hit a 4% error rate due to connection pool saturation. I rolled back the batch job change and traffic stabilized within ten minutes. Please watch p95 latency during peak hours and draft the root cause timeline for the postmortem.",
    sampleAnswer:
      "Last night around two AM, uh, the search endpoint had like high latency and about four percent errors because the database pool got saturated. I basically rolled back the latest batch change so things are stable now. For the next step, please monitor p95 latency and start the postmortem notes.",
    followUpQuestion: "What alert threshold would have caught this five minutes earlier?",
    sortOrder: 3,
  },
  {
    id: "standup-pr-feedback",
    category: "standup",
    level: "B1",
    title: "Responding to PR Review Feedback",
    promptText:
      "Explain how you addressed two critical pull request comments and why you deferred one refactor into a follow-up ticket.",
    targetConcepts: [
      {
        id: "addressed",
        label: "Fixed review items",
        aliases: ["fixed", "addressed", "updated", "validation", "test", "comment"],
        tip: "Confirm which review comments are resolved.",
      },
      {
        id: "scope",
        label: "Scope decision",
        aliases: ["deferred", "follow-up", "ticket", "scope", "separate", "pr"],
        tip: "Explain why one refactor belongs in a separate pull request.",
      },
      {
        id: "ready",
        label: "Re-review request",
        aliases: ["ready", "re-review", "review", "merge", "green", "ci"],
        tip: "Close by asking for a quick re-review once CI is green.",
      },
    ],
    modelAnswer:
      "I addressed the two comments on input validation and missing unit tests, and CI is green now. I deferred the helper refactor into a separate follow-up ticket to keep this diff small. The pull request is ready for your re-review whenever you have five minutes.",
    sampleAnswer:
      "I updated the PR to fix the validation check and added tests like you asked, and honestly CI is green now. I moved the bigger cleanup to a follow-up ticket so we do not blow up the scope of this PR. Could you re-review it today?",
    followUpQuestion: "Did the deferred refactor affect any public API contract?",
    sortOrder: 4,
  },
  {
    id: "standup-scope-change",
    category: "standup",
    level: "B2",
    title: "Mid-Sprint Scope Change",
    promptText:
      "A product manager asked for a new export feature mid-sprint. Explain what trade-off you recommend during standup.",
    targetConcepts: [
      {
        id: "tradeoff",
        label: "Explicit trade-off",
        aliases: ["trade-off", "tradeoff", "swap", "deprioritize", "delay", "capacity", "slip"],
        tip: "State clearly what work would move out if you add the new request.",
      },
      {
        id: "mvp",
        label: "Smaller MVP slice",
        aliases: ["mvp", "csv", "simple", "phase", "small", "first version", "slice"],
        tip: "Offer a smaller version that fits the sprint.",
      },
      {
        id: "decision",
        label: "Clear decision ask",
        aliases: ["confirm", "decide", "align", "priority", "sync", "after standup"],
        tip: "Ask the PM to confirm the priority right after standup.",
      },
    ],
    modelAnswer:
      "Adding the full PDF export today would push our billing webhook fix to next sprint. As a smaller first version, we can ship a plain CSV export in half a day. Let us confirm the priority right after standup so the sprint commitment stays clear.",
    sampleAnswer:
      "Um, so about the new export feature, if we add the full version now our billing fix will basically slip past Friday. We could do a small CSV slice instead to keep our capacity steady. Let us sync after standup to decide which one takes priority.",
    followUpQuestion: "Which customer deadline is driving the export request this week?",
    sortOrder: 5,
  },
  {
    id: "standup-demo-readiness",
    category: "standup",
    level: "B1",
    title: "Sprint Demo Readiness Check",
    promptText:
      "Tell the team what is ready for Friday's customer demo and what fallback you prepared for live dependencies.",
    targetConcepts: [
      {
        id: "demo-flow",
        label: "Ready demo flow",
        aliases: ["ready", "flow", "end-to-end", "walkthrough", "staging", "demo"],
        tip: "Highlight the main user flow verified on staging.",
      },
      {
        id: "seed",
        label: "Test data",
        aliases: ["seed", "data", "account", "sample", "fixture", "environment"],
        tip: "Mention whether realistic demo data is prepared.",
      },
      {
        id: "backup",
        label: "Backup plan",
        aliases: ["backup", "fallback", "recording", "offline", "local", "cache"],
        tip: "Share your plan if an external API slows down during the demo.",
      },
    ],
    modelAnswer:
      "The onboarding flow is tested end to end on staging with realistic seed data loaded. I also prepared a short backup recording in case the third-party webhook endpoint lags during the call. We are ready for Friday's walkthrough.",
    sampleAnswer:
      "The main demo flow works end to end on staging now and I loaded fresh seed data this morning. Just in case the external API is slow, you know, I recorded a backup video as a fallback. Everything looks ready for Friday.",
    followUpQuestion: "How long does the live walkthrough take from start to finish?",
    sortOrder: 6,
  },

  // HR Call (5)
  {
    id: "hr-60s-intro",
    category: "hr",
    level: "B1",
    title: "60-Second Engineering Introduction",
    promptText:
      "Tell me about yourself, your recent technical focus, and why you are looking at remote senior engineering roles right now.",
    targetConcepts: [
      {
        id: "experience",
        label: "Concrete background",
        aliases: ["years", "backend", "full-stack", "fullstack", "ai", "engineer", "built"],
        tip: "Summarize your core domain and recent production systems.",
      },
      {
        id: "impact",
        label: "Measurable impact",
        aliases: ["latency", "reduced", "shipped", "users", "reliability", "cost", "scale", "percent", "teams"],
        tip: "Include one concrete outcome from your recent work.",
      },
      {
        id: "motivation",
        label: "Next-role fit",
        aliases: ["looking for", "interested", "remote", "ownership", "product", "impact", "team"],
        tip: "Close with the kind of team and problem you want next.",
      },
    ],
    modelAnswer:
      "I am a full-stack and applied AI engineer with hands-on experience building TypeScript, Python, and PostgreSQL products. Recently I shipped retrieval pipelines that cut manual support triage time and improved answer accuracy. I am looking for a remote product team where I can own features from schema design through production release.",
    sampleAnswer:
      "Hi, um, I am a full-stack and AI engineer and I have built web apps with TypeScript, Python, and Postgres for the last few years. Most recently I shipped a RAG support tool that reduced manual review time for the team. Now I am looking for a remote team with strong ownership where I can ship reliable features.",
    followUpQuestion: "Which project from the last year are you most proud of, and why?",
    sortOrder: 7,
  },
  {
    id: "hr-ai-coding-transparency",
    category: "hr",
    level: "B2",
    title: "AI-Assisted Coding Transparency",
    promptText:
      "Our engineering team encourages AI coding tools, but expects strict accountability. How do you use AI assistants safely in production work?",
    targetConcepts: [
      {
        id: "workflow",
        label: "Where AI helps",
        aliases: ["boilerplate", "tests", "scaffolding", "draft", "explore", "refactor", "speed"],
        tip: "Be specific about which parts of your workflow use AI assistance.",
      },
      {
        id: "review",
        label: "Human verification",
        aliases: ["review", "verify", "read", "tests", "diff", "edge cases", "security", "lint"],
        tip: "Explain how you verify generated code before opening a PR.",
      },
      {
        id: "data-safety",
        label: "Privacy boundary",
        aliases: ["secrets", "pii", "data", "private", "credentials", "keys", "policy"],
        tip: "Mention keeping secrets and customer data out of prompts.",
      },
    ],
    modelAnswer:
      "I use AI assistants for scaffolding, test cases, and spotting alternative approaches quickly. I read every changed line, run automated tests and security checks, and verify edge cases myself before opening a pull request. I never paste customer data, credentials, or secrets into external prompts.",
    sampleAnswer:
      "Basically I use AI tools to draft boilerplate and unit tests faster, like a fast pair programmer. Then I actually review every diff line by line, check edge cases, and run all tests before pushing. And of course I never share secrets or customer PII with external models.",
    followUpQuestion: "Can you share an example where you rejected an AI-generated suggestion?",
    sortOrder: 8,
  },
  {
    id: "hr-remote-async",
    category: "hr",
    level: "B1",
    title: "Remote Async Collaboration Style",
    promptText:
      "How do you stay aligned with teammates across multiple time zones without relying on constant live meetings?",
    targetConcepts: [
      {
        id: "written",
        label: "Clear written updates",
        aliases: ["written", "docs", "pr", "rfc", "summary", "async", "slack", "linear"],
        tip: "Reference concise written specs, PR summaries, or daily check-ins.",
      },
      {
        id: "overlap",
        label: "Overlap hours",
        aliases: ["overlap", "timezone", "time zone", "utc", "morning", "afternoon", "hours"],
        tip: "Mention how you protect shared overlap hours for complex decisions.",
      },
      {
        id: "escalate",
        label: "Escalation rule",
        aliases: ["call", "pair", "blocker", "unblock", "video", "escalate", "decide"],
        tip: "Say when you switch from async text to a quick 15-minute call.",
      },
    ],
    modelAnswer:
      "I default to concise written updates in pull requests and short design notes so teammates can respond asynchronously. I reserve our daily overlap hours for architecture decisions or pair debugging. If a thread goes back and forth three times without resolution, I suggest a quick fifteen-minute call.",
    sampleAnswer:
      "I try to write clear async updates in pull requests and short docs so nobody has to wait for a meeting. During our timezone overlap hours I focus on reviews and tricky decisions. If something stays blocked after a few messages, I just hop on a quick call to unblock it.",
    followUpQuestion: "What makes an async handoff note truly helpful to you?",
    sortOrder: 9,
  },
  {
    id: "hr-disagree-pm",
    category: "hr",
    level: "B2",
    title: "Disagreeing Constructively With a PM",
    promptText:
      "Describe a moment when you disagreed with a product requirement or deadline and how you reached a practical outcome.",
    targetConcepts: [
      {
        id: "listen",
        label: "Understand the goal",
        aliases: ["goal", "why", "user", "problem", "understand", "asked", "listen"],
        tip: "Show that you first understood the business problem behind the request.",
      },
      {
        id: "evidence",
        label: "Data or risk evidence",
        aliases: ["risk", "data", "estimate", "cost", "latency", "security", "metric"],
        tip: "Frame your concern with concrete engineering risk or effort.",
      },
      {
        id: "compromise",
        label: "Constructive option",
        aliases: ["option", "alternative", "mvp", "phase", "agreed", "shipped", "compromise"],
        tip: "End with the phased solution you both agreed on.",
      },
    ],
    modelAnswer:
      "A PM asked to launch real-time multi-tenant search in one week, which risked missing access-control edge cases. I asked about the core customer need first, then showed the security risks and realistic effort. We agreed to ship scoped single-tenant search first and add cross-workspace rules in week two.",
    sampleAnswer:
      "Once a PM wanted a big feature shipped in one week, and honestly I thought the permissions model needed more time. I asked about the user goal first, shared the concrete security risk, and proposed a smaller phase one release. We agreed on that plan and shipped safely without slipping.",
    followUpQuestion: "What would you handle differently if that situation came up again?",
    sortOrder: 10,
  },
  {
    id: "hr-compensation-framing",
    category: "hr",
    level: "B2",
    title: "Role Motivation & Compensation Framing",
    promptText:
      "What excites you about this role, and how do you prefer to discuss compensation expectations at this stage?",
    targetConcepts: [
      {
        id: "role-fit",
        label: "Specific role fit",
        aliases: ["problem", "product", "architecture", "ai", "scale", "ownership", "team"],
        tip: "Tie your interest to the product problem rather than generic praise.",
      },
      {
        id: "range",
        label: "Band or range framing",
        aliases: ["range", "band", "budget", "market", "compensation", "package", "scope"],
        tip: "Anchor the talk around the role scope and budgeted band.",
      },
      {
        id: "openness",
        label: "Flexible close",
        aliases: ["flexible", "equity", "contract", "total", "learn more", "scope"],
        tip: "Stay collaborative while learning full responsibilities and benefits.",
      },
    ],
    modelAnswer:
      "I am drawn to this role because it blends applied AI workflows with reliable Postgres engineering in a small product team. For compensation, I usually look at the budgeted band alongside total scope and contract structure. If you can share the range for this level, I can confirm quickly whether we are aligned.",
    sampleAnswer:
      "I like this role because it focuses on practical AI features and solid backend architecture with real ownership. On compensation, I prefer to check the role's budgeted range once we align on scope and responsibilities. Could you share the band you have set for this position?",
    followUpQuestion: "What contract setup works best for your location and notice period?",
    sortOrder: 11,
  },

  // CTO RAG & SQL (7)
  {
    id: "cto-hybrid-rag",
    category: "cto",
    level: "B2",
    title: "Hybrid RAG with pgvector & BM25/RRF",
    promptText:
      "Our users search both natural questions and exact invoice IDs or SQL error codes. How would you design hybrid retrieval in PostgreSQL?",
    targetConcepts: [
      {
        id: "dense",
        label: "Vector search (pgvector)",
        aliases: ["pgvector", "vector", "embedding", "hnsw", "cosine", "semantic"],
        tip: "Explain using dense embeddings in pgvector for semantic meaning.",
      },
      {
        id: "lexical",
        label: "Full-text / BM25",
        aliases: ["full-text", "full text", "tsvector", "bm25", "lexical", "keyword", "exact"],
        tip: "Pair vector search with Postgres tsvector or BM25 for exact IDs and codes.",
      },
      {
        id: "rrf",
        label: "Rank fusion (RRF)",
        aliases: ["rrf", "reciprocal rank fusion", "fusion", "merge", "rerank", "reranker"],
        tip: "Mention combining ranked lists with Reciprocal Rank Fusion before optional reranking.",
      },
    ],
    modelAnswer:
      "I combine semantic pgvector search with Postgres tsvector full-text search so exact IDs and error codes are never missed. I merge both candidate lists using Reciprocal Rank Fusion because it needs no fragile score normalization. On top of the merged candidates, an optional cross-encoder reranker improves top-five precision.",
    sampleAnswer:
      "So for that problem I would basically combine pgvector for semantic queries with Postgres tsvector full-text search for exact invoice IDs and error codes. Then I merge both ranked lists with RRF, reciprocal rank fusion, and optionally run a reranker on the top candidates so the answer stays accurate.",
    followUpQuestion: "How would you choose the k constant in RRF and measure whether reranking is worth its latency?",
    sortOrder: 12,
  },
  {
    id: "cto-sql-vs-vector",
    category: "cto",
    level: "B2",
    title: "When SQL Beats Vector Search",
    promptText:
      "A stakeholder wants to embed every database row into a vector store for analytics questions like 'total revenue by region last quarter'. How do you push back?",
    targetConcepts: [
      {
        id: "deterministic",
        label: "Exact aggregation",
        aliases: ["sql", "aggregation", "sum", "count", "exact", "deterministic", "group by"],
        tip: "Point out that aggregations like SUM and COUNT require deterministic SQL.",
      },
      {
        id: "hallucination",
        label: "Avoid approximate errors",
        aliases: ["approximate", "hallucinate", "hallucination", "wrong", "missing rows", "top-k"],
        tip: "Explain why top-k vector retrieval silently drops rows from sums.",
      },
      {
        id: "routing",
        label: "Query routing or hybrid",
        aliases: ["route", "router", "tool", "text-to-sql", "schema", "filter", "metadata"],
        tip: "Recommend routing structured queries to parameterized SQL and prose questions to RAG.",
      },
    ],
    modelAnswer:
      "Vector search only returns top-k similar chunks, so it cannot safely compute sums or counts across a table. For revenue by region, deterministic SQL with GROUP BY is faster, cheaper, and exact. I would route structured metrics to safe read-only SQL tools and keep vector search for unstructured notes.",
    sampleAnswer:
      "I would explain that vector search returns approximate top-k rows, so sums and counts can silently drop records. Revenue by region belongs in deterministic SQL with exact filtering and GROUP BY. We can route analytics questions to parameterized SQL and use vectors only for free-text documents.",
    followUpQuestion: "How do you keep an LLM-generated SQL tool safe from cross-tenant data leaks?",
    sortOrder: 13,
  },
  {
    id: "cto-chunking-metadata",
    category: "cto",
    level: "B2",
    title: "Chunking & Metadata Filtering Strategy",
    promptText:
      "Multi-tenant policy PDFs are returning outdated clauses from the wrong department. How do you fix chunking and filtering?",
    targetConcepts: [
      {
        id: "structure",
        label: "Structure-aware chunking",
        aliases: ["chunk", "chunking", "heading", "section", "overlap", "parent", "breadcrumb"],
        tip: "Split along document headings and keep small overlap or parent context.",
      },
      {
        id: "metadata",
        label: "Mandatory metadata filters",
        aliases: ["metadata", "tenant", "filter", "department", "version", "effective", "rls"],
        tip: "Filter by tenant ID, department, and active version before similarity ranking.",
      },
      {
        id: "freshness",
        label: "Version / lifecycle control",
        aliases: ["outdated", "deprecated", "tombstone", "date", "delete", "re-index", "reindex"],
        tip: "Mark superseded documents inactive atomically during re-ingestion.",
      },
    ],
    modelAnswer:
      "I split documents by heading boundaries instead of fixed character counts and prepend the section breadcrumb to each chunk. At query time, I apply strict tenant, department, and active-version metadata filters before vector ranking. When a new policy arrives, I retire the old version atomically so outdated clauses stop appearing.",
    sampleAnswer:
      "First I would switch to heading-based chunking with short overlap so clauses stay complete. Then I enforce tenant and department metadata filters right in Postgres before the vector search runs. Also we mark older policy versions inactive during ingestion so outdated text cannot leak into answers.",
    followUpQuestion: "How does HNSW iterative scan help when strict metadata filters remove 95% of rows?",
    sortOrder: 14,
  },
  {
    id: "cto-retrieval-evals",
    category: "cto",
    level: "C1",
    title: "Evaluating Retrieval with Recall@K & MRR",
    promptText:
      "Before changing embedding models or prompts, how do you prove the new RAG pipeline is measurably better?",
    targetConcepts: [
      {
        id: "golden",
        label: "Golden test set",
        aliases: ["golden", "dataset", "eval", "benchmark", "labeled", "ground truth", "queries"],
        tip: "Start with a curated set of real user queries and expected source passages.",
      },
      {
        id: "metrics",
        label: "Retrieval metrics",
        aliases: ["recall", "mrr", "ndcg", "precision", "top-k", "latency"],
        tip: "Measure retrieval quality directly with Recall@K, MRR, or NDCG@K.",
      },
      {
        id: "separation",
        label: "Decouple retrieval & generation",
        aliases: ["separate", "generation", "citation", "faithfulness", "regression", "ci"],
        tip: "Evaluate retrieval separately from LLM generation so failures are easy to diagnose.",
      },
    ],
    modelAnswer:
      "I build a small golden dataset from real queries mapped to their expected source documents. I evaluate retrieval separately using Recall@K, MRR, and latency so we can isolate ranking regressions from prompt changes. Only after retrieval improves do I run faithfulness and citation checks on the final generated answer.",
    sampleAnswer:
      "Before touching models I create a golden set of real queries with known source chunks. I track Recall at K and MRR separately from the LLM prompt, because if retrieval misses the passage the model cannot guess it safely. Then I run the suite in CI to catch regressions early.",
    followUpQuestion: "How many labeled queries do you think is enough to start a reliable CI regression gate?",
    sortOrder: 15,
  },
  {
    id: "cto-prompt-injection",
    category: "cto",
    level: "C1",
    title: "Prompt Injection & Tool-Call Guardrails",
    promptText:
      "An internal support agent reads untrusted customer emails and can trigger refund tools. How do you defend against prompt injection?",
    targetConcepts: [
      {
        id: "trust-boundary",
        label: "Untrusted data separation",
        aliases: ["untrusted", "data", "delimiter", "instruction", "separate", "sanitize"],
        tip: "Treat retrieved emails as untrusted data rather than executable instructions.",
      },
      {
        id: "least-privilege",
        label: "Least privilege & validation",
        aliases: ["least privilege", "allowlist", "schema", "zod", "policy", "cap", "limit"],
        tip: "Enforce deterministic parameter limits and allowlists outside the LLM.",
      },
      {
        id: "hitl",
        label: "Human approval gate",
        aliases: ["human", "approval", "hitl", "interrupt", "confirm", "review", "threshold"],
        tip: "Pause sensitive actions like refunds above a threshold for human sign-off.",
      },
    ],
    modelAnswer:
      "I treat every email body as untrusted data and never rely on system prompts alone for security. Tool calls pass through strict schema validation, allowlists, and deterministic spending limits enforced on the server. Any refund above our risk threshold pauses for explicit human approval before executing.",
    sampleAnswer:
      "System prompts alone cannot stop prompt injection, so I validate every tool call deterministically on the backend with strict schemas and allowlists. Customer emails are treated as untrusted input. High-value refunds always pause behind a human-in-the-loop approval gate before money moves.",
    followUpQuestion: "How would you log attempted tool-policy violations for security review?",
    sortOrder: 16,
  },
  {
    id: "cto-n8n-security",
    category: "cto",
    level: "B2",
    title: "n8n Workflow Security & Webhook HMAC",
    promptText:
      "Our automation team connects external SaaS webhooks to internal APIs using n8n. What security checks do you enforce before production?",
    targetConcepts: [
      {
        id: "hmac",
        label: "HMAC signature verification",
        aliases: ["hmac", "signature", "secret", "verify", "timestamp", "replay"],
        tip: "Verify webhook HMAC signatures and reject stale timestamps against replay attacks.",
      },
      {
        id: "ssrf",
        label: "SSRF / URL allowlist",
        aliases: ["ssrf", "allowlist", "private ip", "outbound", "url", "domain", "metadata"],
        tip: "Restrict outbound HTTP nodes to approved domains and block private IP ranges.",
      },
      {
        id: "secrets",
        label: "Credential hygiene",
        aliases: ["credential", "vault", "env", "hardcode", "secret", "idempotency", "retry"],
        tip: "Store keys in encrypted credential vaults and handle webhook retries idempotently.",
      },
    ],
    modelAnswer:
      "Every incoming webhook must verify an HMAC signature and check the timestamp to block forged or replayed payloads. Outbound HTTP steps run against an explicit domain allowlist to prevent SSRF into internal networks. API credentials stay in the vault, and mutating endpoints enforce idempotency keys for safe retries.",
    sampleAnswer:
      "First we verify HMAC signatures and timestamps on every incoming webhook so nobody can spoof requests. Next we restrict outbound URLs to an allowlist to block SSRF attacks against private IPs. Finally we keep secrets out of workflow JSON and make retries safe with idempotency keys.",
    followUpQuestion: "How do you handle dead-letter payloads when a downstream CRM stays down for an hour?",
    sortOrder: 17,
  },
  {
    id: "cto-langgraph-hitl",
    category: "cto",
    level: "C1",
    title: "LangGraph Checkpointing & Human-in-the-Loop",
    promptText:
      "Why would you choose a stateful graph runtime with Postgres checkpointing over a simple prompt chain for enterprise escalations?",
    targetConcepts: [
      {
        id: "state",
        label: "Durable state persistence",
        aliases: ["checkpoint", "checkpointing", "postgres", "durable", "resume", "state", "crash"],
        tip: "Highlight surviving restarts and pausing workflows for hours without losing context.",
      },
      {
        id: "hitl",
        label: "Interrupt & approval",
        aliases: ["interrupt", "human", "approval", "review", "pause", "hitl", "escalate"],
        tip: "Explain pausing graph execution before risky side effects until a reviewer responds.",
      },
      {
        id: "audit",
        label: "Traceability & replay",
        aliases: ["audit", "replay", "trace", "debug", "fork", "deterministic", "thread"],
        tip: "Mention inspecting or replaying exact state transitions when debugging failures.",
      },
    ],
    modelAnswer:
      "A simple prompt chain breaks if a request crashes or needs to wait hours for manager review. Postgres checkpointing persists every state transition so the graph can pause at an interrupt gate and resume safely after human approval. It also gives us an audit trail to inspect or replay any escalation thread.",
    sampleAnswer:
      "Prompt chains cannot wait hours for human approval without risking lost state. With Postgres checkpointing, the graph saves every step so it can interrupt for human review and resume cleanly after a restart. That durable history also lets us trace and replay failures reliably.",
    followUpQuestion: "How do you keep checkpoint payloads small when workflows process large documents?",
    sortOrder: 18,
  },

  // Small Talk (4)
  {
    id: "smalltalk-monday-checkin",
    category: "small_talk",
    level: "B1",
    title: "Monday Morning Weekend Check-In",
    promptText:
      "Start a friendly 30-second Monday call check-in with an international teammate and transition smoothly into the meeting agenda.",
    targetConcepts: [
      {
        id: "greeting",
        label: "Warm natural opener",
        aliases: ["weekend", "morning", "how was", "good to see", "doing well", "hope"],
        tip: "Keep the opener short, warm, and conversational.",
      },
      {
        id: "share",
        label: "Brief personal note",
        aliases: ["relaxed", "hike", "family", "coffee", "quiet", "recharged", "rest"],
        tip: "Share one light detail so the call feels human.",
      },
      {
        id: "bridge",
        label: "Agenda transition",
        aliases: ["ready", "jump in", "agenda", "start", "shall we", "screen", "topics"],
        tip: "Bridge politely to the work agenda without sounding abrupt.",
      },
    ],
    modelAnswer:
      "Morning! How was your weekend? Mine was pretty quiet, I took a long walk on Sunday and caught up on reading. Ready to jump into the sprint agenda whenever you are.",
    sampleAnswer:
      "Hey, good morning, how was your weekend? Mine was nice and quiet, I recharged a bit with coffee and a long walk. Whenever you are ready, shall we jump into today's agenda?",
    followUpQuestion: "How do you keep small talk comfortable when everyone joins on mute?",
    sortOrder: 19,
  },
  {
    id: "smalltalk-timezone-rhythm",
    category: "small_talk",
    level: "B1",
    title: "Explaining Your Timezone & Working Rhythm",
    promptText:
      "A new teammate in San Francisco asks about your timezone and the best hours to message or pair with you.",
    targetConcepts: [
      {
        id: "zone",
        label: "Clear timezone anchor",
        aliases: ["utc", "eet", "cet", "time zone", "timezone", "ahead", "behind", "europe"],
        tip: "Give both your zone and the offset in hours for easy mental math.",
      },
      {
        id: "window",
        label: "Best overlap window",
        aliases: ["morning", "afternoon", "overlap", "pair", "call", "hours", "window"],
        tip: "Name the exact window that works well for live pairing.",
      },
      {
        id: "async-ok",
        label: "Async comfort",
        aliases: ["async", "ping", "anytime", "slack", "next morning", "mute", "notifications"],
        tip: "Reassure them that messaging anytime async is totally fine.",
      },
    ],
    modelAnswer:
      "I am in Eastern Europe, usually ten hours ahead of San Francisco depending on daylight savings. Our best overlap for live pairing is your early morning and my late afternoon. Feel free to message me anytime asynchronously, and I will pick it up first thing in my morning.",
    sampleAnswer:
      "I am based in Eastern Europe, so we are around ten hours apart. My late afternoon lines up nicely with your morning for quick calls or pairing. Outside that window, just ping me async on Slack anytime and I will reply first thing.",
    followUpQuestion: "Do you adjust your calendar during daylight saving time transitions?",
    sortOrder: 20,
  },
  {
    id: "smalltalk-call-icebreaker",
    category: "small_talk",
    level: "B1",
    title: "Icebreaker Before an Architecture Review",
    promptText:
      "You join a client architecture call two minutes early with the CTO. Keep the conversation natural and confident before others arrive.",
    targetConcepts: [
      {
        id: "audio-check",
        label: "Smooth greeting",
        aliases: ["hi", "hello", "great to meet", "hear me", "week", "going"],
        tip: "Greet warmly and verify audio naturally if needed.",
      },
      {
        id: "context",
        label: "Light relevant topic",
        aliases: ["release", "launch", "doc", "notes", "looking forward", "walkthrough"],
        tip: "Mention something relevant like the doc you skimmed ahead of time.",
      },
      {
        id: "polite",
        label: "Wait smoothly",
        aliases: ["minute", "wait", "others", "join", "start", "ready"],
        tip: "Offer to give others a minute or start sharing context.",
      },
    ],
    modelAnswer:
      "Hi, great to meet you! Can you hear me clearly? I read through your architecture notes earlier and really liked the rollout plan. Happy to give the rest of the team a minute before we start.",
    sampleAnswer:
      "Hi, great to finally meet you, can you hear me okay? I looked over the architecture doc this morning so I am looking forward to the walkthrough. We can give the others a minute to join before diving in.",
    followUpQuestion: "What is one quick question you could ask the CTO to set a collaborative tone?",
    sortOrder: 21,
  },
  {
    id: "smalltalk-wrap-up",
    category: "small_talk",
    level: "B1",
    title: "Wrapping Up & Confirming Next Steps",
    promptText:
      "Close a 30-minute technical call cleanly by summarizing decisions, owners, and the next follow-up date.",
    targetConcepts: [
      {
        id: "summary",
        label: "Brief recap",
        aliases: ["recap", "summary", "agreed", "decision", "plan", "main"],
        tip: "Restate the key decision in one short sentence.",
      },
      {
        id: "owners",
        label: "Owner & timeline",
        aliases: ["i will", "send", "share", "thursday", "tomorrow", "friday", "follow-up"],
        tip: "Name who sends the written summary and when.",
      },
      {
        id: "close",
        label: "Warm close",
        aliases: ["thanks", "thank you", "appreciate", "rest of your day", "talk soon", "bye"],
        tip: "Close warmly without trailing off.",
      },
    ],
    modelAnswer:
      "Thanks for the clear discussion today. To recap, we agreed to start with hybrid search on staging and defer reranking until we gather baseline metrics. I will share the written summary and ticket links by tomorrow afternoon, so have a great rest of your day.",
    sampleAnswer:
      "Thank you both for your time today. Just to recap, we will test hybrid search on staging first and review metrics next Thursday. I will drop the summary notes in the channel tomorrow morning. Have a great rest of your day!",
    followUpQuestion: "Where do you post written call notes so nobody misses them?",
    sortOrder: 22,
  },
];

export function getScenarioById(id: string): Scenario | undefined {
  return SEED_SCENARIOS.find((item) => item.id === id);
}
