import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/parse-task', async (req, res) => {
    const { text, referenceDate, nowIso } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length < 2) {
      res.status(400).json({ error: 'Vazifa matni kamida 2 ta belgidan iborat bo‘lishi kerak.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY sozlanmagan. AI tahlili uchun Settings > Secrets bo‘limida kalitni tekshiring.',
      });
      return;
    }

    const safeRefDate = typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
      ? referenceDate
      : new Date().toISOString().slice(0, 10);
    const safeNowIso = typeof nowIso === 'string' ? nowIso : new Date().toISOString();

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You extract structured task fields from natural language (Uzbek, Russian, or English). ' +
          'Return valid JSON matching the schema. ' +
          'Estimate realistic durationMinutes (between 15 and 240, multiples of 15 preferred). ' +
          'Convert relative dates like "bugun" (today), "ertaga" (tomorrow), "indin" (+2 days) using referenceDate and nowIso. ' +
          'Output deadline in local ISO format YYYY-MM-DDTHH:MM (e.g. 2026-12-17T16:00). ' +
          'Choose priority from: low, medium, high, critical. ' +
          'Provide a concise Uzbek title and short category (Ish, O‘qish, Loyiha, Shaxsiy, Uchrashuv).',
        input: `Hozirgi vaqt: ${safeNowIso}. Reja sanasi: ${safeRefDate}.\nFoydalanuvchi matni: "${text.trim().slice(0, 500)}"`,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short clear task title in Uzbek' },
              description: { type: 'string', description: 'Brief context or notes in Uzbek' },
              deadline: { type: 'string', description: 'Deadline as YYYY-MM-DDTHH:MM' },
              durationMinutes: { type: 'integer', description: 'Duration in minutes (5..480)' },
              priority: {
                type: 'string',
                enum: ['low', 'medium', 'high', 'critical'],
              },
              category: { type: 'string', description: 'Short category label in Uzbek' },
            },
            required: ['title', 'deadline', 'durationMinutes', 'priority', 'category'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'AI javobi bo‘sh qaytdi. Qaytadan urinib ko‘ring.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({ task: parsed });
    } catch (error: unknown) {
      console.error('Gemini parse-task error:', error);
      const message = error instanceof Error ? error.message : 'AI tahlilida xatolik yuz berdi.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/schedule-insight', async (req, res) => {
    const { date, blocks, unscheduled, busyMinutes, freeMinutes } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY sozlanmagan. AI tavsiyasi uchun Settings > Secrets bo‘limida kalitni tekshiring.',
      });
      return;
    }

    try {
      const promptPayload = JSON.stringify({
        date,
        busyMinutes,
        freeMinutes,
        scheduledTasks: Array.isArray(blocks)
          ? blocks
              .filter((b: { kind?: string }) => b.kind === 'task')
              .map((b: { startTime?: string; endTime?: string; risk?: string; task?: { title?: string; priority?: string; deadline?: string } }) => ({
                time: `${b.startTime}-${b.endTime}`,
                title: b.task?.title,
                priority: b.task?.priority,
                deadline: b.task?.deadline,
                risk: b.risk,
              }))
          : [],
        unscheduledTasks: Array.isArray(unscheduled)
          ? unscheduled.map((u: { risk?: string; reason?: string; task?: { title?: string; durationMinutes?: number } }) => ({
              title: u.task?.title,
              durationMinutes: u.task?.durationMinutes,
              risk: u.risk,
              reason: u.reason,
            }))
          : [],
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'Siz shaxsiy vaqt va vazifalarni rejalashtirish bo‘yicha yordamchisiz. ' +
          'Javobni faqat o‘zbek tilida (lotin yozuvida), aniq, amaliy va qisqa qilib bering. ' +
          'Kechikish xavfi bor vazifalar va bo‘sh vaqt taqsimoti bo‘yicha 2-3 ta konkret tavsiya yozing.',
        input: `Kunlik reja ma’lumotlari:\n${promptPayload}`,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string', description: '1-2 sentence assessment of today plan in Uzbek' },
              recommendations: {
                type: 'array',
                items: { type: 'string' },
                description: '2-3 actionable recommendations in Uzbek',
              },
              focusTip: { type: 'string', description: '1 short time-management focus tip in Uzbek' },
            },
            required: ['summary', 'recommendations', 'focusTip'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'AI tavsiyasi bo‘sh qaytdi.' });
        return;
      }

      const insight = JSON.parse(raw);
      res.json({ insight });
    } catch (error: unknown) {
      console.error('Gemini schedule-insight error:', error);
      const message = error instanceof Error ? error.message : 'AI tavsiyasini olishda xatolik yuz berdi.';
      res.status(502).json({ error: message });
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
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VaqtReja server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
