import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleOff } from 'lucide-react';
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

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-xl bg-warm-100" />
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
            return (
              <tr
                key={judge.id}
                className={`border-b border-warm-100 transition-colors last:border-0 ${
                  isEditing
                    ? 'bg-accent-light ring-1 ring-accent'
                    : judge.isActive
                      ? 'hover:bg-warm-50'
                      : 'opacity-50'
                }`}
              >
                <td className="px-6 py-4.5 font-medium text-warm-800">
                  {judge.name}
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
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
