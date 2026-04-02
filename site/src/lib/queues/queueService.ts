import supabase from '@lib/utils/db/client';

export interface QuestionTemplate {
  templateId: string;
  questionText: string;
  questionType: string;
  instanceCount: number;
}

export interface QueueDetail {
  id: string;
  name: string;
  createdAt: string;
  submissionCount: number;
  templates: QuestionTemplate[];
}

export async function getQueueDetail(queueId: string): Promise<QueueDetail> {
  const { data: queue, error: qErr } = await supabase
    .from('queues')
    .select('id, name, created_at')
    .eq('id', queueId)
    .single();

  if (qErr) {
    console.error('[queues] Error fetching queue:', qErr);
    const code = qErr.code === 'PGRST116' ? 404 : 500;
    throw Object.assign(new Error(code === 404 ? 'Queue not found' : qErr.message), { statusCode: code });
  }

  const [subResult, questionResult] = await Promise.all([
    supabase.from('submissions').select('id').eq('queue_id', queueId),
    supabase.from('questions').select('template_id, question_text, question_type').eq('queue_id', queueId),
  ]);

  if (subResult.error) throw Object.assign(new Error(subResult.error.message), { statusCode: 500 });
  if (questionResult.error) throw Object.assign(new Error(questionResult.error.message), { statusCode: 500 });

  const templateMap = new Map<string, { questionText: string; questionType: string; count: number }>();
  for (const q of questionResult.data ?? []) {
    const existing = templateMap.get(q.template_id);
    if (existing) {
      existing.count++;
    } else {
      templateMap.set(q.template_id, {
        questionText: q.question_text,
        questionType: q.question_type,
        count: 1,
      });
    }
  }

  const templates: QuestionTemplate[] = Array.from(templateMap.entries()).map(
    ([templateId, { questionText, questionType, count }]) => ({
      templateId,
      questionText,
      questionType,
      instanceCount: count,
    })
  );

  return {
    id: queue.id,
    name: queue.name,
    createdAt: queue.created_at,
    submissionCount: subResult.data?.length ?? 0,
    templates,
  };
}
