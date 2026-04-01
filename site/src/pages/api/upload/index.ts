/**
 * POST /api/upload — Ingest a JSON file of submissions
 *
 * Body: parsed JSON array of submissions
 * Returns: { success, data: { queues, submissions, questions } }
 */
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'POST':
      return res.status(501).json({ success: false, error: 'Not implemented' });
    default:
      return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
