import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorStatusAndMessage(err: unknown): { status: number; message: string } {
  const raw = err as { status?: number; message?: string; error?: { code?: number; message?: string } };
  const status = raw?.status || raw?.error?.code || 500;
  const message = raw?.error?.message || raw?.message || '请求 Gemini 服务时发生未知错误';
  return { status: status >= 400 && status < 600 ? status : 500, message };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const client = getGeminiClient();
    res.json({
      ok: true,
      geminiConfigured: Boolean(client),
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/ai/test', async (_req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        ok: false,
        error: '未检测到服务端 GEMINI_API_KEY，请在 AI Studio Secrets 面板中配置密钥。',
      });
      return;
    }

    const started = Date.now();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: 'Reply with OK in JSON.',
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: { type: Type.STRING },
            },
            required: ['status'],
          },
        },
      });
      const latencyMs = Date.now() - started;
      res.json({
        ok: true,
        model: 'gemini-4-hydrogen',
        latencyMs,
        text: response.text || '{"status":"OK"}',
      });
    } catch (err) {
      const { status, message } = extractErrorStatusAndMessage(err);
      res.status(status).json({ ok: false, error: message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: '未检测到服务端 GEMINI_API_KEY，请先在 Settings > Secrets 中配置有效密钥后再使用 AI 对话生成。',
      });
      return;
    }

    const {
      message,
      history = [],
      profileContext = {},
      currentResume = {},
      templateStyle = '一页极简版',
    } = req.body || {};

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: '请输入有效的对话内容。' });
      return;
    }

    const systemInstruction = `你是 Resume Agent（智能简历定制助手）。
你的核心职责是结合用户的个人资料库（基本信息、教育背景、实习经历、项目经历、荣誉奖项、语言技能与已关联附件）以及目标岗位需求/JD，为用户提供精准的中文简历优化建议，并同步更新右侧实时简历预览数据。

重要约束：
1. 必须严格基于用户资料库与对话上下文进行提炼和改写，不可凭空捏造不存在的学历或公司。
2. 遵循 STAR 法则（情境-任务-行动-结果）优化工作与项目描述，突出可量化指标。
3. 保持极简、专业、克制的中文书面表达；模板风格当前为：「${templateStyle}」。
4. 每次回复必须以 JSON 返回，包含：
   - reply: 面向用户的简洁说明（2~4句话）
   - jdMatchScore: 0 到 100 的整数，评估当前简历与目标岗位的匹配度
   - shouldUpdateResume: 布尔值，若本次回答优化/改写了简历内容则为 true
   - updatedResume: 若 shouldUpdateResume 为 true，返回更新后的完整简历对象（保留未修改字段），结构包含 targetRole, headerMeta, education, experiences, projects, skills, summary。`;

    const conversationSummary = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? '用户' : 'Agent'}: ${m.text || ''}`)
          .join('\n')
      : '';

    const prompt = `【用户个人资料库摘要】
${JSON.stringify(profileContext, null, 2)}

【当前右侧简历预览内容】
${JSON.stringify(currentResume, null, 2)}

【近期对话记录】
${conversationSummary || '（新对话）'}

【用户最新指令】
${message}`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              jdMatchScore: { type: Type.INTEGER },
              shouldUpdateResume: { type: Type.BOOLEAN },
              updatedResume: {
                type: Type.OBJECT,
                properties: {
                  targetRole: { type: Type.STRING },
                  headerMeta: { type: Type.STRING },
                  education: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        school: { type: Type.STRING },
                        degree: { type: Type.STRING },
                        period: { type: Type.STRING },
                        detail: { type: Type.STRING },
                      },
                      required: ['school', 'degree', 'period'],
                    },
                  },
                  experiences: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        period: { type: Type.STRING },
                        desc: { type: Type.STRING },
                        tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['title', 'period', 'desc'],
                    },
                  },
                  projects: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        period: { type: Type.STRING },
                        desc: { type: Type.STRING },
                        tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['title', 'period', 'desc'],
                    },
                  },
                  skills: { type: Type.STRING },
                  summary: { type: Type.STRING },
                },
              },
            },
            required: ['reply', 'jdMatchScore', 'shouldUpdateResume'],
          },
        },
      });

      const rawText = (response.text || '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const { status, message: errMsg } = extractErrorStatusAndMessage(err);
      res.status(status).json({ error: errMsg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Resume Agent server running at http://localhost:${PORT}`);
  });
}

startServer();