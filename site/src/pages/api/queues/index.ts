/**
 * GET /api/queues — List all queues with stats
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { listQueues } from '@lib/queues/listQueues';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET': {
      try {
        const queues = await listQueues();
        return res.status(200).json({ success: true, data: queues });
      } catch (error) {
        console.error('[api/queues] Error:', error);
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
