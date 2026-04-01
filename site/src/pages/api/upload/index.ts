/**
 * POST /api/upload — Ingest a JSON file of submissions
 *
 * Body: parsed JSON array of submissions
 * Returns: { success, data: { queues, submissions, questions } }
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { ingestSubmissions } from '@lib/ingestion/ingestSubmissions';

export const config = {
  api: { bodyParser: { sizeLimit: '100mb' } },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'POST': {
      try {
        const result = await ingestSubmissions(req.body);
        return res.status(200).json({ success: true, data: result });
      } catch (error) {
        console.error('[api/upload] Error:', error);

        if (error && typeof error === 'object' && 'issues' in error) {
          return res.status(400).json({
            success: false,
            error: 'Validation failed',
            details: (error as { issues: unknown[] }).issues,
          });
        }

        if (error instanceof Error) {
          const statusCode = (error as Error & { statusCode?: number }).statusCode ?? 400;
          return res.status(statusCode).json({ success: false, error: error.message });
        }

        return res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
    default:
      return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
