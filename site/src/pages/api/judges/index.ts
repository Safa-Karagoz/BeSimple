/**
 * GET  /api/judges — List all judges
 * POST /api/judges — Create a judge
 */
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
    case 'POST':
      return res.status(501).json({ success: false, error: 'Not implemented' });
    default:
      return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
