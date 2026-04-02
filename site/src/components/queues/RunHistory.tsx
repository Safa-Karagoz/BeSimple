import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { relativeTime } from '@lib/utils/formatters';
import type { RunWithVerdicts } from '@lib/evaluations/runEvaluations';

interface RunHistoryProps {
  queueId: string;
  collapsed: boolean;
}

function useRuns(queueId: string) {
  return useQuery({
    queryKey: ['runs', queueId],
    queryFn: async () => {
      const res = await fetch(`/api/queues/${queueId}/runs`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as RunWithVerdicts[];
    },
    refetchInterval: (query) => {
      const hasRunning = query.state.data?.some((r) => r.status === 'running');
      return hasRunning ? 2000 : false;
    },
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
    default:
      return null;
  }
}

export default function RunHistory({ queueId, collapsed }: RunHistoryProps) {
  const { data: runs, isLoading } = useRuns(queueId);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-warm-100" />
        ))}
      </div>
    );
  }

  if (!runs || runs.length === 0) {
    return (
      <p className="text-sm text-warm-400">No runs yet.</p>
    );
  }

  return (
    <div className="relative">
      <div
        className={`rounded-xl border border-warm-200 bg-white overflow-hidden transition-[max-height] duration-300 ease-in-out ${
          collapsed ? 'max-h-[52px]' : 'max-h-[500px]'
        }`}
      >
        {runs.map((run) => {
            const total = run.passCount + run.failCount + run.inconclusiveCount + run.errorCount;
            const verdictTotal = run.passCount + run.failCount + run.inconclusiveCount;
            const passRate = verdictTotal > 0 ? Math.round((run.passCount / verdictTotal) * 100) : 0;

            return (
              <div
                key={run.id}
                className="grid grid-cols-[20px_70px_70px_160px_80px_1fr] items-center gap-x-2 border-t border-warm-100 px-5 py-3 text-sm"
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
                    <span className="text-warm-500">{total} eval{total !== 1 ? 's' : ''}</span>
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
      </div>
      {collapsed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-xl bg-linear-to-t from-warm-50 to-transparent" />
      )}
    </div>
  );
}
