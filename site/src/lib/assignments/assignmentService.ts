import supabase from '@lib/utils/db/client';
import type { JudgeAssignment } from '@lib/types';

function rowToAssignment(row: Record<string, unknown>): JudgeAssignment {
  return {
    id: row.id as string,
    queueId: row.queue_id as string,
    templateId: row.template_id as string,
    judgeId: row.judge_id as string,
    createdAt: row.created_at as string,
  };
}

export async function listAssignments(queueId: string): Promise<JudgeAssignment[]> {
  const { data, error } = await supabase
    .from('judge_assignments')
    .select('*')
    .eq('queue_id', queueId);

  if (error) {
    console.error('[assignments] Error listing:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }

  return (data ?? []).map((row) => rowToAssignment(row as Record<string, unknown>));
}

export async function assignJudge(
  queueId: string,
  templateId: string,
  judgeId: string
): Promise<JudgeAssignment> {
  const { data, error } = await supabase
    .from('judge_assignments')
    .insert({ queue_id: queueId, template_id: templateId, judge_id: judgeId })
    .select()
    .single();

  if (error) {
    console.error('[assignments] Error assigning:', error);
    const code = error.code === '23505' ? 409 : 500;
    throw Object.assign(
      new Error(code === 409 ? 'Judge already assigned to this template' : error.message),
      { statusCode: code }
    );
  }

  return rowToAssignment(data as Record<string, unknown>);
}

export async function unassignJudge(
  queueId: string,
  templateId: string,
  judgeId: string
): Promise<void> {
  const { error } = await supabase
    .from('judge_assignments')
    .delete()
    .eq('queue_id', queueId)
    .eq('template_id', templateId)
    .eq('judge_id', judgeId);

  if (error) {
    console.error('[assignments] Error unassigning:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }
}

export async function assignJudgesToAll(queueId: string, judgeIds: string[]): Promise<{ count: number }> {
  if (judgeIds.length === 0) return { count: 0 };

  const { data: questions, error: qErr } = await supabase
    .from('questions')
    .select('template_id')
    .eq('queue_id', queueId);

  if (qErr) throw Object.assign(new Error(qErr.message), { statusCode: 500 });

  const templateIds = [...new Set((questions ?? []).map((q) => q.template_id))];
  if (templateIds.length === 0) return { count: 0 };

  const rows = templateIds.flatMap((templateId) =>
    judgeIds.map((judgeId) => ({
      queue_id: queueId,
      template_id: templateId,
      judge_id: judgeId,
    }))
  );

  const { error: insertErr } = await supabase
    .from('judge_assignments')
    .upsert(rows, { onConflict: 'queue_id,template_id,judge_id', ignoreDuplicates: true });

  if (insertErr) {
    console.error('[assignments] Error bulk assigning:', insertErr);
    throw Object.assign(new Error(insertErr.message), { statusCode: 500 });
  }

  return { count: rows.length };
}

export async function clearAllAssignments(queueId: string): Promise<{ count: number }> {
  const { data, error } = await supabase
    .from('judge_assignments')
    .delete()
    .eq('queue_id', queueId)
    .select('id');

  if (error) {
    console.error('[assignments] Error clearing:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }

  return { count: data?.length ?? 0 };
}
