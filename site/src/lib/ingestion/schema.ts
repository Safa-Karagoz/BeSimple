import { z } from 'zod';

const questionDataSchema = z.object({
  id: z.string().min(1),
  questionType: z.string().min(1),
  questionText: z.string().min(1),
});

const questionSchema = z.object({
  rev: z.number().int().optional().default(1),
  data: questionDataSchema,
});

const submissionSchema = z.object({
  id: z.string().min(1),
  queueId: z.string().min(1),
  labelingTaskId: z.string().optional(),
  createdAt: z.number(),
  questions: z.array(questionSchema).min(1),
  answers: z.record(z.string(), z.record(z.string(), z.unknown())),
});

export const uploadPayloadSchema = z.array(submissionSchema).min(1);

export type UploadPayload = z.infer<typeof uploadPayloadSchema>;
