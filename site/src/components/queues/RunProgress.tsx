import { useRef, useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import type { EvaluationRun } from '@lib/types';

interface RunProgressProps {
  runId: string;
  queueId: string;
  onComplete?: () => void;
}

function useRunStatus(runId: string) {
  return useQuery({
    queryKey: ['run', runId],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations/${runId}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data.run as EvaluationRun;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'running' ? 1000 : false;
    },
    placeholderData: (prev) => prev,
  });
}

export default function RunProgress({ runId, queueId, onComplete }: RunProgressProps) {
  const { data: run } = useRunStatus(runId);
  const queryClient = useQueryClient();
  const notifiedRef = useRef(false);
  const prevRunIdRef = useRef(runId);

  // Reset notification flag when runId changes
  if (prevRunIdRef.current !== runId) {
    prevRunIdRef.current = runId;
    notifiedRef.current = false;
  }

  useEffect(() => {
    if (run && run.status !== 'running' && !notifiedRef.current) {
      notifiedRef.current = true;
      queryClient.invalidateQueries({ queryKey: ['runs', queueId] });
      onComplete?.();
    }
  }, [run, onComplete, queryClient, queueId]);

  if (!run) return null;

  const processed = run.completedCount + run.failedCount;
  const progress = run.plannedCount > 0 ? (processed / run.plannedCount) * 100 : 0;
  const isRunning = run.status === 'running';
  const isCompleted = run.status === 'completed';
  const isFailed = run.status === 'failed';

  return (
    <div className="rounded-xl border border-warm-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isRunning && <Loader2 size={18} className="animate-spin text-accent" />}
          {isCompleted && <CheckCircle size={18} className="text-success" />}
          {isFailed && <XCircle size={18} className="text-error" />}
          <span className="font-medium text-warm-800">
            {isRunning && 'Evaluating...'}
            {isCompleted && 'Evaluation Complete'}
            {isFailed && 'Evaluation Failed'}
          </span>
        </div>
        <span className="text-sm text-warm-500">
          {processed} of {run.plannedCount}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 overflow-hidden rounded-full bg-warm-100">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Stats */}
      <div className="mt-3 flex items-center gap-4 text-sm">
        {run.completedCount > 0 && (
          <span className="text-success">
            {run.completedCount} completed
          </span>
        )}
        {run.failedCount > 0 && (
          <span className="text-error">
            {run.failedCount} failed
          </span>
        )}
      </div>

      {/* Actions when done */}
      {(isCompleted || isFailed) && (
        <div className="mt-4">
          <Link
            href={`/queues/${queueId}/results?runId=${runId}`}
            className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            View Results
          </Link>
        </div>
      )}
    </div>
  );
}
