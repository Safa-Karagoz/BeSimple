/**
 * Queue catch-all routes:
 *
 * GET    /api/queues/:id                — Queue detail
 * GET    /api/queues/:id/assignments    — List judge assignments
 * POST   /api/queues/:id/assignments    — Assign judge to template
 * DELETE /api/queues/:id/assignments    — Unassign judge
 * POST   /api/queues/:id/runs           — Trigger evaluation run
 * GET    /api/queues/:id/runs           — Run history
 */
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const segments = req.query.queueId;
  if (!Array.isArray(segments) || segments.length === 0) {
    return res.status(400).json({ success: false, error: 'Invalid route' });
  }

  const [queueId, subAction] = segments;

  try {
    switch (subAction) {
      case undefined: {
        switch (req.method) {
          case 'GET':
            return res.status(501).json({ success: false, error: `Not implemented: GET queue ${queueId}` });
          default:
            return res.status(405).json({ success: false, error: 'Method not allowed' });
        }
      }
      case 'assignments': {
        switch (req.method) {
          case 'GET':
          case 'POST':
          case 'DELETE':
            return res.status(501).json({ success: false, error: `Not implemented: ${req.method} assignments` });
          default:
            return res.status(405).json({ success: false, error: 'Method not allowed' });
        }
      }
      case 'runs': {
        switch (req.method) {
          case 'GET':
          case 'POST':
            return res.status(501).json({ success: false, error: `Not implemented: ${req.method} runs` });
          default:
            return res.status(405).json({ success: false, error: 'Method not allowed' });
        }
      }
      default:
        return res.status(404).json({ success: false, error: 'Not found' });
    }
  } catch (error) {
    console.error('[api/queues] Error:', error);
    if (error instanceof Error) {
      const statusCode = (error as Error & { statusCode?: number }).statusCode || 400;
      return res.status(statusCode).json({ success: false, error: error.message });
    }
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
