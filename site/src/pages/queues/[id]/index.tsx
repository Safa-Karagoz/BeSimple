import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import NavHeader from '@/components/shared/NavHeader';
import QueueHeader from '@/components/queues/QueueHeader';
import TemplateAssignments from '@/components/queues/TemplateAssignments';
import type { QueueDetail } from '@lib/queues/queueService';
import type { JudgeAssignment } from '@lib/types';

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

export default function QueueDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const queueId = typeof id === 'string' ? id : undefined;

  const { data: queue, isLoading, error } = useQueueDetail(queueId);
  const { data: assignments } = useAssignments(queueId);

  const assignmentList = Array.isArray(assignments) ? assignments : [];

  return (
    <div className="min-h-screen bg-warm-50">
      <NavHeader />
      <main className="mx-auto max-w-5xl space-y-10 px-6 py-10">
        {isLoading && (
          <div className="space-y-4">
            <div className="h-10 w-48 animate-pulse rounded-lg bg-warm-100" />
            <div className="h-6 w-72 animate-pulse rounded-lg bg-warm-100" />
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-error-light px-4 py-3 text-base text-error">
            {error.message}
          </div>
        )}

        {queue && (
          <>
            <QueueHeader queue={queue} assignmentCount={assignmentList.length} />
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
