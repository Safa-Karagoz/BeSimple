/**
 * GET /api/evaluations/:runId — Run status (for polling)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getRunStatus } from '@lib/evaluations/runEvaluations';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const segments = req.query.runId;
  if (!Array.isArray(segments) || segments.length === 0) {
    return res.status(400).json({ success: false, error: 'Invalid route' });
  }

  const [runId] = segments;

  try {
    switch (req.method) {
      case 'GET': {
        const run = await getRunStatus(runId);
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
