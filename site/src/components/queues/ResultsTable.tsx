import { useState } from 'react';
import { CheckCircle, XCircle, AlertCircle, AlertTriangle, ChevronRight } from 'lucide-react';
import { relativeTime } from '@lib/utils/formatters';
import type { EvaluationWithContext } from '@lib/evaluations/evaluationService';
import type { Verdict } from '@lib/types';

interface ResultsTableProps {
  evaluations: EvaluationWithContext[];
}

function VerdictBadge({ verdict, error }: { verdict: Verdict | null; error: string | null }) {
  if (error) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-error-light px-3 py-1 text-sm font-medium text-error">
        <AlertTriangle size={14} />
        Error
      </span>
    );
  }

  if (!verdict) return <span className="text-sm text-warm-400">—</span>;

  const config: Record<Verdict, { icon: typeof CheckCircle; className: string; label: string }> = {
    pass: { icon: CheckCircle, className: 'bg-success-light text-success', label: 'Pass' },
    fail: { icon: XCircle, className: 'bg-error-light text-error', label: 'Fail' },
    inconclusive: { icon: AlertCircle, className: 'bg-warm-100 text-warm-600', label: 'Inconclusive' },
  };

  const { icon: Icon, className, label } = config[verdict];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${className}`}>
      <Icon size={14} />
      {label}
    </span>
  );
}

export default function ResultsTable({ evaluations }: ResultsTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (evaluations.length === 0) {
    return (
      <div className="rounded-xl border border-warm-200 bg-white px-6 py-12 text-center">
        <p className="font-serif text-xl text-warm-700">No results match your filters</p>
        <p className="mt-1.5 text-base text-warm-500">
          Try adjusting your filters or run more evaluations.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-warm-100">
            <th className="px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-warm-500">Submission</th>
            <th className="px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-warm-500">Question</th>
            <th className="px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-warm-500">Judge</th>
            <th className="px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-warm-500">Verdict</th>
            <th className="px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-warm-500">Created</th>
          </tr>
        </thead>
        <tbody>
          {evaluations.map((e) => {
            const isExpanded = expandedId === e.id;
            return (
              <>
                <tr
                  key={e.id}
                  className={`border-b border-warm-100 transition-colors last:border-0 ${isExpanded ? 'border-b-0 bg-warm-50' : 'hover:bg-warm-50'}`}
                >
                  <td className="px-5 py-3.5">
                    <span className="rounded bg-warm-200/50 px-1.5 py-0.5 font-mono text-xs text-warm-500">
                      {e.submissionId}
                    </span>
                  </td>
                  <td className="max-w-xs px-5 py-3.5 text-warm-700">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : e.id)}
                      className="flex items-center gap-1.5 text-left"
                    >
                      <ChevronRight
                        size={14}
                        className={`shrink-0 text-warm-400 transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`}
                      />
                      <span className="truncate">{e.questionText}</span>
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-warm-600">{e.judgeName}</td>
                  <td className="px-5 py-3.5">
                    <VerdictBadge verdict={e.verdict} error={e.error} />
                  </td>
                  <td className="px-5 py-3.5 text-warm-500">{relativeTime(e.createdAt)}</td>
                </tr>
                <tr key={`${e.id}-detail`} className="border-b border-warm-100 last:border-0">
                  <td colSpan={5} className="p-0">
                    <div
                      className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                      style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
                    >
                      <div className="overflow-hidden">
                        <div className="bg-warm-50 px-5 pb-4 pt-0">
                          <div className="ml-[22px] space-y-2">
                            {e.reasoning && (
                              <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-warm-400">Reasoning</p>
                                <p className="mt-1 text-sm leading-relaxed text-warm-700">{e.reasoning}</p>
                              </div>
                            )}
                            {e.error && (
                              <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-error">Error</p>
                                <p className="mt-1 text-sm text-error">{e.error}</p>
                              </div>
                            )}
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
