/**
 * GET   /api/evaluations/:runId — Run status + evaluations
 * PATCH /api/evaluations/:runId — Cancel run
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getRunStatus, cancelRun } from '@lib/evaluations/runEvaluations';
import { listEvaluations } from '@lib/evaluations/evaluationService';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const segments = req.query.runId;
  if (!Array.isArray(segments) || segments.length === 0) {
    return res.status(400).json({ success: false, error: 'Invalid route' });
  }

  const [runId] = segments;

  try {
    switch (req.method) {
      case 'GET': {
        const [run, evaluations] = await Promise.all([
          getRunStatus(runId),
          listEvaluations(runId),
        ]);
        return res.status(200).json({ success: true, data: { run, evaluations } });
      }
      case 'PATCH': {
        const run = await cancelRun(runId);
        return res.status(200).json({ success: true, data: run });
      }
      default:
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('[api/evaluations] Error:', error);
    if (error instanceof Error) {
      const statusCode = (error as Error & { statusCode?: number }).statusCode || 400;
      return res.status(statusCode).json({ success: false, error: error.message });
    }
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
