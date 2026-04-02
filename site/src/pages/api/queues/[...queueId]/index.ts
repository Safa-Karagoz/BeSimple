/**
 * Queue catch-all routes:
 *
 * GET    /api/queues/:id                — Queue detail
 * GET    /api/queues/:id/assignments    — List judge assignments
 * POST   /api/queues/:id/assignments    — Assign judge to template
 * DELETE /api/queues/:id/assignments    — Unassign judge
 * POST   /api/queues/:id/assignments-bulk — Bulk assign/clear all
 * POST   /api/queues/:id/runs           — Trigger evaluation run
 * GET    /api/queues/:id/runs           — Run history
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getQueueDetail } from '@lib/queues/queueService';
import { listAssignments, assignJudge, unassignJudge, assignJudgesToAll, clearAllAssignments } from '@lib/assignments/assignmentService';
import { startRun, executeRun, listRunsWithVerdicts } from '@lib/evaluations/runEvaluations';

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
          case 'GET': {
            const detail = await getQueueDetail(queueId);
            return res.status(200).json({ success: true, data: detail });
          }
          default:
            return res.status(405).json({ success: false, error: 'Method not allowed' });
        }
      }
      case 'assignments': {
        switch (req.method) {
          case 'GET': {
            const assignments = await listAssignments(queueId);
            return res.status(200).json({ success: true, data: assignments });
          }
          case 'POST': {
            const { templateId, judgeId } = req.body;
            if (!templateId || !judgeId) {
              return res.status(400).json({ success: false, error: 'templateId and judgeId are required' });
            }
            const assignment = await assignJudge(queueId, templateId, judgeId);
            return res.status(201).json({ success: true, data: assignment });
          }
          case 'DELETE': {
            const { templateId: tId, judgeId: jId } = req.body;
            if (!tId || !jId) {
              return res.status(400).json({ success: false, error: 'templateId and judgeId are required' });
            }
            await unassignJudge(queueId, tId, jId);
            return res.status(200).json({ success: true, data: {} });
          }
          default:
            return res.status(405).json({ success: false, error: 'Method not allowed' });
        }
      }
      case 'assignments-bulk': {
        switch (req.method) {
          case 'POST': {
            const { action, judgeIds } = req.body;
            if (action === 'assign-selected') {
              if (!Array.isArray(judgeIds) || judgeIds.length === 0) {
                return res.status(400).json({ success: false, error: 'judgeIds array is required' });
              }
              const result = await assignJudgesToAll(queueId, judgeIds);
              return res.status(200).json({ success: true, data: result });
            }
            if (action === 'clear-all') {
              const result = await clearAllAssignments(queueId);
              return res.status(200).json({ success: true, data: result });
            }
            return res.status(400).json({ success: false, error: 'Invalid action. Use assign-selected or clear-all' });
          }
          default:
            return res.status(405).json({ success: false, error: 'Method not allowed' });
        }
      }
      case 'runs': {
        switch (req.method) {
          case 'POST': {
            const run = await startRun(queueId);
            // Fire-and-forget: execute in background
            executeRun(run.id, queueId).catch((err) => {
              console.error('[api/queues] Run execution error:', err);
            });
            return res.status(201).json({ success: true, data: run });
          }
          case 'GET': {
            const limit = parseInt(req.query.limit as string) || 5;
            const offset = parseInt(req.query.offset as string) || 0;
            const page = await listRunsWithVerdicts(queueId, limit, offset);
            return res.status(200).json({ success: true, data: page });
          }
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
      const statusCode = (error as Error & { statusCode?: number }).statusCode ?? 500;
      return res.status(statusCode).json({ success: false, error: error.message });
    }
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
