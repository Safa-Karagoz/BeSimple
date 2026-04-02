import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Judge, JudgeAssignment } from '@lib/types';
import type { QuestionTemplate } from '@lib/queues/queueService';

interface TemplateAssignmentsProps {
  queueId: string;
  templates: QuestionTemplate[];
  assignments: JudgeAssignment[];
}

function useActiveJudges() {
  return useQuery({
    queryKey: ['judges'],
    queryFn: async () => {
      const res = await fetch('/api/judges');
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return (json.data as Judge[]).filter((j) => j.isActive);
    },
  });
}

function useToggleAssignment(queueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      templateId,
      judgeId,
      assigned,
    }: {
      templateId: string;
      judgeId: string;
      assigned: boolean;
    }) => {
      const res = await fetch(`/api/queues/${queueId}/assignments`, {
        method: assigned ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId, judgeId }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? 'Failed to update assignment');
    },
    onMutate: async ({ templateId, judgeId, assigned }) => {
      await queryClient.cancelQueries({ queryKey: ['assignments', queueId] });
      const previous = queryClient.getQueryData<JudgeAssignment[]>(['assignments', queueId]);

      queryClient.setQueryData<JudgeAssignment[]>(['assignments', queueId], (old) => {
        const current = Array.isArray(old) ? old : [];
        if (assigned) {
          return current.filter((a) => !(a.templateId === templateId && a.judgeId === judgeId));
        }
        return [...current, { id: 'optimistic', queueId, templateId, judgeId, createdAt: new Date().toISOString() }];
      });

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['assignments', queueId], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments', queueId] });
    },
  });
}

function formatQuestionType(type: string): string {
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function TemplateAssignments({ queueId, templates, assignments }: TemplateAssignmentsProps) {
  const { data: judges, isLoading: loadingJudges } = useActiveJudges();
  const toggle = useToggleAssignment(queueId);

  if (loadingJudges) {
    return (
      <div className="space-y-4">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-warm-100" />
        ))}
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="rounded-xl border border-warm-200 bg-white px-6 py-12 text-center">
        <p className="font-serif text-xl text-warm-700">No question templates</p>
        <p className="mt-1.5 text-base text-warm-500">
          This queue has no question templates to assign judges to.
        </p>
      </div>
    );
  }

  const assignmentSet = new Set(
    assignments.map((a) => `${a.templateId}:${a.judgeId}`)
  );

  return (
    <div className="space-y-4">
      {templates.map((template) => (
        <div
          key={template.templateId}
          className="rounded-xl border border-warm-200 bg-white p-5"
        >
          <div className="mb-3 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-medium text-warm-800">{template.templateId}</h3>
                <span className="rounded-full bg-warm-100 px-2.5 py-0.5 text-xs font-medium text-warm-600">
                  {formatQuestionType(template.questionType)}
                </span>
              </div>
              <p className="mt-1 text-sm text-warm-500">{template.questionText}</p>
            </div>
            <span className="shrink-0 text-sm text-warm-400">
              {template.instanceCount} submission{template.instanceCount !== 1 ? 's' : ''}
            </span>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-warm-500">
              Assigned Judges
            </p>
            {!judges || judges.length === 0 ? (
              <p className="text-sm text-warm-400">
                No active judges available. Create one on the Judges page.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {judges.map((judge) => {
                  const isAssigned = assignmentSet.has(
                    `${template.templateId}:${judge.id}`
                  );
                  return (
                    <button
                      key={judge.id}
                      type="button"
                      onClick={() =>
                        toggle.mutate({
                          templateId: template.templateId,
                          judgeId: judge.id,
                          assigned: isAssigned,
                        })
                      }
                      disabled={toggle.isPending}
                      className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all disabled:opacity-50 ${
                        isAssigned
                          ? 'border-accent bg-accent text-white shadow-sm'
                          : 'border-warm-300 text-warm-600 hover:border-accent hover:text-accent'
                      }`}
                    >
                      {judge.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
