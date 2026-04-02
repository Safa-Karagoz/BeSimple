import type { LLMProvider, Verdict, RunStatus } from '@lib/types';

export const VERDICTS: Verdict[] = ['pass', 'fail', 'inconclusive'];

export const RUN_STATUSES: RunStatus[] = ['running', 'completed', 'failed', 'cancelled'];

export const CONCURRENCY_LIMIT = 5;

export const LLM_PROVIDERS: LLMProvider[] = ['openai', 'anthropic', 'google'];

export const PROVIDER_MODELS: Record<LLMProvider, string[]> = {
  openai: ['gpt-4o', 'gpt-4o-mini'],
  anthropic: ['claude-sonnet-4-20250514', 'claude-haiku-4-5-20251001'],
  google: ['gemini-1.5-pro', 'gemini-1.5-flash'],
};
