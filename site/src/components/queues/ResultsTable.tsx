import { useState, useMemo, useEffect } from 'react';
import { CheckCircle, XCircle, AlertCircle, AlertTriangle, ArrowUpDown, ArrowUp, ArrowDown, ChevronRight, ChevronLeft } from 'lucide-react';
import type { EvaluationWithContext } from '@lib/evaluations/evaluationService';
import type { Verdict } from '@lib/types';

interface ResultsTableProps {
  evaluations: EvaluationWithContext[];
}

type SortColumn = 'submissionId' | 'templateId' | 'judgeName' | 'verdict';
type SortDir = 'asc' | 'desc';

function VerdictBadge({ verdict, error }: { verdict: Verdict | null; error: string | null }) {
  if (error) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-light px-3 py-1 text-sm font-medium text-warning">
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

function AnswerPreview({ answer }: { answer: Record<string, unknown> }) {
  return (
    <span className="line-clamp-2 text-xs">
      {Object.entries(answer).map(([k, v], i) => (
        <span key={k}>
          {i > 0 && <span className="text-warm-300"> · </span>}
          <span className="text-warm-400">{k}: </span>
          <span className="text-warm-600">{typeof v === 'string' ? v : JSON.stringify(v)}</span>
        </span>
      ))}
    </span>
  );
}

function FullAnswer({ answer }: { answer: Record<string, unknown> }) {
  return (
    <div className="space-y-1">
      {Object.entries(answer).map(([k, v]) => (
        <div key={k} className="text-sm">
          <span className="text-warm-400">{k}: </span>
          <span className="text-warm-700">{typeof v === 'string' ? v : JSON.stringify(v)}</span>
        </div>
      ))}
    </div>
  );
}

function SortIcon({ column, sortColumn, sortDir }: { column: SortColumn; sortColumn: SortColumn | null; sortDir: SortDir }) {
  if (sortColumn !== column) return <ArrowUpDown size={12} className="text-warm-300" />;
  return sortDir === 'asc'
    ? <ArrowUp size={12} className="text-accent" />
    : <ArrowDown size={12} className="text-accent" />;
}

function sortEvaluations(
  evaluations: EvaluationWithContext[],
  column: SortColumn | null,
  dir: SortDir
): EvaluationWithContext[] {
  if (!column) return evaluations;

  return [...evaluations].sort((a, b) => {
    let aVal: string;
    let bVal: string;

    switch (column) {
      case 'submissionId': aVal = a.submissionId; bVal = b.submissionId; break;
      case 'templateId': aVal = a.questionText; bVal = b.questionText; break;
      case 'judgeName': aVal = a.judgeName; bVal = b.judgeName; break;
      case 'verdict': aVal = a.verdict ?? 'zzz'; bVal = b.verdict ?? 'zzz'; break;
    }

    const cmp = aVal.localeCompare(bVal);
    return dir === 'asc' ? cmp : -cmp;
  });
}

const PAGE_SIZE = 100;

export default function ResultsTable({ evaluations }: ResultsTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(0);

  const sorted = useMemo(
    () => sortEvaluations(evaluations, sortColumn, sortDir),
    [evaluations, sortColumn, sortDir]
  );

  // Reset to page 0 when evaluations or sort change
  useEffect(() => { setPage(0); }, [evaluations, sortColumn, sortDir]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  function handleSort(column: SortColumn) {
    if (sortColumn === column) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortColumn(null);
        setSortDir('asc');
      }
    } else {
      setSortColumn(column);
      setSortDir('asc');
    }
  }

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

  const sortableHeaders: { key: SortColumn; label: string }[] = [
    { key: 'submissionId', label: 'Submission' },
    { key: 'templateId', label: 'Question & Answer' },
    { key: 'judgeName', label: 'Judge' },
    { key: 'verdict', label: 'Verdict' },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-warm-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-warm-100">
            {sortableHeaders.map((h) => (
              <th
                key={h.key}
                onClick={() => handleSort(h.key)}
                className="px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-warm-500 transition-colors hover:text-warm-700"
              >
                <span className="inline-flex items-center gap-1.5">
                  {h.label}
                  <SortIcon column={h.key} sortColumn={sortColumn} sortDir={sortDir} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {paged.map((e) => {
            const isExpanded = expandedId === e.id;

            return (
              <>
                <tr
                  key={e.id}
                  onClick={() => setExpandedId(isExpanded ? null : e.id)}
                  className={`border-b border-warm-100 transition-colors last:border-0 ${
                    isExpanded ? 'border-b-0 bg-warm-50' : 'hover:bg-warm-50'
                  } cursor-pointer`}
                >
                  <td className="px-5 py-3.5">
                    <span className="rounded bg-warm-200/50 px-1.5 py-0.5 font-mono text-xs text-warm-500">
                      {e.submissionId}
                    </span>
                  </td>
                  <td className="max-w-[350px] px-5 py-3.5">
                    <div className="flex items-start gap-2">
                      <ChevronRight
                        size={14}
                        className={`mt-0.5 shrink-0 text-warm-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-warm-800 line-clamp-1">{e.questionText}</p>
                        <AnswerPreview answer={e.answer} />
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-warm-600">{e.judgeName}</td>
                  <td className="px-5 py-3.5">
                    <VerdictBadge verdict={e.verdict} error={e.error} />
                  </td>
                </tr>
                <tr key={`${e.id}-detail`} className="border-b border-warm-100 last:border-0">
                  <td colSpan={4} className="p-0">
                    <div
                      className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                      style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
                    >
                      <div className="overflow-hidden">
                        <div className="bg-warm-50 px-5 pb-4 pt-1">
                          <div className="space-y-3 pl-7">
                            <div>
                              <p className="text-xs font-medium uppercase tracking-wider text-warm-400">Answer</p>
                              <div className="mt-1">
                                <FullAnswer answer={e.answer} />
                              </div>
                            </div>
                            {e.reasoning && (
                              <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-warm-400">Judge&apos;s Reasoning</p>
                                <p className="mt-1 text-sm leading-relaxed text-warm-700">{e.reasoning}</p>
                              </div>
                            )}
                            {e.error && (
                              <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-warning">Error</p>
                                <p className="mt-1 text-sm text-warning">{e.error}</p>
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
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-warm-100 px-5 py-3">
          <span className="text-sm text-warm-400">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-warm-200 px-3 py-1.5 text-sm font-medium text-warm-600 transition-colors hover:bg-warm-100 disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <span className="text-sm text-warm-500">
              {page + 1} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages - 1}
              className="inline-flex items-center gap-1 rounded-lg border border-warm-200 px-3 py-1.5 text-sm font-medium text-warm-600 transition-colors hover:bg-warm-100 disabled:opacity-40"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
