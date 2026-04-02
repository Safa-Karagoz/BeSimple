# AI Judge

A web application for automatically quality-checking human annotations using LLM-powered judges. Upload annotated data, define evaluation rubrics, assign judges to questions, execute evaluations via real LLM API calls, and analyze results with filterable views and pass-rate analytics.

## Quick Start

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com) project 
- API keys for at least 2 LLM providers 
- `psql` CLI ([install](https://www.postgresql.org/download/) or `brew install libpq && brew link --force libpq`)

### Setup

1. **Clone and install**
   ```bash
   cd site
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Fill in your keys in `site/.env`:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Dashboard > Settings > API
   - `SUPABASE_SERVICE_ROLE_KEY` — same page, service role key
   - `DATABASE_URL` — Dashboard > Settings > Database > Connection string (pooler URL works)
   - `OPENAI_API_KEY` — from [OpenAI](https://platform.openai.com/api-keys)
   - `ANTHROPIC_API_KEY` — from [Anthropic](https://console.anthropic.com/)
   - `GOOGLE_API_KEY` (optional) — from [Google AI Studio](https://aistudio.google.com/apikey)

3. **Run database migrations**
   ```bash
   ./supabase/setup.sh
   ```
   This creates all 7 tables, indexes, triggers, the ingestion RPC, and row-level security policies. 


### End-to-end flow

1. Upload a JSON file on the dashboard
2. Navigate to Judges tab → create judges with rubrics
3. Go to a queue → assign judges to question templates
4. Click "Run AI Judges" 
5. View Results → filter by judge, question, verdict → export CSV

---

## Tech Stack

Next.js 16 (Pages Router), React 19, TypeScript, Supabase (PostgreSQL), Vercel AI SDK, React Query, Zod, Tailwind CSS 4, Headless UI, Lucide, Recharts, p-limit

---

## Architecture

### Repository structure

```
BeSimple/
  site/                     # Next.js application
    src/
      pages/                # Pages + API routes
      lib/                  # All business logic
        ingestion/          # JSON upload, Zod validation, Supabase RPC
        queues/             # Queue listing and detail
        judges/             # Judge CRUD
        assignments/        # Judge-to-template assignment
        evaluations/        # Run execution, result querying
        llm/                # Unified LLM inference (callJudge)
        utils/              # DB client, env manager, formatters, constants
        types.ts            # Single source of truth for domain types
      components/           # React components organized by route
        shared/             # NavHeader, ConfirmDialog
        queues/             # Queue-specific components
        judges/             # Judge-specific components
      styles/               # Tailwind theme + global CSS
  supabase/
    migrations/             # SQL schema (001_schema.sql)
    setup.sh                # Database setup script
```

### Key patterns

- **Service layer separation** — all business logic lives in `lib/`. API routes are thin wrappers: validate input, delegate to service, format response.

---

## Schema Design

7 tables in dependency order: `queues` → `submissions` → `questions` → `judges` → `judge_assignments` → `evaluation_runs` → `evaluations`.

### Key decisions

**Normalized questions** — extracted from submission JSON into their own table. Enables direct SQL filtering on the results page (`WHERE template_id = ?`) instead of jsonb extraction. The alternative would be fragile and slow.

**Denormalized `queue_id` on questions** — eliminates a join through submissions on the evaluation run query path. Staleness risk is zero because questions are immutable after ingestion.

**Natural keys for queues and submissions** — uses the `queueId` and `id` from the uploaded JSON directly as primary keys. Upserts on upload — uploading the same file twice produces identical state with no duplicates.

**Nullable verdict on evaluations** — a failed API call (timeout, rate limit, bad key) produces `verdict = NULL` + `error = 'message'`. This separates infrastructure failures from genuine inconclusives (`verdict = 'inconclusive'`, `error = NULL`). Pass rate denominator automatically excludes NULLs via `COUNT(verdict)`, so infrastructure errors never deflate the metric.

**Soft-delete judges** — `is_active` flag instead of deletion. Deactivated judges remain visible on past evaluations but are excluded from new assignments and runs.

**Atomic ingestion via RPC** — `ingest_submissions(payload jsonb)` upserts queues, submissions, and questions in a single transaction. Partial data is impossible — if any step fails, the entire upload rolls back.

---

## LLM Integration

### Provider abstraction

Single `callJudge()` function using Vercel AI SDK's `generateObject()`:

```typescript
const result = await generateObject({
  model: getModel(judge),  // dispatches to OpenAI/Anthropic/Google
  system: judge.systemPrompt,
  prompt: questionText + answer,
  schema: verdictSchema,   // Zod: { verdict: enum, reasoning: string }
});
```

**Why AI SDK over direct SDKs?** The alternative requires three separate implementations with provider-specific structured output boilerplate. The AI SDK gives us guaranteed typed output via Zod with zero provider-specific code.

### Evaluation engine

- **Fire-and-forget execution** — `POST /api/queues/:id/runs` creates the run row and returns immediately. Execution continues in the background.
- **Concurrency control** — `p-limit(5)` caps concurrent LLM calls. Conservative but safe across all providers.
- **Per-evaluation error handling** — individual failures don't abort the batch. Each failed call is recorded with the error message. The run continues.
- **Cancellation** — workers check `run.status` before each LLM call. Cancel requests set status to `'cancelled'`; in-flight calls complete but no new ones start.
- **Progress polling** — frontend polls every 1s for counter updates. ETA estimated from running average of elapsed time per evaluation.

---

## Key Trade-offs

| Decision | Trade-off | Why |
|----------|-----------|-----|
| Client-side result filtering | Doesn't scale past ~10k rows | Instant reactive filtering for take-home scale. Production: server-side pagination + `@tanstack/react-virtual` |
| No `question_templates` table | `template_id` on assignments has no FK | Adds a join to every query for minimal benefit at this scale. Production: normalize |
| No `submission_id` on evaluations | Requires join through questions | Keeps schema normalized. One extra join is fine for hundreds of rows. Production: denormalize |
| Global p-limit(5) | Doesn't maximize per-provider throughput | Simpler than per-provider pools. Production: separate rate limiters per provider |
| Counter update per evaluation | Minor race with concurrent workers | Counters are eventually correct at finalization. Mid-run progress is approximate. Production: compute on read |
| No auth/RBAC | Single-user only | Not in scope. Production: Supabase Auth + RLS policies per user |
| Natural keys from JSON | Trusts input IDs to be unique | Reasonable given data comes from BeSimple. Upsert handles collisions gracefully |

---

## What I'd Do With More Time

- **Integration tests** for the ingestion RPC using Supabase's test helpers — verify upsert behavior with conflicting data, schema edge cases, and the grading file's actual structure
- **Server-side pagination + filtering** for the results page via Supabase query params, with `@tanstack/react-virtual` for rendering large result sets
- **Per-provider rate limiting** — separate p-limit pools with configurable limits 
- **File attachment forwarding** — the JSON spec doesn't include file references, so there's no data to forward currently. In production, submissions would include file URLs (images, PDFs, screenshots) that annotators viewed while answering. These would be passed as multimodal content parts to providers that support it. The Vercel AI SDK supports this natively via `messages` with image/file parts — the infrastructure is ready, just needs a file storage layer and UI for managing attachments per submission.
- **Supabase Realtime** — replace polling with WebSocket subscriptions for live progress updates

---

## Bonus Features

Beyond the core requirements:

- **Pass-rate-by-judge chart** — stacked horizontal bar chart showing verdict distribution per judge. Reactive to filters.
- **Run history** — timeline on queue page with verdict breakdowns.
- **Global results page** — `/results` tab showing all evaluation runs across all queues.
- **Run cancellation** — soft-cancel mid-execution with UI feedback.
- **CSV export** — download filtered results as CSV. Respects active filters.
- **ETA estimation** — running average of elapsed time per evaluation displayed during execution.
- **Duplicate upload detection** — warns on duplicate submission IDs without blocking ingestion.
- **Bulk judge assignment** — modal to select judges and apply to all templates at once.
- **Prompt field selection** — per-judge config to choose which fields (question text, answer, question type, revision) are included in the evaluation prompt. Hidden under "Advanced Settings" in the judge form.

---

## Time Spent
11 hours (1 hour architecture/planning, 10 hours implementation)

---

## Running the Grading File

The `bodyParser` limit is set to 100MB.
