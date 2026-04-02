import { VERDICTS } from '@lib/utils/constants';

export type VerdictFilterValue = 'pass' | 'fail' | 'inconclusive' | 'error';

interface ResultsFiltersProps {
  judges: { id: string; name: string }[];
  templates: string[];
  judgeFilter: string[];
  templateFilter: string[];
  verdictFilter: VerdictFilterValue[];
  onJudgeFilter: (ids: string[]) => void;
  onTemplateFilter: (ids: string[]) => void;
  onVerdictFilter: (verdicts: VerdictFilterValue[]) => void;
}

function toggleInArray<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
}

const FILTER_OPTIONS: VerdictFilterValue[] = [...VERDICTS, 'error'];

const filterColors: Record<VerdictFilterValue, { active: string; inactive: string }> = {
  pass: {
    active: 'border-success bg-success text-white',
    inactive: 'border-warm-300 text-success hover:border-success',
  },
  fail: {
    active: 'border-error bg-error text-white',
    inactive: 'border-warm-300 text-error hover:border-error',
  },
  inconclusive: {
    active: 'border-warm-400 bg-warm-400 text-white',
    inactive: 'border-warm-300 text-warm-600 hover:border-warm-400',
  },
  error: {
    active: 'border-warning bg-warning text-white',
    inactive: 'border-warm-300 text-warning hover:border-warning',
  },
};

export default function ResultsFilters({
  judges,
  templates,
  judgeFilter,
  templateFilter,
  verdictFilter,
  onJudgeFilter,
  onTemplateFilter,
  onVerdictFilter,
}: ResultsFiltersProps) {
  return (
    <div className="space-y-3">
      {/* Judge filter */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-warm-500">Judge</span>
        {judges.map((j) => {
          const active = judgeFilter.includes(j.id);
          return (
            <button
              key={j.id}
              type="button"
              onClick={() => onJudgeFilter(toggleInArray(judgeFilter, j.id))}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition-all ${
                active
                  ? 'border-accent bg-accent text-white'
                  : 'border-warm-300 text-warm-600 hover:border-accent hover:text-accent'
              }`}
            >
              {j.name}
            </button>
          );
        })}
      </div>

      {/* Question template filter */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-warm-500">Question</span>
        {templates.map((t) => {
          const active = templateFilter.includes(t);
          return (
            <button
              key={t}
              type="button"
              onClick={() => onTemplateFilter(toggleInArray(templateFilter, t))}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition-all ${
                active
                  ? 'border-accent bg-accent text-white'
                  : 'border-warm-300 text-warm-600 hover:border-accent hover:text-accent'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Verdict filter */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-warm-500">Verdict</span>
        {FILTER_OPTIONS.map((v) => {
          const active = verdictFilter.includes(v);
          const colors = filterColors[v];
          return (
            <button
              key={v}
              type="button"
              onClick={() => onVerdictFilter(toggleInArray(verdictFilter, v))}
              className={`rounded-full border px-3 py-1 text-sm font-medium capitalize transition-all ${
                active ? colors.active : colors.inactive
              }`}
            >
              {v}
            </button>
          );
        })}
      </div>
    </div>
  );
}
