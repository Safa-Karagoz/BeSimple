import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { relativeTime } from '@lib/utils/formatters';
import type { QueueWithStats } from '@lib/queues/listQueues';

function useQueues() {
  return useQuery({
    queryKey: ['queues'],
    queryFn: async () => {
      const res = await fetch('/api/queues');
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as QueueWithStats[];
    },
  });
}

export default function QueueTable() {
  const { data: queues, isLoading, error } = useQueues();

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
        <div className="border-b border-warm-100 px-6 py-4">
          <div className="grid grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-3 w-16 animate-pulse rounded bg-warm-100" />
            ))}
          </div>
        </div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="border-b border-warm-100 px-6 py-4.5 last:border-0">
            <div className="grid grid-cols-5 gap-4">
              <div className="h-4 w-20 animate-pulse rounded bg-warm-100" />
              <div className="h-4 w-8 animate-pulse rounded bg-warm-100" />
              <div className="h-4 w-24 animate-pulse rounded bg-warm-100" />
              <div className="h-4 w-14 animate-pulse rounded bg-warm-100" />
              <div className="h-4 w-12 animate-pulse rounded bg-warm-100 justify-self-end" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-error-light px-4 py-3 text-sm text-error">
        Failed to load queues: {error.message}
      </div>
    );
  }

  if (!queues || queues.length === 0) {
    return (
      <div className="rounded-xl border border-warm-200 bg-white px-6 py-12 text-center">
        <p className="font-serif text-xl text-warm-700">No queues yet</p>
        <p className="mt-1.5 text-base text-warm-500">
          Upload a JSON file to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
      <table className="w-full text-left text-base">
        <thead>
          <tr className="border-b border-warm-100">
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Queue</th>
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Submissions</th>
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Questions</th>
            <th className="px-6 py-4 text-sm font-medium uppercase tracking-wider text-warm-500">Last run</th>
            <th className="px-6 py-4" />
          </tr>
        </thead>
        <tbody>
          {queues.map((q) => (
            <tr
              key={q.id}
              className="border-b border-warm-100 transition-colors last:border-0 hover:bg-warm-50"
            >
              <td className="px-6 py-4.5 font-medium text-warm-800">
                {q.name}
              </td>
              <td className="px-6 py-4.5 text-warm-600">
                {q.submissionCount}
              </td>
              <td className="px-6 py-4.5 text-warm-600">
                {q.templateCount} template{q.templateCount !== 1 ? 's' : ''}
              </td>
              <td className="px-6 py-4.5 text-warm-500">
                {q.lastRunAt ? relativeTime(q.lastRunAt) : 'Never'}
              </td>
              <td className="px-6 py-4.5 text-right">
                <Link
                  href={`/queues/${q.id}`}
                  className="font-medium text-accent transition-colors hover:text-accent-hover"
                >
                  View &rarr;
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
