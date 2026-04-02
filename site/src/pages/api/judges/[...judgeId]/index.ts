/**
 * Judge catch-all routes:
 *
 * GET   /api/judges/:id — Judge detail
 * PUT   /api/judges/:id — Update judge
 * PATCH /api/judges/:id — Toggle active
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getJudge, updateJudge, toggleJudge } from '@lib/judges/judgeService';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const segments = req.query.judgeId;
  if (!Array.isArray(segments) || segments.length === 0) {
    return res.status(400).json({ success: false, error: 'Invalid route' });
  }

  const [judgeId] = segments;

  try {
    switch (req.method) {
      case 'GET': {
        const judge = await getJudge(judgeId);
        return res.status(200).json({ success: true, data: judge });
      }
      case 'PUT': {
        const judge = await updateJudge(judgeId, req.body);
        return res.status(200).json({ success: true, data: judge });
      }
      case 'PATCH': {
        const judge = await toggleJudge(judgeId);
        return res.status(200).json({ success: true, data: judge });
      }
      default:
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('[api/judges] Error:', error);

    if (error && typeof error === 'object' && 'issues' in error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: (error as { issues: unknown[] }).issues,
      });
    }

    if (error instanceof Error) {
      const statusCode = (error as Error & { statusCode?: number }).statusCode ?? 500;
      return res.status(statusCode).json({ success: false, error: error.message });
    }

    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
