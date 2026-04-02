import { z } from 'zod';

export const createJudgeSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  systemPrompt: z.string().min(1, 'System prompt is required'),
  provider: z.enum(['openai', 'anthropic', 'google']),
  model: z.string().min(1, 'Model is required'),
});

export const updateJudgeSchema = createJudgeSchema.partial();

export type CreateJudgeInput = z.infer<typeof createJudgeSchema>;
export type UpdateJudgeInput = z.infer<typeof updateJudgeSchema>;
