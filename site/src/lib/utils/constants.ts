import type { LLMProvider, Verdict } from '@lib/types';

export const VERDICTS: Verdict[] = ['pass', 'fail', 'inconclusive'];


export const CONCURRENCY_LIMIT = 5;

export const LLM_PROVIDERS: LLMProvider[] = ['openai', 'anthropic', 'google'];

export const PROMPT_FIELDS = ['questionText', 'questionType', 'answer', 'revision'] as const;

export const PROMPT_FIELD_LABELS: Record<string, string> = {
  questionText: 'Question Text',
  questionType: 'Question Type',
  answer: 'Answer',
  revision: 'Revision',
};

export const PROVIDER_MODELS: Record<LLMProvider, string[]> = {
  openai: ['gpt-4o', 'gpt-4o-mini'],
  anthropic: ['claude-sonnet-4-20250514', 'claude-haiku-4-5-20251001'],
  google: ['gemini-2.0-flash', 'gemini-2.0-flash-lite'],
};
