import type {
  GenerateReplyRequest,
  GenerateReplyResponse,
  LanguageOption,
  ToneOption,
} from '../types.ts';
import { authFetch } from './firebase.ts';

export async function generateAIReply(
  payload: GenerateReplyRequest,
): Promise<GenerateReplyResponse> {
  const response = await authFetch('/api/ai/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<GenerateReplyResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `AI request failed (${response.status}).`);
  }
  if (!data.reply) {
    throw new Error('AI returned an empty reply.');
  }
  return {
    reply: data.reply,
    model: data.model || 'gemini-4-hydrogen',
    latencyMs: data.latencyMs ?? 0,
  };
}

export async function generateDemoReply(params: {
  customerMessage: string;
  language: LanguageOption;
  tone: ToneOption;
}): Promise<GenerateReplyResponse> {
  const response = await fetch('/api/ai/demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<GenerateReplyResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Demo request failed (${response.status}).`);
  }
  if (!data.reply) {
    throw new Error('Demo AI returned an empty reply.');
  }
  return {
    reply: data.reply,
    model: data.model || 'gemini-4-hydrogen',
    latencyMs: data.latencyMs ?? 0,
  };
}
