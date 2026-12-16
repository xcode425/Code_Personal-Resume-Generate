import { invoke, isTauri } from '@tauri-apps/api/core';

export interface DeepSeekChatRequest {
  model: string;
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
  response_format: { type: 'json_object' };
  max_tokens: number;
  stream: false;
}

export interface DeepSeekChatResult {
  reply: string;
  checklist?: string[];
  followUps?: string[];
  jdMatchScore?: number | null;
  updatedResume?: Record<string, unknown> | null;
}

function requireDesktopApp() {
  if (!isTauri()) throw new Error('请在桌面版应用中使用 DeepSeek 功能。');
}

export async function hasDeepSeekKey(): Promise<boolean> {
  requireDesktopApp();
  return invoke<boolean>('has_deepseek_key');
}

export async function saveDeepSeekKey(apiKey: string): Promise<void> {
  requireDesktopApp();
  return invoke('save_deepseek_key', { apiKey });
}

export async function clearDeepSeekKey(): Promise<void> {
  requireDesktopApp();
  return invoke('clear_deepseek_key');
}

export async function testDeepSeekConnection(model: string): Promise<string> {
  requireDesktopApp();
  return invoke<string>('test_deepseek_connection', { model });
}

export async function deepSeekChat(request: DeepSeekChatRequest): Promise<DeepSeekChatResult> {
  requireDesktopApp();
  return invoke<DeepSeekChatResult>('deepseek_chat', { request });
}
