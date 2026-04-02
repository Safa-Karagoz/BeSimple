import supabase from '@lib/utils/db/client';
import { uploadPayloadSchema } from '@lib/ingestion/schema';

export interface IngestResult {
  queues: number;
  submissions: number;
  submissions_new: number;
  submissions_updated: number;
  questions: number;
  questions_new: number;
  questions_updated: number;
}

export async function ingestSubmissions(body: unknown): Promise<IngestResult> {
  const parsed = uploadPayloadSchema.parse(body);

  const { data, error } = await supabase.rpc('ingest_submissions', {
    payload: parsed,
  });

  if (error) {
    console.error('[ingestion] Supabase RPC error:', error);
    throw Object.assign(new Error(error.message), { statusCode: 500 });
  }

  return data as IngestResult;
}
