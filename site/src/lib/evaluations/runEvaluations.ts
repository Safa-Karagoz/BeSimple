import pLimit from 'p-limit';
import supabase from '@lib/utils/db/client';
import { callJudge } from '@lib/llm/callJudge';
import { CONCURRENCY_LIMIT, PROMPT_FIELDS } from '@lib/utils/constants';
import type { EvaluationRun, Judge, LLMProvider, RunStatus } from '@lib/types';

interface WorkItem {
  questionId: string;
  questionText: string;
  questionType: string;
  answer: Record<string, unknown>;
  rev: number;
  judge: Judge;
}

function rowToRun(row: Record<string, unknown>): EvaluationRun {
  return {
    id: row.id as string,
    queueId: row.queue_id as string,
    status: row.status as RunStatus,
    plannedCount: row.planned_count as number,
    completedCount: row.completed_count as number,
    failedCount: row.failed_count as number,
    startedAt: row.started_at as string,
    completedAt: row.completed_at as string | undefined,
  };
}

function rowToJudge(row: Record<string, unknown>): Judge {
  return {
    id: row.id as string,
    name: row.name as string,
    systemPrompt: row.system_prompt as string,
    provider: row.provider as LLMProvider,
    model: row.model as string,
    isActive: row.is_active as boolean,
    promptFields: (row.prompt_fields as string[]) ?? [...PROMPT_FIELDS],
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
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

  const judgeMap = new Map((judges ?? []).map((j) => [j.id, rowToJudge(j as Record<string, unknown>)]));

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
  try {
  let workQueue: WorkItem[];
  try {
    workQueue = await buildWorkQueue(queueId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to build work queue';
    console.error(`[evaluations] Build work queue failed for run ${runId}:`, msg);
    await supabase.from('evaluation_runs').update({ status: 'failed', completed_at: new Date().toISOString() }).eq('id', runId);
    return;
  }

  const limit = pLimit(CONCURRENCY_LIMIT);

  await Promise.all(
    workQueue.map((item) =>
      limit(async () => {
        // Check if run was cancelled before starting this evaluation
        const { data: currentRun } = await supabase
          .from('evaluation_runs')
          .select('status')
          .eq('id', runId)
          .single();

        if (currentRun?.status === 'cancelled') return;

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
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : String(err);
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
        }

        // Count from DB to avoid race conditions with concurrent workers
        const { count: doneCount } = await supabase
          .from('evaluations')
          .select('*', { count: 'exact', head: true })
          .eq('run_id', runId)
          .is('error', null);

        const { count: errCount } = await supabase
          .from('evaluations')
          .select('*', { count: 'exact', head: true })
          .eq('run_id', runId)
          .not('error', 'is', null);

        await supabase
          .from('evaluation_runs')
          .update({ completed_count: doneCount ?? 0, failed_count: errCount ?? 0 })
          .eq('id', runId);
      })
    )
  );

  // Final count from DB
  const { count: finalDone } = await supabase
    .from('evaluations')
    .select('*', { count: 'exact', head: true })
    .eq('run_id', runId)
    .is('error', null);

  const { count: finalErr } = await supabase
    .from('evaluations')
    .select('*', { count: 'exact', head: true })
    .eq('run_id', runId)
    .not('error', 'is', null);

  // Don't overwrite if already cancelled
  const { data: finalStatus } = await supabase
    .from('evaluation_runs')
    .select('status')
    .eq('id', runId)
    .single();

  if (finalStatus?.status === 'cancelled') {
    // Update counts but keep cancelled status
    await supabase
      .from('evaluation_runs')
      .update({ completed_count: finalDone ?? 0, failed_count: finalErr ?? 0 })
      .eq('id', runId);
    return;
  }

  const allFailed = (finalDone ?? 0) === 0 && (finalErr ?? 0) > 0;
  await supabase
    .from('evaluation_runs')
    .update({
      status: allFailed ? 'failed' : 'completed',
      completed_count: finalDone ?? 0,
      failed_count: finalErr ?? 0,
      completed_at: new Date().toISOString(),
    })
    .eq('id', runId);
  } catch (err) {
    console.error('[evaluations] Run execution failed unexpectedly:', err);
    try {
      await supabase
        .from('evaluation_runs')
        .update({ status: 'failed', completed_at: new Date().toISOString() })
        .eq('id', runId);
    } catch {
      // Don't throw if cleanup also fails
    }
  }
}

export async function cancelRun(runId: string): Promise<EvaluationRun> {
  const { data, error } = await supabase
    .from('evaluation_runs')
    .update({ status: 'cancelled', completed_at: new Date().toISOString() })
    .eq('id', runId)
    .eq('status', 'running')
    .select()
    .single();

  if (error) {
    const code = error.code === 'PGRST116' ? 404 : 500;
    throw Object.assign(new Error(code === 404 ? 'Run not found or not running' : error.message), { statusCode: code });
  }

  return rowToRun(data as Record<string, unknown>);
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

export interface RunWithVerdicts extends EvaluationRun {
  passCount: number;
  failCount: number;
  inconclusiveCount: number;
  errorCount: number;
  queueName?: string;
}

export interface RunsPage {
  runs: RunWithVerdicts[];
  total: number;
}

export async function listRunsWithVerdicts(queueId?: string, limit = 5, offset = 0): Promise<RunsPage> {
  let query = supabase
    .from('evaluation_runs')
    .select('*', { count: 'exact' })
    .order('started_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (queueId) {
    query = query.eq('queue_id', queueId);
  }

  const { data, error: rErr, count } = await query;

  if (rErr) throw Object.assign(new Error(rErr.message), { statusCode: 500 });

  const runs = (data ?? []).map((row) => rowToRun(row as Record<string, unknown>));
  if (runs.length === 0) return { runs: [], total: count ?? 0 };

  const runIds = runs.map((r) => r.id);

  // Fetch verdict counts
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

  // Fetch queue names if global query
  let queueNameMap = new Map<string, string>();
  if (!queueId) {
    const queueIds = [...new Set(runs.map((r) => r.queueId))];
    const { data: queues } = await supabase
      .from('queues')
      .select('id, name')
      .in('id', queueIds);
    queueNameMap = new Map((queues ?? []).map((q) => [q.id, q.name]));
  }

  return {
    runs: runs.map((run) => {
      const counts = verdictMap.get(run.id) ?? { pass: 0, fail: 0, inconclusive: 0, error: 0 };
      return {
        ...run,
        passCount: counts.pass,
        failCount: counts.fail,
        inconclusiveCount: counts.inconclusive,
        errorCount: counts.error,
        queueName: queueNameMap.get(run.queueId),
      };
    }),
    total: count ?? 0,
  };
}
