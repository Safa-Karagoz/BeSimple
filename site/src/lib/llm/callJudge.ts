import { generateObject } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { z } from 'zod';
import { getEnvOptional } from '@lib/utils/envManager';
import { PROMPT_FIELDS } from '@lib/utils/constants';
import type { Judge, Verdict } from '@lib/types';

const verdictSchema = z.object({
  verdict: z.enum(['pass', 'fail', 'inconclusive']),
  reasoning: z.string(),
});

function getModel(judge: Judge) {
  switch (judge.provider) {
    case 'openai': {
      const apiKey = getEnvOptional('OPENAI_API_KEY');
      if (!apiKey) throw new Error('OPENAI_API_KEY is not set');
      return createOpenAI({ apiKey })(judge.model);
    }
    case 'anthropic': {
      const apiKey = getEnvOptional('ANTHROPIC_API_KEY');
      if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
      return createAnthropic({ apiKey })(judge.model);
    }
    case 'google': {
      const apiKey = getEnvOptional('GOOGLE_API_KEY');
      if (!apiKey) throw new Error('GOOGLE_API_KEY is not set');
      return createGoogleGenerativeAI({ apiKey })(judge.model);
    }
  }
}

export interface JudgeResult {
  verdict: Verdict;
  reasoning: string;
  rawResponse: Record<string, unknown>;
}

export async function callJudge(
  judge: Judge,
  questionText: string,
  answer: Record<string, unknown>,
  metadata: { questionType: string; rev: number }
): Promise<JudgeResult> {
  const fields = judge.promptFields ?? [...PROMPT_FIELDS];
  const parts: string[] = [];
  if (fields.includes('questionText')) parts.push(`Question: ${questionText}`);
  if (fields.includes('questionType')) parts.push(`Question Type: ${metadata.questionType}`);
  if (fields.includes('revision')) parts.push(`Revision: ${metadata.rev}`);
  if (fields.includes('answer')) parts.push(`Human's Answer: ${JSON.stringify(answer)}`);
  parts.push('', 'Evaluate whether the human\'s answer meets the rubric criteria.');
  const prompt = parts.join('\n');

  const result = await generateObject({
    model: getModel(judge),
    system: judge.systemPrompt,
    prompt,
    schema: verdictSchema,
  });

  return {
    verdict: result.object.verdict as Verdict,
    reasoning: result.object.reasoning,
    rawResponse: {
      finishReason: result.finishReason,
      usage: result.usage,
    },
  };
}
