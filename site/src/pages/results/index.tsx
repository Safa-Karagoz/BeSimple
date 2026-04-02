import { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loader2, Ban } from 'lucide-react';
import NavHeader from '@/components/shared/NavHeader';
import { relativeTime } from '@lib/utils/formatters';
import type { RunWithVerdicts } from '@lib/evaluations/runEvaluations';

const PAGE_SIZE = 10;

function useAllRuns(limit: number) {
  return useQuery({
    queryKey: ['all-runs', limit],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations?limit=${limit}&offset=0`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as { runs: RunWithVerdicts[]; total: number };
    },
    placeholderData: (prev) => prev,
  });
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return <CheckCircle size={16} className="text-success" />;
    case 'failed':
      return <XCircle size={16} className="text-error" />;
    case 'running':
      return <Loader2 size={16} className="animate-spin text-accent" />;
    case 'cancelled':
      return <Ban size={16} className="text-warning" />;
    default:
      return null;
  }
}

export default function AllResults() {
  const [showCount, setShowCount] = useState(PAGE_SIZE);
  const { data, isLoading } = useAllRuns(showCount);

  const runs = data?.runs ?? [];
  const total = data?.total ?? 0;
  const hasMore = total > showCount;

  const knownIdsRef = useRef<Set<string> | null>(null);
  const [newRunIds, setNewRunIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (runs.length === 0) return;
    if (knownIdsRef.current === null) {
      knownIdsRef.current = new Set(runs.map((r) => r.id));
      return;
    }
    const added = new Set<string>();
    for (const run of runs) {
      if (!knownIdsRef.current.has(run.id)) added.add(run.id);
    }
    if (added.size > 0) {
      setNewRunIds(added);
      const timer = setTimeout(() => setNewRunIds(new Set()), 400);
      knownIdsRef.current = new Set(runs.map((r) => r.id));
      return () => clearTimeout(timer);
    } else {
      knownIdsRef.current = new Set(runs.map((r) => r.id));
    }
  }, [runs]);

  return (
    <div className="min-h-screen bg-warm-50">
      <Head><title>Results</title></Head>
      <NavHeader />
      <main className="mx-auto max-w-5xl space-y-8 px-6 py-10">
        <div className="flex items-baseline justify-between">
          <h1 className="font-serif text-3xl text-warm-900">All Results</h1>
          {total > 0 && (
            <span className="text-sm text-warm-400">
              {total} run{total !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {isLoading && (
          <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-t border-warm-100 px-5 py-3.5 first:border-0">
                <div className="h-4 w-4 animate-pulse rounded-full bg-warm-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-warm-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-warm-100" />
                <div className="h-4 w-14 animate-pulse rounded bg-warm-100" />
                <div className="h-4 w-32 animate-pulse rounded bg-warm-100" />
                <div className="h-4 w-14 animate-pulse rounded bg-warm-100" />
                <div className="ml-auto h-4 w-20 animate-pulse rounded bg-warm-100" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && runs.length === 0 && (
          <div className="rounded-xl border border-warm-200 bg-white px-6 py-16 text-center">
            <p className="font-serif text-xl text-warm-700">No evaluation runs yet</p>
            <p className="mt-1.5 text-base text-warm-500">
              Run AI Judges on a queue to see results here.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Go to Queues
            </Link>
          </div>
        )}

        {runs.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
            {/* Header */}
            <div className="grid grid-cols-[20px_100px_80px_70px_200px_80px_1fr] items-center gap-x-3 border-b border-warm-100 px-5 py-3 text-xs font-medium uppercase tracking-wider text-warm-500">
              <span />
              <span>Queue</span>
              <span>Pass Rate</span>
              <span>Evals</span>
              <span>Verdicts</span>
              <span>Time</span>
              <span />
            </div>

            {runs.map((run) => {
              const evalTotal = run.passCount + run.failCount + run.inconclusiveCount + run.errorCount;
              const verdictTotal = run.passCount + run.failCount + run.inconclusiveCount;
              const passRate = verdictTotal > 0 ? Math.round((run.passCount / verdictTotal) * 100) : 0;

              return (
                <div
                  key={run.id}
                  className={`grid grid-cols-[20px_100px_80px_70px_200px_80px_1fr] items-center gap-x-3 whitespace-nowrap border-t border-warm-100 px-5 py-3 text-sm ${
                    newRunIds.has(run.id) ? 'animate-slide-in' : ''
                  }`}
                >
                  <StatusIcon status={run.status} />
                  <Link
                    href={`/queues/${run.queueId}`}
                    className="truncate font-medium text-accent transition-colors hover:text-accent-hover"
                  >
                    {run.queueName ?? run.queueId}
                  </Link>
                  {run.status === 'running' ? (
                    <>
                      <span className="col-span-3 text-warm-500">
                        {run.completedCount + run.failedCount} of {run.plannedCount}
                      </span>
                      <span className="text-warm-400">{relativeTime(run.startedAt)}</span>
                      <span />
                    </>
                  ) : (
                    <>
                      <span className="font-medium text-warm-800">{passRate}%</span>
                      <span className="text-warm-500">{evalTotal}</span>
                      <span>
                        <span className="text-success">{run.passCount} pass</span>
                        {run.failCount > 0 && <span className="text-error"> {run.failCount} fail</span>}
                        {run.inconclusiveCount > 0 && <span className="text-warm-500"> {run.inconclusiveCount} inc.</span>}
                        {run.errorCount > 0 && <span className="text-warning"> {run.errorCount} err</span>}
                      </span>
                      <span className="text-warm-400">{relativeTime(run.startedAt)}</span>
                      <span className="text-right">
                        <Link
                          href={`/queues/${run.queueId}/results?runId=${run.id}`}
                          className="font-medium text-accent transition-colors hover:text-accent-hover"
                        >
                          View
                        </Link>
                      </span>
                    </>
                  )}
                </div>
              );
            })}

            {hasMore && (
              <button
                type="button"
                onClick={() => setShowCount((c) => c + PAGE_SIZE)}
                className="w-full border-t border-warm-100 px-5 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-warm-50"
              >
                Show more ({total - showCount} remaining)
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
