import { useRef, useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loader2, Ban } from 'lucide-react';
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
  const { data: run, error: pollError } = useRunStatus(runId);
  const queryClient = useQueryClient();
  const notifiedRef = useRef(false);
  const prevRunIdRef = useRef(runId);

  if (prevRunIdRef.current !== runId) {
    prevRunIdRef.current = runId;
    notifiedRef.current = false;
  }

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/evaluations/${runId}`, { method: 'PATCH' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? 'Failed to cancel');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['run', runId] });
    },
  });

  useEffect(() => {
    if (run && run.status !== 'running' && !notifiedRef.current) {
      notifiedRef.current = true;
      queryClient.invalidateQueries({ queryKey: ['runs', queueId] });
      onComplete?.();
    }
  }, [run, onComplete, queryClient, queueId]);

  if (pollError) {
    return (
      <div className="rounded-xl border border-warm-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <XCircle size={18} className="text-error" />
          <span className="font-medium text-warm-800">Connection lost</span>
        </div>
        <p className="mt-2 text-sm text-warm-500">Unable to fetch run status. The evaluation may still be running in the background.</p>
      </div>
    );
  }

  if (!run) return null;

  const processed = run.completedCount + run.failedCount;
  const remaining = run.plannedCount - processed;
  const progress = run.plannedCount > 0 ? (processed / run.plannedCount) * 100 : 0;
  const isRunning = run.status === 'running';
  const isCompleted = run.status === 'completed';
  const isFailed = run.status === 'failed';
  const isCancelled = run.status === 'cancelled';

  // ETA calculation
  let eta = '';
  if (isRunning && processed >= 2 && remaining > 0) {
    const elapsedMs = Date.now() - new Date(run.startedAt).getTime();
    const msPerEval = elapsedMs / processed;
    const remainingMs = msPerEval * remaining;
    const remainingSec = Math.ceil(remainingMs / 1000);
    if (remainingSec < 60) {
      eta = `~${remainingSec}s remaining`;
    } else {
      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      eta = secs > 0 ? `~${mins}m ${secs}s remaining` : `~${mins}m remaining`;
    }
  } else if (isRunning && processed < 2) {
    eta = 'Calculating...';
  }

  return (
    <div className="rounded-xl border border-warm-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isRunning && <Loader2 size={18} className="animate-spin text-accent" />}
          {isCompleted && <CheckCircle size={18} className="text-success" />}
          {isFailed && <XCircle size={18} className="text-error" />}
          {isCancelled && <Ban size={18} className="text-warning" />}
          <span className="font-medium text-warm-800">
            {isRunning && 'Evaluating...'}
            {isCompleted && 'Evaluation Complete'}
            {isFailed && 'Evaluation Failed'}
            {isCancelled && 'Evaluation Cancelled'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-warm-500">
            {processed} of {run.plannedCount}
          </span>
          {isRunning && (
            <button
              type="button"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
              className="rounded-lg border border-warm-300 px-3 py-1 text-sm font-medium text-warm-600 transition-colors hover:bg-warm-100 disabled:opacity-50"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-warm-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isCancelled ? 'bg-warning' : 'bg-accent'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-sm">
        <div className="flex items-center gap-4">
          {run.completedCount > 0 && (
            <span className="text-success">{run.completedCount} completed</span>
          )}
          {run.failedCount > 0 && (
            <span className="text-error">{run.failedCount} failed</span>
          )}
        </div>
        {eta && <span className="text-warm-400">{eta}</span>}
      </div>

      {(isCompleted || isFailed || isCancelled) && (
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
