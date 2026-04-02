import supabase from '@lib/utils/db/client';
import { toSnakeCase } from '@lib/utils/formatters';
import { PROMPT_FIELDS } from '@lib/utils/constants';
import { createJudgeSchema, updateJudgeSchema } from '@lib/judges/schema';
import type { Judge, LLMProvider } from '@lib/types';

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

export async function listJudges(): Promise<Judge[]> {
  const { data, error } = await supabase
    .from('judges')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[judges] Error listing:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }

  return (data ?? []).map((row) => rowToJudge(row as Record<string, unknown>));
}

export async function getJudge(id: string): Promise<Judge> {
  const { data, error } = await supabase
    .from('judges')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('[judges] Error fetching:', error);
    const code = error.code === 'PGRST116' ? 404 : 500;
    throw Object.assign(new Error(code === 404 ? 'Judge not found' : error.message), { statusCode: code });
  }

  return rowToJudge(data as Record<string, unknown>);
}

export async function createJudge(body: unknown): Promise<Judge> {
  const parsed = createJudgeSchema.parse(body);

  const { data, error } = await supabase
    .from('judges')
    .insert(toSnakeCase(parsed))
    .select()
    .single();

  if (error) {
    console.error('[judges] Error creating:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }

  return rowToJudge(data as Record<string, unknown>);
}

export async function updateJudge(id: string, body: unknown): Promise<Judge> {
  const parsed = updateJudgeSchema.parse(body);

  if (Object.keys(parsed).length === 0) {
    throw Object.assign(new Error('No fields to update'), { statusCode: 400 });
  }

  const { data, error } = await supabase
    .from('judges')
    .update(toSnakeCase(parsed))
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('[judges] Error updating:', error);
    const code = error.code === 'PGRST116' ? 404 : 500;
    throw Object.assign(new Error(code === 404 ? 'Judge not found' : error.message), { statusCode: code });
  }

  return rowToJudge(data as Record<string, unknown>);
}

export async function toggleJudge(id: string): Promise<Judge> {
  const judge = await getJudge(id);

  const { data, error } = await supabase
    .from('judges')
    .update({ is_active: !judge.isActive })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('[judges] Error toggling:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }

  return rowToJudge(data as Record<string, unknown>);
}
