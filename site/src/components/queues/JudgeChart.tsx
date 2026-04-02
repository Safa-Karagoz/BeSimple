import { useMemo } from 'react';
import { BarChart, Bar, BarStack, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { EvaluationWithContext } from '@lib/evaluations/evaluationService';

interface JudgeChartProps {
  evaluations: EvaluationWithContext[];
}

interface JudgeChartData {
  judgeName: string;
  pass: number;
  fail: number;
  inconclusive: number;
  error: number;
  passCount: number;
  failCount: number;
  inconclusiveCount: number;
  errorCount: number;
  total: number;
}

export default function JudgeChart({ evaluations }: JudgeChartProps) {
  const data = useMemo(() => {
    const map = new Map<string, { judgeName: string; pass: number; fail: number; inconclusive: number; error: number }>();

    for (const e of evaluations) {
      const existing = map.get(e.judgeId);
      const isError = e.error !== null;

      if (existing) {
        if (isError) existing.error++;
        else if (e.verdict === 'pass') existing.pass++;
        else if (e.verdict === 'fail') existing.fail++;
        else if (e.verdict === 'inconclusive') existing.inconclusive++;
      } else {
        map.set(e.judgeId, {
          judgeName: e.judgeName,
          pass: !isError && e.verdict === 'pass' ? 1 : 0,
          fail: !isError && e.verdict === 'fail' ? 1 : 0,
          inconclusive: !isError && e.verdict === 'inconclusive' ? 1 : 0,
          error: isError ? 1 : 0,
        });
      }
    }

    return Array.from(map.values())
      .map((j): JudgeChartData => {
        const total = j.pass + j.fail + j.inconclusive + j.error;
        return {
          judgeName: j.judgeName,
          pass: total > 0 ? (j.pass / total) * 100 : 0,
          fail: total > 0 ? (j.fail / total) * 100 : 0,
          inconclusive: total > 0 ? (j.inconclusive / total) * 100 : 0,
          error: total > 0 ? (j.error / total) * 100 : 0,
          passCount: j.pass,
          failCount: j.fail,
          inconclusiveCount: j.inconclusive,
          errorCount: j.error,
          total,
        };
      })
      .sort((a, b) => b.pass - a.pass);
  }, [evaluations]);

  if (data.length === 0) return null;

  return (
    <div className="rounded-xl border border-warm-200 bg-white p-5">
      <p className="mb-4 text-xs font-medium uppercase tracking-wider text-warm-500">
        Pass Rate by Judge
      </p>
      <ResponsiveContainer width="100%" height={data.length * 48 + 32}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          barCategoryGap={12}
        >
          <XAxis type="number" domain={[0, 100]} hide />
          <YAxis
            type="category"
            dataKey="judgeName"
            width={180}
            tick={{ fill: '#4A4540', fontSize: 14, fontFamily: 'DM Sans' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: '#F5F4F0' }}
            wrapperStyle={{ zIndex: 10 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const entry = payload[0]?.payload as JudgeChartData | undefined;
              if (!entry) return null;
              const verdictTotal = entry.passCount + entry.failCount + entry.inconclusiveCount;
              const passRate = verdictTotal > 0 ? Math.round((entry.passCount / verdictTotal) * 100) : 0;
              const rows = [
                { label: 'Pass', count: entry.passCount, color: '#5B8C5B' },
                { label: 'Fail', count: entry.failCount, color: '#B85C5C' },
                { label: 'Inconclusive', count: entry.inconclusiveCount, color: '#A8A29E' },
                { label: 'Error', count: entry.errorCount, color: '#B8960F' },
              ].filter((r) => r.count > 0);

              return (
                <div style={{ background: '#FAFAF8', border: '1px solid #E8E5E0', borderRadius: 8, padding: '10px 14px', fontFamily: 'DM Sans', fontSize: 13 }}>
                  <div style={{ fontWeight: 600, color: '#2D2B28', marginBottom: 6 }}>
                    {entry.judgeName} — {passRate}% pass rate
                  </div>
                  {rows.map((r) => (
                    <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: r.color, flexShrink: 0 }} />
                      <span style={{ color: '#6B6560' }}>{r.label}</span>
                      <span style={{ marginLeft: 'auto', fontWeight: 500, color: '#4A4540' }}>
                        {r.count} <span style={{ color: '#A8A29E', fontWeight: 400 }}>/ {entry.total}</span>
                      </span>
                    </div>
                  ))}
                </div>
              );
            }}
          />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 13, fontFamily: 'DM Sans', color: '#6B6560' }}
          />
          <BarStack stackId="a" radius={6}>
            <Bar dataKey="pass" fill="#5B8C5B" name="Pass" animationDuration={800} />
            <Bar dataKey="fail" fill="#B85C5C" name="Fail" animationDuration={800} />
            <Bar dataKey="inconclusive" fill="#A8A29E" name="Inconclusive" animationDuration={800} />
            <Bar dataKey="error" fill="#B8960F" name="Error" animationDuration={800} />
          </BarStack>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
