import supabase from '@lib/utils/db/client';

export interface QueueWithStats {
  id: string;
  name: string;
  createdAt: string;
  submissionCount: number;
  templateCount: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
}

export async function listQueues(): Promise<QueueWithStats[]> {
  const { data: queues, error: qErr } = await supabase
    .from('queues')
    .select('id, name, created_at')
    .order('created_at', { ascending: false });

  if (qErr) {
    console.error('[queues] Error fetching queues:', qErr);
    throw Object.assign(new Error(qErr.message), { statusCode: 500 });
  }

  if (!queues || queues.length === 0) return [];

  const queueIds = queues.map((q) => q.id);

  const [subResult, tplResult, runResult] = await Promise.all([
    supabase.from('submissions').select('queue_id').in('queue_id', queueIds),
    supabase.from('questions').select('queue_id, template_id').in('queue_id', queueIds),
    supabase
      .from('evaluation_runs')
      .select('queue_id, started_at, status')
      .in('queue_id', queueIds)
      .order('started_at', { ascending: false }),
  ]);

  if (subResult.error) throw Object.assign(new Error(subResult.error.message), { statusCode: 500 });
  if (tplResult.error) throw Object.assign(new Error(tplResult.error.message), { statusCode: 500 });
  if (runResult.error) throw Object.assign(new Error(runResult.error.message), { statusCode: 500 });

  const subCountMap = new Map<string, number>();
  for (const s of subResult.data ?? []) {
    subCountMap.set(s.queue_id, (subCountMap.get(s.queue_id) ?? 0) + 1);
  }

  const tplCountMap = new Map<string, Set<string>>();
  for (const t of tplResult.data ?? []) {
    if (!tplCountMap.has(t.queue_id)) tplCountMap.set(t.queue_id, new Set());
    tplCountMap.get(t.queue_id)!.add(t.template_id);
  }

  const latestRunMap = new Map<string, { startedAt: string; status: string }>();
  for (const r of runResult.data ?? []) {
    if (!latestRunMap.has(r.queue_id)) {
      latestRunMap.set(r.queue_id, { startedAt: r.started_at, status: r.status });
    }
  }

  return queues.map((q) => ({
    id: q.id,
    name: q.name,
    createdAt: q.created_at,
    submissionCount: subCountMap.get(q.id) ?? 0,
    templateCount: tplCountMap.get(q.id)?.size ?? 0,
    lastRunAt: latestRunMap.get(q.id)?.startedAt ?? null,
    lastRunStatus: latestRunMap.get(q.id)?.status ?? null,
  }));
}
