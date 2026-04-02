import type { EvaluationWithContext } from '@lib/evaluations/evaluationService';

interface PassRateBarProps {
  evaluations: EvaluationWithContext[];
}

export default function PassRateBar({ evaluations }: PassRateBarProps) {
  const withVerdict = evaluations.filter((e) => e.verdict !== null);
  const total = withVerdict.length;
  const passCount = withVerdict.filter((e) => e.verdict === 'pass').length;
  const failCount = withVerdict.filter((e) => e.verdict === 'fail').length;
  const inconclusiveCount = withVerdict.filter((e) => e.verdict === 'inconclusive').length;

  const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;
  const passWidth = total > 0 ? (passCount / total) * 100 : 0;
  const failWidth = total > 0 ? (failCount / total) * 100 : 0;
  const inconclusiveWidth = total > 0 ? (inconclusiveCount / total) * 100 : 0;

  if (evaluations.length === 0) return null;

  return (
    <div className="rounded-xl border border-warm-200 bg-white p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-3xl text-warm-900">{passRate}%</span>
          <span className="text-base text-warm-500">pass rate</span>
        </div>
        <span className="text-sm text-warm-400">
          {passCount} of {total} evaluation{total !== 1 ? 's' : ''} passed
        </span>
      </div>

      <div className="flex h-2.5 overflow-hidden rounded-full bg-warm-100">
        {passWidth > 0 && (
          <div
            className="bg-success transition-all duration-500"
            style={{ width: `${passWidth}%` }}
          />
        )}
        {failWidth > 0 && (
          <div
            className="bg-error transition-all duration-500"
            style={{ width: `${failWidth}%` }}
          />
        )}
        {inconclusiveWidth > 0 && (
          <div
            className="bg-warm-300 transition-all duration-500"
            style={{ width: `${inconclusiveWidth}%` }}
          />
        )}
      </div>

      <div className="mt-2.5 flex gap-5 text-sm">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-success" />
          <span className="text-warm-600">{passCount} pass</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-error" />
          <span className="text-warm-600">{failCount} fail</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-warm-300" />
          <span className="text-warm-600">{inconclusiveCount} inconclusive</span>
        </span>
      </div>
    </div>
  );
}
