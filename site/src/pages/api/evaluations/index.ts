/**
 * GET /api/evaluations?queueId=X — List evaluations for a queue
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { listEvaluations } from '@lib/evaluations/evaluationService';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET': {
      try {
        const queueId = req.query.queueId;
        if (typeof queueId !== 'string') {
          return res.status(400).json({ success: false, error: 'queueId query param is required' });
        }
        const evaluations = await listEvaluations(queueId);
        return res.status(200).json({ success: true, data: evaluations });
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
