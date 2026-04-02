import supabase from '@lib/utils/db/client';
import type { Verdict } from '@lib/types';

export interface EvaluationWithContext {
  id: string;
  submissionId: string;
  templateId: string;
  questionText: string;
  answer: Record<string, unknown>;
  judgeName: string;
  judgeId: string;
  verdict: Verdict | null;
  reasoning: string | null;
  error: string | null;
  createdAt: string;
}

export async function listEvaluations(runId: string): Promise<EvaluationWithContext[]> {
  // Get evaluations for this specific run
  const { data: evaluations, error: eErr } = await supabase
    .from('evaluations')
    .select('id, question_id, judge_id, verdict, reasoning, error, created_at')
    .eq('run_id', runId)
    .order('created_at', { ascending: false });

  if (eErr) throw Object.assign(new Error(eErr.message), { statusCode: 500 });
  if (!evaluations || evaluations.length === 0) return [];

  // Get questions for context
  const questionIds = [...new Set(evaluations.map((e) => e.question_id))];
  const { data: questions, error: qErr } = await supabase
    .from('questions')
    .select('id, submission_id, template_id, question_text, answer')
    .in('id', questionIds);

  if (qErr) throw Object.assign(new Error(qErr.message), { statusCode: 500 });

  const questionMap = new Map(
    (questions ?? []).map((q) => [q.id, { submissionId: q.submission_id, templateId: q.template_id, questionText: q.question_text, answer: q.answer as Record<string, unknown> }])
  );

  // Get judges
  const judgeIds = [...new Set(evaluations.map((e) => e.judge_id))];
  const { data: judges, error: jErr } = await supabase
    .from('judges')
    .select('id, name')
    .in('id', judgeIds);

  if (jErr) throw Object.assign(new Error(jErr.message), { statusCode: 500 });

  const judgeMap = new Map((judges ?? []).map((j) => [j.id, j.name]));

  return evaluations.map((e) => {
    const q = questionMap.get(e.question_id);
    return {
      id: e.id,
      submissionId: q?.submissionId ?? '',
      templateId: q?.templateId ?? '',
      questionText: q?.questionText ?? '',
      answer: q?.answer ?? {},
      judgeName: judgeMap.get(e.judge_id) ?? 'Unknown',
      judgeId: e.judge_id,
      verdict: e.verdict as Verdict | null,
      reasoning: e.reasoning,
      error: e.error,
      createdAt: e.created_at,
    };
  });
}
