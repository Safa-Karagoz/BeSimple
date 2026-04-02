import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import NavHeader from '@/components/shared/NavHeader';
import QueueHeader from '@/components/queues/QueueHeader';
import TemplateAssignments from '@/components/queues/TemplateAssignments';
import RunProgress from '@/components/queues/RunProgress';
import RunHistory from '@/components/queues/RunHistory';
import type { QueueDetail } from '@lib/queues/queueService';
import type { JudgeAssignment, EvaluationRun } from '@lib/types';
import type { RunWithVerdicts } from '@lib/evaluations/runEvaluations';

function useQueueDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['queue', id],
    queryFn: async () => {
      const res = await fetch(`/api/queues/${id}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as QueueDetail;
    },
    enabled: !!id,
  });
}

function useAssignments(queueId: string | undefined) {
  return useQuery({
    queryKey: ['assignments', queueId],
    queryFn: async () => {
      const res = await fetch(`/api/queues/${queueId}/assignments`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as JudgeAssignment[];
    },
    enabled: !!queueId,
  });
}

function useStartRun(queueId: string | undefined) {
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/queues/${queueId}/runs`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? 'Failed to start run');
      return json.data as EvaluationRun;
    },
  });
}

export default function QueueDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const queueId = typeof id === 'string' ? id : undefined;

  const { data: queue, isLoading, error } = useQueueDetail(queueId);
  const { data: assignments } = useAssignments(queueId);
  const startRun = useStartRun(queueId);
  const runsQuery = useQuery({
    queryKey: ['runs', queueId, 5],
    queryFn: async () => {
      const res = await fetch(`/api/queues/${queueId}/runs?limit=5&offset=0`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as { runs: RunWithVerdicts[]; total: number };
    },
    enabled: !!queueId,
  });
  const hasRuns = (runsQuery.data?.total ?? 0) > 0;

  // Derive active run from DB — survives page refresh
  const runningRun = runsQuery.data?.runs.find((r) => r.status === 'running');
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  // On first load, restore active run if one is running
  useEffect(() => {
    if (runningRun && !activeRunId) {
      setActiveRunId(runningRun.id);
      setIsRunning(true);
    }
  }, [runningRun, activeRunId]);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);

  const assignmentList = Array.isArray(assignments) ? assignments : [];

  function handleRun() {
    setIsRunning(true);
    startRun.mutate(undefined, {
      onSuccess: (run) => {
        setActiveRunId(run.id);
      },
      onError: () => setIsRunning(false),
    });
  }

  return (
    <div className="min-h-screen bg-warm-50">
      <Head><title>{queueId ?? 'Queue'}</title></Head>
      <NavHeader />
      <main className="mx-auto max-w-5xl space-y-10 px-6 py-10">
        {isLoading && (
          <div className="space-y-10">
            {/* Header skeleton */}
            <div>
              <div className="mb-4 h-4 w-20 animate-pulse rounded bg-warm-100" />
              <div className="flex items-start justify-between">
                <div>
                  <div className="h-9 w-40 animate-pulse rounded-lg bg-warm-100" />
                  <div className="mt-2 h-5 w-64 animate-pulse rounded bg-warm-100" />
                </div>
                <div className="flex gap-3">
                  <div className="h-10 w-36 animate-pulse rounded-lg bg-warm-100" />
                  <div className="h-10 w-40 animate-pulse rounded-lg bg-warm-100" />
                </div>
              </div>
            </div>
            {/* Template cards skeleton */}
            <div className="space-y-4">
              <div className="h-7 w-44 animate-pulse rounded bg-warm-100" />
              {[...Array(2)].map((_, i) => (
                <div key={i} className="rounded-xl border border-warm-200 bg-white p-5">
                  <div className="mb-2 h-5 w-48 animate-pulse rounded bg-warm-100" />
                  <div className="mb-4 h-4 w-80 animate-pulse rounded bg-warm-100" />
                  <div className="flex gap-2">
                    <div className="h-8 w-28 animate-pulse rounded-full bg-warm-100" />
                    <div className="h-8 w-24 animate-pulse rounded-full bg-warm-100" />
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

        {queue && (
          <>
            <QueueHeader
              queue={queue}
              assignmentCount={assignmentList.length}
              hasRuns={hasRuns}
              onRun={handleRun}
              isRunning={isRunning}
            />

            {activeRunId && (
              <RunProgress
                runId={activeRunId}
                queueId={queue.id}
                onComplete={() => setIsRunning(false)}
              />
            )}

            <section>
              <button
                type="button"
                onClick={() => setHistoryCollapsed(!historyCollapsed)}
                className="mb-5 flex items-baseline gap-2"
              >
                <h2 className="font-serif text-2xl text-warm-800">
                  Run History
                </h2>
                <ChevronRight
                  size={16}
                  className={`relative top-[2px] text-warm-400 transition-transform duration-300 ${!historyCollapsed ? 'rotate-90' : ''}`}
                />
              </button>
              <RunHistory queueId={queue.id} collapsed={historyCollapsed} />
            </section>

            <section>
              <h2 className="mb-5 font-serif text-2xl text-warm-800">
                Judge Assignments
              </h2>
              <TemplateAssignments
                queueId={queue.id}
                templates={queue.templates}
                assignments={assignmentList}
              />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
