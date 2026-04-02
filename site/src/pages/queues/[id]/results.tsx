import { useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import NavHeader from '@/components/shared/NavHeader';
import PassRateBar from '@/components/queues/PassRateBar';
import JudgeChart from '@/components/queues/JudgeChart';
import ResultsFilters from '@/components/queues/ResultsFilters';
import ResultsTable from '@/components/queues/ResultsTable';
import { Download } from 'lucide-react';
import { relativeTime, downloadCsv } from '@lib/utils/formatters';
import type { EvaluationWithContext } from '@lib/evaluations/evaluationService';
import type { EvaluationRun } from '@lib/types';
import type { VerdictFilterValue } from '@/components/queues/ResultsFilters';

function useRunResults(runId: string | undefined) {
  return useQuery({
    queryKey: ['run-results', runId],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations/${runId}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as { run: EvaluationRun; evaluations: EvaluationWithContext[] };
    },
    enabled: !!runId,
  });
}

function useLatestRunId(queueId: string | undefined) {
  return useQuery({
    queryKey: ['latest-run', queueId],
    queryFn: async () => {
      const res = await fetch(`/api/queues/${queueId}/runs`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      const page = json.data as { runs: EvaluationRun[]; total: number };
      return page.runs.length > 0 ? page.runs[0].id : null;
    },
    enabled: !!queueId,
  });
}

export default function Results() {
  const router = useRouter();
  const { id, runId: runIdParam } = router.query;
  const queueId = typeof id === 'string' ? id : undefined;
  const explicitRunId = typeof runIdParam === 'string' ? runIdParam : undefined;

  // If no runId in URL, fetch the latest
  const { data: latestRunId } = useLatestRunId(explicitRunId ? undefined : queueId);
  const runId = explicitRunId ?? latestRunId ?? undefined;

  const { data, isLoading, error } = useRunResults(runId);
  const evaluations = data?.evaluations;
  const run = data?.run;

  const [judgeFilter, setJudgeFilter] = useState<string[]>([]);
  const [templateFilter, setTemplateFilter] = useState<string[]>([]);
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilterValue[]>([]);

  const { judges, templates } = useMemo(() => {
    if (!evaluations) return { judges: [], templates: [] };
    const judgeMap = new Map<string, string>();
    const templateSet = new Set<string>();
    for (const e of evaluations) {
      judgeMap.set(e.judgeId, e.judgeName);
      templateSet.add(e.templateId);
    }
    return {
      judges: Array.from(judgeMap.entries()).map(([id, name]) => ({ id, name })),
      templates: Array.from(templateSet),
    };
  }, [evaluations]);

  const filtered = useMemo(() => {
    if (!evaluations) return [];
    return evaluations.filter((e) => {
      if (judgeFilter.length > 0 && !judgeFilter.includes(e.judgeId)) return false;
      if (templateFilter.length > 0 && !templateFilter.includes(e.templateId)) return false;
      if (verdictFilter.length > 0) {
        const isError = e.error !== null;
        if (isError && !verdictFilter.includes('error')) return false;
        if (!isError && (!e.verdict || !verdictFilter.includes(e.verdict as VerdictFilterValue))) return false;
      }
      return true;
    });
  }, [evaluations, judgeFilter, templateFilter, verdictFilter]);

  return (
    <div className="min-h-screen bg-warm-50">
      <Head><title>Results</title></Head>
      <NavHeader />
      <main className="mx-auto max-w-5xl space-y-8 px-6 py-10">
        <div>
          <Link
            href={`/queues/${queueId}`}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-warm-500 transition-colors hover:text-warm-700"
          >
            <ArrowLeft size={16} />
            Back to {queueId}
          </Link>
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-3xl text-warm-900">Results</h1>
            <div className="flex items-center gap-4">
              {evaluations && evaluations.length > 0 && run && (
                <span className="text-sm text-warm-400">
                  {filtered.length} evaluation{filtered.length !== 1 ? 's' : ''}
                  {filtered.length !== evaluations.length && ` of ${evaluations.length}`}
                  {' · ran '}
                  {relativeTime(run.startedAt)}
                </span>
              )}
              {filtered.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Submission', 'Question', 'Answer', 'Judge', 'Verdict', 'Reasoning', 'Error', 'Created'];
                    const rows = filtered.map((e) => [
                      e.submissionId,
                      e.questionText,
                      Object.entries(e.answer).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('; '),
                      e.judgeName,
                      e.verdict ?? '',
                      e.reasoning ?? '',
                      e.error ?? '',
                      e.createdAt,
                    ]);
                    downloadCsv(headers, rows, `${queueId}-results.csv`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-warm-200 px-3 py-1.5 text-sm font-medium text-warm-600 transition-colors hover:bg-warm-100"
                >
                  <Download size={14} />
                  Export CSV
                </button>
              )}
            </div>
          </div>
        </div>

        {isLoading && (
          <div className="space-y-8">
            {/* Pass rate skeleton */}
            <div className="rounded-xl border border-warm-200 bg-white p-5">
              <div className="mb-3 flex items-baseline justify-between">
                <div className="flex items-baseline gap-2">
                  <div className="h-9 w-20 animate-pulse rounded bg-warm-100" />
                  <div className="h-5 w-16 animate-pulse rounded bg-warm-100" />
                </div>
                <div className="h-4 w-40 animate-pulse rounded bg-warm-100" />
              </div>
              <div className="h-2.5 w-full animate-pulse rounded-full bg-warm-100" />
              <div className="mt-2.5 flex gap-5">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-warm-100" />
                    <div className="h-3 w-12 animate-pulse rounded bg-warm-100" />
                  </div>
                ))}
              </div>
            </div>
            {/* Chart skeleton */}
            <div className="rounded-xl border border-warm-200 bg-white p-5">
              <div className="mb-4 h-3 w-28 animate-pulse rounded bg-warm-100" />
              {[...Array(2)].map((_, i) => (
                <div key={i} className="mb-3 flex items-center gap-4">
                  <div className="h-4 w-28 animate-pulse rounded bg-warm-100" />
                  <div className="h-6 flex-1 animate-pulse rounded-full bg-warm-100" />
                </div>
              ))}
            </div>
            {/* Filters skeleton */}
            <div className="flex gap-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-8 w-24 animate-pulse rounded-full bg-warm-100" />
              ))}
            </div>
            {/* Table skeleton */}
            <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
              <div className="border-b border-warm-100 px-5 py-3.5">
                <div className="grid grid-cols-4 gap-4">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-3 w-20 animate-pulse rounded bg-warm-100" />
                  ))}
                </div>
              </div>
              {[...Array(5)].map((_, i) => (
                <div key={i} className="border-b border-warm-100 px-5 py-3.5 last:border-0">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <div className="h-5 w-12 animate-pulse rounded bg-warm-100" />
                    <div className="space-y-1">
                      <div className="h-4 w-36 animate-pulse rounded bg-warm-100" />
                      <div className="h-3 w-48 animate-pulse rounded bg-warm-100" />
                    </div>
                    <div className="h-4 w-24 animate-pulse rounded bg-warm-100" />
                    <div className="h-6 w-20 animate-pulse rounded-full bg-warm-100" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-error-light px-4 py-3 text-base text-error">
            {error.message}
          </div>
        )}

        {evaluations && evaluations.length === 0 && (
          <div className="rounded-xl border border-warm-200 bg-white px-6 py-16 text-center">
            <p className="font-serif text-xl text-warm-700">No evaluations yet</p>
            <p className="mt-1.5 text-base text-warm-500">
              Run AI Judges on the queue page to generate evaluations.
            </p>
            <Link
              href={`/queues/${queueId}`}
              className="mt-4 inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Go to Queue
            </Link>
          </div>
        )}

        {evaluations && evaluations.length > 0 && (
          <>
            <PassRateBar evaluations={filtered} />

            <JudgeChart evaluations={filtered} />

            <ResultsFilters
              judges={judges}
              templates={templates}
              judgeFilter={judgeFilter}
              templateFilter={templateFilter}
              verdictFilter={verdictFilter}
              onJudgeFilter={setJudgeFilter}
              onTemplateFilter={setTemplateFilter}
              onVerdictFilter={setVerdictFilter}
            />

            <ResultsTable evaluations={filtered} />
          </>
        )}
      </main>
    </div>
  );
}
