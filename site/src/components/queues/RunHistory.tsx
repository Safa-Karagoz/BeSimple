import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loader2, Ban } from 'lucide-react';
import { relativeTime } from '@lib/utils/formatters';
import type { RunWithVerdicts } from '@lib/evaluations/runEvaluations';

interface RunHistoryProps {
  queueId: string;
  collapsed: boolean;
}

const PAGE_SIZE = 5;

function useRuns(queueId: string, limit: number) {
  return useQuery({
    queryKey: ['runs', queueId, limit],
    queryFn: async () => {
      const res = await fetch(`/api/queues/${queueId}/runs?limit=${limit}&offset=0`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as { runs: RunWithVerdicts[]; total: number };
    },
    refetchInterval: (query) => {
      const hasRunning = query.state.data?.runs.some((r) => r.status === 'running');
      return hasRunning ? 2000 : false;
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

export default function RunHistory({ queueId, collapsed }: RunHistoryProps) {
  const [showCount, setShowCount] = useState(PAGE_SIZE);
  const { data, isLoading } = useRuns(queueId, showCount);
  const knownIdsRef = useRef<Set<string> | null>(null);
  const [newRunIds, setNewRunIds] = useState<Set<string>>(new Set());

  const runs = data?.runs ?? [];
  const total = data?.total ?? 0;

  useEffect(() => {
    if (runs.length === 0) return;

    if (knownIdsRef.current === null) {
      // First load — seed without animating
      knownIdsRef.current = new Set(runs.map((r) => r.id));
      return;
    }

    const added = new Set<string>();
    for (const run of runs) {
      if (!knownIdsRef.current.has(run.id)) {
        added.add(run.id);
      }
    }

    if (added.size > 0) {
      setNewRunIds(added);
      // Clear animation class after it plays
      const timer = setTimeout(() => setNewRunIds(new Set()), 400);
      knownIdsRef.current = new Set(runs.map((r) => r.id));
      return () => clearTimeout(timer);
    } else {
      knownIdsRef.current = new Set(runs.map((r) => r.id));
    }
  }, [runs]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-warm-200 bg-white">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex items-center gap-3 border-t border-warm-100 px-5 py-3 first:border-0">
            <div className="h-4 w-4 animate-pulse rounded-full bg-warm-100" />
            <div className="h-4 w-16 animate-pulse rounded bg-warm-100" />
            <div className="h-4 w-14 animate-pulse rounded bg-warm-100" />
            <div className="h-4 w-24 animate-pulse rounded bg-warm-100" />
            <div className="h-4 w-14 animate-pulse rounded bg-warm-100" />
            <div className="ml-auto h-4 w-20 animate-pulse rounded bg-warm-100" />
          </div>
        ))}
      </div>
    );
  }

  if (runs.length === 0) {
    return (
      <p className="text-sm text-warm-400">No runs yet.</p>
    );
  }

  const hasMore = total > showCount;

  return (
    <div className="relative">
      <div
        className={`rounded-xl border border-warm-200 bg-white overflow-hidden transition-[max-height] duration-300 ease-in-out ${
          collapsed ? 'max-h-[52px]' : 'max-h-[2000px]'
        }`}
      >
        {runs.map((run) => {
          const evalTotal = run.passCount + run.failCount + run.inconclusiveCount + run.errorCount;
          const verdictTotal = run.passCount + run.failCount + run.inconclusiveCount;
          const passRate = verdictTotal > 0 ? Math.round((run.passCount / verdictTotal) * 100) : 0;

          return (
            <div
              key={run.id}
              className={`grid grid-cols-[20px_80px_70px_auto_80px_1fr] items-center gap-x-3 border-t border-warm-100 px-5 py-3 text-sm whitespace-nowrap ${
                newRunIds.has(run.id) ? 'animate-slide-in' : ''
              }`}
            >
              <StatusIcon status={run.status} />
              {run.status === 'running' ? (
                <>
                  <span className="col-span-4 text-warm-500">
                    {run.completedCount + run.failedCount} of {run.plannedCount} evaluations
                  </span>
                  <span />
                </>
              ) : (
                <>
                  <span className="font-medium text-warm-800">{passRate}% pass</span>
                  <span className="text-warm-500">{evalTotal} eval{evalTotal !== 1 ? 's' : ''}</span>
                  <span>
                    <span className="text-success">{run.passCount} pass</span>
                    {run.failCount > 0 && <span className="text-error"> {run.failCount} fail</span>}
                    {run.inconclusiveCount > 0 && <span className="text-warm-500"> {run.inconclusiveCount} inc.</span>}
                    {run.errorCount > 0 && <span className="text-warning"> {run.errorCount} err</span>}
                  </span>
                  <span className="text-warm-400">{relativeTime(run.startedAt)}</span>
                  <span className="text-right">
                    <Link
                      href={`/queues/${queueId}/results?runId=${run.id}`}
                      className="font-medium text-accent transition-colors hover:text-accent-hover"
                    >
                      View Results
                    </Link>
                  </span>
                </>
              )}
            </div>
          );
        })}
        {hasMore && !collapsed && (
          <button
            type="button"
            onClick={() => setShowCount((c) => c + PAGE_SIZE)}
            className="w-full border-t border-warm-100 px-5 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-warm-50"
          >
            Show more ({total - showCount} remaining)
          </button>
        )}
      </div>
      {collapsed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-xl bg-linear-to-t from-warm-50 to-transparent" />
      )}
    </div>
  );
}
