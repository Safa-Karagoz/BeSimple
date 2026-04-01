/**
 * Judge catch-all routes:
 *
 * GET   /api/judges/:id — Judge detail
 * PUT   /api/judges/:id — Update judge
 * PATCH /api/judges/:id — Toggle active
 */
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const segments = req.query.judgeId;
  if (!Array.isArray(segments) || segments.length === 0) {
    return res.status(400).json({ success: false, error: 'Invalid route' });
  }

  const [judgeId] = segments;

  try {
    switch (req.method) {
      case 'GET':
      case 'PUT':
      case 'PATCH':
        return res.status(501).json({ success: false, error: `Not implemented: ${req.method} judge ${judgeId}` });
      default:
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('[api/judges] Error:', error);
    if (error instanceof Error) {
      const statusCode = (error as Error & { statusCode?: number }).statusCode || 400;
      return res.status(statusCode).json({ success: false, error: error.message });
    }
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
