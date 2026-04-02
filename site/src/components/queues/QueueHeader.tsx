import Link from 'next/link';
import { ArrowLeft, Play, Loader2 } from 'lucide-react';
import type { QueueDetail } from '@lib/queues/queueService';

interface QueueHeaderProps {
  queue: QueueDetail;
  assignmentCount: number;
  hasRuns: boolean;
  onRun: () => void;
  isRunning: boolean;
}

export default function QueueHeader({ queue, assignmentCount, hasRuns, onRun, isRunning }: QueueHeaderProps) {
  const canRun = assignmentCount > 0 && !isRunning;

  return (
    <div>
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-warm-500 transition-colors hover:text-warm-700"
      >
        <ArrowLeft size={16} />
        All Queues
      </Link>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-serif text-3xl text-warm-900">{queue.name}</h1>
          <p className="mt-2 text-base text-warm-500">
            {queue.submissionCount} submission{queue.submissionCount !== 1 ? 's' : ''}
            {' · '}
            {queue.templates.length} question template{queue.templates.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {hasRuns ? (
            <Link
              href={`/queues/${queue.id}/results`}
              className="rounded-lg border border-warm-200 px-5 py-2.5 text-base font-medium text-warm-600 transition-colors hover:bg-warm-100"
            >
              View Latest Result
            </Link>
          ) : (
            <span className="rounded-lg border border-warm-200 px-5 py-2.5 text-base font-medium text-warm-400 opacity-50">
              View Latest Result
            </span>
          )}
          <button
            type="button"
            onClick={onRun}
            disabled={!canRun}
            title={assignmentCount === 0 ? 'Assign judges first' : undefined}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-base font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play size={16} />
                Run AI Judges
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
