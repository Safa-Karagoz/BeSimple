/* ————————— Shared Literals ————————— */

export type Verdict = 'pass' | 'fail' | 'inconclusive';
export type RunStatus = 'running' | 'completed' | 'failed' | 'cancelled';
export type LLMProvider = 'openai' | 'anthropic' | 'google';

/* ————————— Queues ————————— */

export interface Queue {
  id: string;
  name: string;
  createdAt: string;
}

/* ————————— Submissions ————————— */

export interface Submission {
  id: string;
  queueId: string;
  labelingTaskId?: string;
  rawJson: Record<string, unknown>;
  createdAt: string;
}

/* ————————— Questions ————————— */

export interface Question {
  id: string;
  submissionId: string;
  queueId: string;
  templateId: string;
  questionType: string;
  questionText: string;
  answer: Record<string, unknown>;
  rev: number;
}

/* ————————— Judges ————————— */

export interface Judge {
  id: string;
  name: string;
  systemPrompt: string;
  provider: LLMProvider;
  model: string;
  isActive: boolean;
  promptFields: string[];
  createdAt: string;
  updatedAt: string;
}

/* ————————— Assignments ————————— */

export interface JudgeAssignment {
  id: string;
  queueId: string;
  templateId: string;
  judgeId: string;
  createdAt: string;
}

/* ————————— Evaluation Runs ————————— */

export interface EvaluationRun {
  id: string;
  queueId: string;
  status: RunStatus;
  plannedCount: number;
  completedCount: number;
  failedCount: number;
  startedAt: string;
  completedAt?: string;
}

/* ————————— Evaluations ————————— */

export interface Evaluation {
  id: string;
  runId: string;
  questionId: string;
  judgeId: string;
  verdict?: Verdict;
  reasoning?: string;
  rawResponse?: Record<string, unknown>;
  error?: string;
  createdAt: string;
}
