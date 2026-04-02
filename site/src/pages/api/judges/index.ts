/**
 * GET  /api/judges — List all judges
 * POST /api/judges — Create a judge
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { listJudges, createJudge } from '@lib/judges/judgeService';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    switch (req.method) {
      case 'GET': {
        const judges = await listJudges();
        return res.status(200).json({ success: true, data: judges });
      }
      case 'POST': {
        const judge = await createJudge(req.body);
        return res.status(201).json({ success: true, data: judge });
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
