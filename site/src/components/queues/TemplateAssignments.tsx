import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import AssignModal from '@/components/queues/AssignModal';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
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

function useBulkAssignment(queueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { action: string; judgeIds?: string[] }) => {
      const res = await fetch(`/api/queues/${queueId}/assignments-bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? 'Bulk action failed');
      return json.data as { count: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments', queueId] });
    },
  });
}

function formatQuestionType(type: string): string {
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function AnswerDisplay({ answer }: { answer: Record<string, unknown> }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {Object.entries(answer).map(([k, v]) => (
        <span key={k}>
          <span className="text-warm-400">{k}: </span>
          <span className="text-warm-700">{typeof v === 'string' ? v : JSON.stringify(v)}</span>
        </span>
      ))}
    </span>
  );
}

export default function TemplateAssignments({ queueId, templates, assignments }: TemplateAssignmentsProps) {
  const { data: judges, isLoading: loadingJudges } = useActiveJudges();
  const toggle = useToggleAssignment(queueId);
  const bulk = useBulkAssignment(queueId);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null);

  if (loadingJudges) {
    return (
      <div className="space-y-4">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="rounded-xl border border-warm-200 bg-white p-5">
            <div className="mb-1 h-5 w-48 animate-pulse rounded bg-warm-100" />
            <div className="mb-4 h-4 w-72 animate-pulse rounded bg-warm-100" />
            <div className="mb-2 h-3 w-24 animate-pulse rounded bg-warm-100" />
            <div className="flex gap-2">
              <div className="h-8 w-28 animate-pulse rounded-full bg-warm-100" />
              <div className="h-8 w-24 animate-pulse rounded-full bg-warm-100" />
            </div>
          </div>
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

  const activeJudges = judges ?? [];
  const assignmentSet = new Set(
    assignments.map((a) => `${a.templateId}:${a.judgeId}`)
  );

  const templatesWithJudges = templates.filter((t) =>
    activeJudges.some((j) => assignmentSet.has(`${t.templateId}:${j.id}`))
  ).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      {activeJudges.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-warm-200 bg-white px-5 py-3">
          <span className="text-sm text-warm-500">
            {templatesWithJudges} of {templates.length} template{templates.length !== 1 ? 's' : ''} have judges assigned
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAssignModalOpen(true)}
              disabled={bulk.isPending}
              className="rounded-lg border border-accent px-4 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-accent-light disabled:opacity-50"
            >
              Assign to All
            </button>
            <button
              type="button"
              onClick={() => setClearDialogOpen(true)}
              disabled={bulk.isPending || assignments.length === 0}
              className="rounded-lg border border-warm-300 px-4 py-1.5 text-sm font-medium text-warm-600 transition-colors hover:bg-warm-100 disabled:opacity-50"
            >
              Clear All
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AssignModal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        judges={activeJudges}
        onSubmit={(judgeIds) => bulk.mutate({ action: 'assign-selected', judgeIds })}
      />
      <ConfirmDialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        onConfirm={() => bulk.mutate({ action: 'clear-all' })}
        title="Clear All Assignments"
        message="This will remove all judge assignments from every template in this queue. This cannot be undone."
        confirmLabel="Clear All"
        variant="danger"
      />

      {/* Template cards */}
      {templates.map((template) => {
        const templateAssignedSet = new Set(
          assignments
            .filter((a) => a.templateId === template.templateId)
            .map((a) => a.judgeId)
        );
        const allAssigned = activeJudges.length > 0 && templateAssignedSet.size === activeJudges.length;
        const noneAssigned = templateAssignedSet.size === 0;
        const isExpanded = expandedTemplate === template.templateId;

        const previewAnswers = template.answers.slice(0, 3);
        const hiddenAnswers = template.answers.slice(3);
        const hasMore = hiddenAnswers.length > 0;

        return (
          <div
            key={template.templateId}
            className="rounded-xl border border-warm-200 bg-white p-5"
          >
            {/* Question text — primary identity */}
            <h3 className="text-lg font-medium text-warm-800">
              {template.questionText}
            </h3>

            {/* Metadata row */}
            <div className="mt-1.5 flex items-center gap-2 text-sm text-warm-400">
              <span className="rounded-full bg-warm-100 px-2.5 py-0.5 text-xs font-medium text-warm-600">
                {formatQuestionType(template.questionType)}
              </span>
              <span>·</span>
              <span>{template.templateId}</span>
              <span>·</span>
              <span>{template.instanceCount} submission{template.instanceCount !== 1 ? 's' : ''}</span>
            </div>

            {/* Sample answer — always visible */}
            {previewAnswers.length > 0 && (
              <div className="mt-3 space-y-2 rounded-lg bg-warm-50 px-4 py-3">
                {previewAnswers.map((a) => (
                  <div key={a.submissionId} className="flex gap-3 text-sm">
                    <span className="shrink-0 rounded bg-warm-200/50 px-1.5 py-0.5 font-mono text-xs text-warm-500">{a.submissionId}</span>
                    <AnswerDisplay answer={a.answer} />
                  </div>
                ))}

                {hasMore && (
                  <>
                    <div
                      className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                      style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
                    >
                      <div className="overflow-hidden">
                        <div className="space-y-2 border-t border-warm-200 pt-2">
                          {hiddenAnswers.map((a) => (
                            <div key={a.submissionId} className="flex gap-3 text-sm">
                              <span className="shrink-0 rounded bg-warm-200/50 px-1.5 py-0.5 font-mono text-xs text-warm-500">{a.submissionId}</span>
                              <AnswerDisplay answer={a.answer} />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedTemplate(isExpanded ? null : template.templateId)}
                      className="mt-1 flex items-center gap-1 text-xs font-medium text-accent transition-colors hover:text-accent-hover"
                    >
                      <ChevronRight
                        size={12}
                        className={`transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`}
                      />
                      {isExpanded ? 'Hide' : `Show all (${template.answers.length})`}
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="mt-4">
              <div className="mb-2 flex items-center gap-3">
                <p className="text-xs font-medium uppercase tracking-wider text-warm-500">
                  Assigned Judges
                </p>
                {activeJudges.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      disabled={allAssigned}
                      onClick={() => {
                        activeJudges.forEach((j) => {
                          if (!templateAssignedSet.has(j.id)) {
                            toggle.mutate({ templateId: template.templateId, judgeId: j.id, assigned: false });
                          }
                        });
                      }}
                      className="font-medium text-accent transition-colors hover:text-accent-hover disabled:opacity-40"
                    >
                      All
                    </button>
                    <span className="text-warm-300">·</span>
                    <button
                      type="button"
                      disabled={noneAssigned}
                      onClick={() => {
                        activeJudges.forEach((j) => {
                          if (templateAssignedSet.has(j.id)) {
                            toggle.mutate({ templateId: template.templateId, judgeId: j.id, assigned: true });
                          }
                        });
                      }}
                      className="font-medium text-warm-500 transition-colors hover:text-warm-700 disabled:opacity-40"
                    >
                      None
                    </button>
                  </div>
                )}
              </div>
              {activeJudges.length === 0 ? (
                <p className="text-sm text-warm-400">
                  No active judges available. Create one on the Judges page.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activeJudges.map((judge) => {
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
                        className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all ${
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
        );
      })}
    </div>
  );
}
