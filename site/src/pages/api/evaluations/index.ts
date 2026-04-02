/**
 * GET /api/evaluations                — List all runs with verdicts
 * GET /api/evaluations?queueId=X      — List runs for a specific queue
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { listRunsWithVerdicts } from '@lib/evaluations/runEvaluations';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET': {
      try {
        const queueId = typeof req.query.queueId === 'string' ? req.query.queueId : undefined;
        const limit = parseInt(req.query.limit as string) || 5;
        const offset = parseInt(req.query.offset as string) || 0;
        const page = await listRunsWithVerdicts(queueId, limit, offset);
        return res.status(200).json({ success: true, data: page });
      } catch (error) {
        console.error('[api/evaluations] Error:', error);
        if (error instanceof Error) {
          const statusCode = (error as Error & { statusCode?: number }).statusCode ?? 500;
          return res.status(statusCode).json({ success: false, error: error.message });
        }
        return res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
    default:
      return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
