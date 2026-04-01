/**
 * GET /api/evaluations — List evaluations with filters
 *
 * Query params: judge, question, verdict (all optional, multi-select)
 */
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      return res.status(501).json({ success: false, error: 'Not implemented' });
    default:
      return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
