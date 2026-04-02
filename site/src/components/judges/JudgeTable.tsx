import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleOff, ChevronRight } from 'lucide-react';
import type { Judge } from '@lib/types';

interface JudgeTableProps {
  onEdit: (judge: Judge) => void;
  onCancelEdit: () => void;
  editingJudgeId: string | null;
}

function useJudges() {
  return useQuery({
    queryKey: ['judges'],
    queryFn: async () => {
      const res = await fetch('/api/judges');
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as Judge[];
    },
  });
}

function useToggleJudge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/judges/${id}`, { method: 'PATCH' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? 'Failed to toggle');
      return json.data as Judge;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['judges'] });
    },
  });
}

export default function JudgeTable({ onEdit, onCancelEdit, editingJudgeId }: JudgeTableProps) {
  const { data: judges, isLoading, error } = useJudges();
  const toggle = useToggleJudge();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
        <div className="border-b border-warm-100 px-6 py-4">
          <div className="grid grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-3 w-14 animate-pulse rounded bg-warm-100" />
            ))}
          </div>
        </div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="border-b border-warm-100 px-6 py-4.5 last:border-0">
            <div className="grid grid-cols-5 items-center gap-4">
              <div className="h-4 w-28 animate-pulse rounded bg-warm-100" />
              <div className="h-4 w-16 animate-pulse rounded bg-warm-100" />
              <div className="h-4 w-20 animate-pulse rounded bg-warm-100" />
              <div className="h-6 w-16 animate-pulse rounded-full bg-warm-100" />
              <div className="flex justify-end gap-3">
                <div className="h-4 w-8 animate-pulse rounded bg-warm-100" />
                <div className="h-4 w-16 animate-pulse rounded bg-warm-100" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-error-light px-4 py-3 text-base text-error">
        Failed to load judges: {error.message}
      </div>
    );
  }

  if (!judges || judges.length === 0) {
    return (
      <div className="rounded-xl border border-warm-200 bg-white px-6 py-12 text-center">
        <p className="font-serif text-xl text-warm-700">No judges yet</p>
        <p className="mt-1.5 text-base text-warm-500">
          Create one using the form above.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
      <table className="w-full text-left text-base">
        <thead>
          <tr className="border-b border-warm-100">
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Name</th>
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Provider</th>
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Model</th>
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Status</th>
            <th className="px-6 py-4" />
          </tr>
        </thead>
        <tbody>
          {judges.map((judge) => {
            const isEditing = editingJudgeId === judge.id;
            const isExpanded = expandedId === judge.id;
            return (
              <>
                <tr
                  key={judge.id}
                  className={`border-b border-warm-100 transition-colors last:border-0 ${
                    isEditing
                      ? 'bg-accent-light ring-1 ring-accent'
                      : judge.isActive
                        ? 'hover:bg-warm-50'
                        : 'opacity-50'
                  } ${isExpanded ? 'border-b-0 bg-warm-50' : ''}`}
                >
                  <td className="px-6 py-4.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : judge.id)}
                      className="flex items-center gap-2 font-medium text-warm-800"
                    >
                      <ChevronRight
                        size={16}
                        className={`text-warm-400 transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`}
                      />
                      {judge.name}
                    </button>
                  </td>
                  <td className="px-6 py-4.5 text-warm-600">
                    {judge.provider}
                  </td>
                  <td className="px-6 py-4.5 text-warm-600">
                    {judge.model}
                  </td>
                  <td className="px-6 py-4.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${
                        judge.isActive
                          ? 'bg-success-light text-success'
                          : 'bg-warm-100 text-warm-500'
                      }`}
                    >
                      {judge.isActive
                        ? <CircleCheck size={14} />
                        : <CircleOff size={14} />
                      }
                      {judge.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4.5 text-right">
                    <div className="flex items-center justify-end gap-4">
                      <button
                        type="button"
                        onClick={() => isEditing ? onCancelEdit() : onEdit(judge)}
                        className="text-sm font-medium text-accent transition-colors hover:text-accent-hover"
                      >
                        {isEditing ? 'Editing...' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggle.mutate(judge.id)}
                        disabled={toggle.isPending}
                        className="text-sm font-medium text-warm-500 transition-colors hover:text-warm-700 disabled:opacity-50"
                      >
                        {judge.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
                <tr key={`${judge.id}-prompt`} className="border-b border-warm-100 last:border-0">
                  <td colSpan={5} className="p-0">
                    <div
                      className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                      style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
                    >
                      <div className="overflow-hidden">
                        <div className="bg-warm-50 px-6 py-5">
                          <div className="pl-8">
                            <p className="mb-2 text-sm font-medium uppercase tracking-wider text-warm-500">
                              System Prompt
                            </p>
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-warm-700">
                              {judge.systemPrompt}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
