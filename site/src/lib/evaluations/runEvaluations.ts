import pLimit from 'p-limit';
import supabase from '@lib/utils/db/client';
import { callJudge } from '@lib/llm/callJudge';
import { toCamelCase } from '@lib/utils/formatters';
import { CONCURRENCY_LIMIT } from '@lib/utils/constants';
import type { EvaluationRun, Judge } from '@lib/types';

interface WorkItem {
  questionId: string;
  questionText: string;
  questionType: string;
  answer: Record<string, unknown>;
  rev: number;
  judge: Judge;
}

function rowToRun(row: Record<string, unknown>): EvaluationRun {
  return toCamelCase(row) as unknown as EvaluationRun;
}

async function buildWorkQueue(queueId: string): Promise<WorkItem[]> {
  const [questionsResult, assignmentsResult] = await Promise.all([
    supabase.from('questions').select('id, template_id, question_text, question_type, answer, rev').eq('queue_id', queueId),
    supabase.from('judge_assignments').select('template_id, judge_id').eq('queue_id', queueId),
  ]);

  if (questionsResult.error) throw Object.assign(new Error(questionsResult.error.message), { statusCode: 500 });
  if (assignmentsResult.error) throw Object.assign(new Error(assignmentsResult.error.message), { statusCode: 500 });

  const questions = questionsResult.data ?? [];
  const assignments = assignmentsResult.data ?? [];

  if (questions.length === 0) throw Object.assign(new Error('No questions found in this queue'), { statusCode: 400 });
  if (assignments.length === 0) throw Object.assign(new Error('No judge assignments found'), { statusCode: 400 });

  const judgeIds = [...new Set(assignments.map((a) => a.judge_id))];
  const { data: judges, error: jErr } = await supabase.from('judges').select('*').in('id', judgeIds).eq('is_active', true);
  if (jErr) throw Object.assign(new Error(jErr.message), { statusCode: 500 });

  const judgeMap = new Map((judges ?? []).map((j) => [j.id, toCamelCase(j as Record<string, unknown>) as unknown as Judge]));

  const assignmentMap = new Map<string, string[]>();
  for (const a of assignments) {
    const list = assignmentMap.get(a.template_id) ?? [];
    list.push(a.judge_id);
    assignmentMap.set(a.template_id, list);
  }

  const workQueue: WorkItem[] = [];
  for (const q of questions) {
    for (const judgeId of assignmentMap.get(q.template_id) ?? []) {
      const judge = judgeMap.get(judgeId);
      if (!judge) continue;
      workQueue.push({
        questionId: q.id,
        questionText: q.question_text,
        questionType: q.question_type,
        answer: q.answer as Record<string, unknown>,
        rev: q.rev,
        judge,
      });
    }
  }

  if (workQueue.length === 0) {
    throw Object.assign(new Error('No evaluation pairs to process (judges may be inactive)'), { statusCode: 400 });
  }

  return workQueue;
}

export async function startRun(queueId: string): Promise<EvaluationRun> {
  const workQueue = await buildWorkQueue(queueId);

  const { data: run, error } = await supabase
    .from('evaluation_runs')
    .insert({
      queue_id: queueId,
      status: 'running',
      planned_count: workQueue.length,
    })
    .select()
    .single();

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  return rowToRun(run as Record<string, unknown>);
}

export async function executeRun(runId: string, queueId: string): Promise<void> {
  let workQueue: WorkItem[];
  try {
    workQueue = await buildWorkQueue(queueId);
  } catch {
    await supabase.from('evaluation_runs').update({ status: 'failed', completed_at: new Date().toISOString() }).eq('id', runId);
    return;
  }

  let completedCount = 0;
  let failedCount = 0;
  const limit = pLimit(CONCURRENCY_LIMIT);

  await Promise.all(
    workQueue.map((item) =>
      limit(async () => {
        try {
          const result = await callJudge(item.judge, item.questionText, item.answer, {
            questionType: item.questionType,
            rev: item.rev,
          });

          await supabase.from('evaluations').insert({
            run_id: runId,
            question_id: item.questionId,
            judge_id: item.judge.id,
            verdict: result.verdict,
            reasoning: result.reasoning,
            raw_response: result.rawResponse,
          });

          completedCount++;
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          console.error(`[evaluations] Failed: question=${item.questionId} judge=${item.judge.id}`, errorMessage);

          await supabase.from('evaluations').insert({
            run_id: runId,
            question_id: item.questionId,
            judge_id: item.judge.id,
            verdict: null,
            reasoning: null,
            raw_response: null,
            error: errorMessage,
          });

          failedCount++;
        }

        // Update run counters after each evaluation
        await supabase
          .from('evaluation_runs')
          .update({ completed_count: completedCount, failed_count: failedCount })
          .eq('id', runId);
      })
    )
  );

  const allFailed = failedCount === workQueue.length;
  await supabase
    .from('evaluation_runs')
    .update({
      status: allFailed ? 'failed' : 'completed',
      completed_at: new Date().toISOString(),
    })
    .eq('id', runId);
}

export async function getRunStatus(runId: string): Promise<EvaluationRun> {
  const { data, error } = await supabase
    .from('evaluation_runs')
    .select('*')
    .eq('id', runId)
    .single();

  if (error) {
    const code = error.code === 'PGRST116' ? 404 : 500;
    throw Object.assign(new Error(code === 404 ? 'Run not found' : error.message), { statusCode: code });
  }

  return rowToRun(data as Record<string, unknown>);
}

export async function listRuns(queueId: string): Promise<EvaluationRun[]> {
  const { data, error } = await supabase
    .from('evaluation_runs')
    .select('*')
    .eq('queue_id', queueId)
    .order('started_at', { ascending: false });

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  return (data ?? []).map((row) => rowToRun(row as Record<string, unknown>));
}

export interface RunWithVerdicts extends EvaluationRun {
  passCount: number;
  failCount: number;
  inconclusiveCount: number;
  errorCount: number;
}

export async function listRunsWithVerdicts(queueId: string): Promise<RunWithVerdicts[]> {
  const runs = await listRuns(queueId);
  if (runs.length === 0) return [];

  const runIds = runs.slice(0, 5).map((r) => r.id);

  const { data: evaluations, error } = await supabase
    .from('evaluations')
    .select('run_id, verdict, error')
    .in('run_id', runIds);

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  const verdictMap = new Map<string, { pass: number; fail: number; inconclusive: number; error: number }>();
  for (const e of evaluations ?? []) {
    const counts = verdictMap.get(e.run_id) ?? { pass: 0, fail: 0, inconclusive: 0, error: 0 };
    if (e.error) counts.error++;
    else if (e.verdict === 'pass') counts.pass++;
    else if (e.verdict === 'fail') counts.fail++;
    else if (e.verdict === 'inconclusive') counts.inconclusive++;
    verdictMap.set(e.run_id, counts);
  }

  return runs.slice(0, 5).map((run) => {
    const counts = verdictMap.get(run.id) ?? { pass: 0, fail: 0, inconclusive: 0, error: 0 };
    return {
      ...run,
      passCount: counts.pass,
      failCount: counts.fail,
      inconclusiveCount: counts.inconclusive,
      errorCount: counts.error,
    };
  });
}
