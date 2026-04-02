import supabase from '@lib/utils/db/client';
import { toCamelCase } from '@lib/utils/formatters';
import type { JudgeAssignment } from '@lib/types';

function rowToAssignment(row: Record<string, unknown>): JudgeAssignment {
  return toCamelCase(row) as unknown as JudgeAssignment;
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
