import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  TKA_QUESTIONS,
  getPointsForDifficulty,
  type DifficultyLevel,
  type TkaQuestion,
} from './src/shared/questions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const questionMap = new Map<string, TkaQuestion>(TKA_QUESTIONS.map((q) => [q.id, q]));

interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

interface TopicStatInput {
  subject: 'bahasa_indonesia' | 'matematika';
  topic: string;
  answered: number;
  correct: number;
  accuracy: number;
}

interface ClientQuestionContext {
  id: string;
  subject: 'bahasa_indonesia' | 'matematika';
  subjectLabel: string;
  topic: string;
  cognitiveLevel: string;
  type: 'single' | 'multiple';
  stimulus?: { title: string; paragraphs?: string[] };
  prompt: string;
  options: Array<{ id: string; label: string; text: string }>;
  conceptSummary: string;
  correctOptionIds?: string[];
  explanation?: string;
}

function formatStimulusText(
  stimulus?: {
    title: string;
    paragraphs?: string[];
    table?: { headers: string[]; rows: string[][] };
  }
): string {
  if (!stimulus) return '';
  const parts: string[] = [`Stimulus (${stimulus.title}):`];
  if (stimulus.paragraphs?.length) {
    parts.push(...stimulus.paragraphs);
  }
  if (stimulus.table) {
    parts.push(`Kolom: ${stimulus.table.headers.join(' | ')}`);
    for (const row of stimulus.table.rows) {
      parts.push(row.join(' | '));
    }
  }
  return parts.join('\n');
}

function extractGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string };
  const rawMessage = errObj?.message || 'Terjadi gangguan saat menghubungi layanan AI.';
  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID') || errObj?.status === 403) {
    return {
      status: 503,
      message: 'Kunci API Gemini belum aktif atau tidak valid. Silakan periksa panel Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    return {
      status: 429,
      message: 'Kuota layanan AI sedang penuh. Coba beberapa saat lagi.',
    };
  }
  return {
    status: 502,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/location/reverse-geocode', async (req, res) => {
    try {
      const lat = Number(req.body?.lat);
      const lng = Number(req.body?.lng);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({ error: 'Koordinat GPS tidak valid.' });
        return;
      }

      const pickCity = (address: Record<string, unknown> | undefined): string => {
        if (!address) return '';
        const candidates = [
          address.city,
          address.town,
          address.municipality,
          address.county,
          address.state_district,
          address.city_district,
          address.regency,
          address.village,
        ];
        for (const item of candidates) {
          if (typeof item === 'string' && item.trim().length >= 2) {
            return item.trim().replace(/\s+/g, ' ').slice(0, 60);
          }
        }
        return '';
      };

      // Coordinates are used strictly in-memory for city lookup and never stored or logged.
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat.toFixed(4)
        )}&lon=${encodeURIComponent(lng.toFixed(4))}&zoom=10&accept-language=id`;
        const nomRes = await fetch(nomUrl, {
          headers: {
            'User-Agent': 'SiapTKA-App/1.0 (https://siaptka.app)',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        });

        if (nomRes.ok) {
          const nomData = (await nomRes.json()) as {
            address?: Record<string, unknown>;
            name?: string;
          };
          const city = pickCity(nomData.address) || (typeof nomData.name === 'string' ? nomData.name.trim().slice(0, 60) : '');
          const province =
            typeof nomData.address?.state === 'string'
              ? nomData.address.state.trim().slice(0, 60)
              : typeof nomData.address?.country === 'string'
              ? nomData.address.country.trim().slice(0, 60)
              : '';
          if (city.length >= 2) {
            res.json({ city, province, source: 'gps' });
            return;
          }
        }
      } catch {
        // Fallback below if Nominatim is unavailable or rate-limited
      }

      const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        lat.toFixed(4)
      )}&longitude=${encodeURIComponent(lng.toFixed(4))}&localityLanguage=id`;
      const bdcRes = await fetch(bdcUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });

      if (!bdcRes.ok) {
        res.status(502).json({ error: 'Layanan pembacaan kota sedang sibuk. Coba beberapa saat lagi.' });
        return;
      }

      const bdcData = (await bdcRes.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      const fallbackCity = (bdcData.city || bdcData.locality || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const fallbackProvince = (bdcData.principalSubdivision || bdcData.countryName || '').trim().slice(0, 60);

      if (fallbackCity.length < 2) {
        res.status(404).json({ error: 'Nama kota tidak ditemukan dari koordinat GPS. Pastikan GPS aktif dan coba lagi.' });
        return;
      }

      res.json({ city: fallbackCity, province: fallbackProvince, source: 'gps' });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi layanan lokasi. Pastikan koneksi internet aktif.' });
    }
  });

  app.post('/api/ai/tutor-chat', async (req, res) => {
    try {
      const {
        questionId,
        questionContext,
        message,
        history = [],
        isAnswerSaved = false,
        selectedOptionIds = [],
      } = req.body ?? {};

      if (typeof message !== 'string' || message.trim().length === 0 || message.trim().length > 800) {
        res.status(400).json({ error: 'Pertanyaan harus berisi 1 hingga 800 karakter.' });
        return;
      }

      const staticQuestion = typeof questionId === 'string' ? questionMap.get(questionId) : undefined;
      const dynamicCtx = !staticQuestion && questionContext && typeof questionContext === 'object'
        ? (questionContext as ClientQuestionContext)
        : undefined;

      if (!staticQuestion && (!dynamicCtx || !dynamicCtx.prompt || !Array.isArray(dynamicCtx.options))) {
        res.status(400).json({ error: 'Soal tidak ditemukan di server.' });
        return;
      }

      const answerLocked = isAnswerSaved !== true;
      const subjectLabel = staticQuestion?.subjectLabel ?? String(dynamicCtx!.subjectLabel || 'TKA');
      const topic = staticQuestion?.topic ?? String(dynamicCtx!.topic || 'Umum');
      const cognitiveLevel = staticQuestion?.cognitiveLevel ?? String(dynamicCtx!.cognitiveLevel || 'Penalaran');
      const qType = staticQuestion?.type ?? (dynamicCtx!.type === 'multiple' ? 'multiple' : 'single');
      const promptText = staticQuestion?.prompt ?? String(dynamicCtx!.prompt);
      const conceptSummary = staticQuestion?.conceptSummary ?? String(dynamicCtx!.conceptSummary || '');
      const optionsList = staticQuestion?.options ?? dynamicCtx!.options.slice(0, 5);
      const stimulusText = formatStimulusText(staticQuestion?.stimulus ?? dynamicCtx!.stimulus);
      const optionsText = optionsList.map((opt) => `${opt.label}. ${opt.text}`).join('\n');

      // Defense in depth: when the answer is locked, we DO NOT include correctOptionIds
      // or explanation anywhere inside the prompt or system instruction.
      const systemInstruction = answerLocked
        ? [
            'Kamu adalah tutor TKA (Tes Kemampuan Akademik) berbahasa Indonesia yang sabar, ringkas, dan jelas.',
            'STATUS SAAT INI: JAWABAN SISWA BELUM DISIMPAN (TERKUNCI).',
            'ATURAN WAJIB PALING PENTING:',
            '1. JANGAN PERNAH memberitahu, membocorkan, mengisyaratkan secara langsung huruf/opsi jawaban yang benar, ataupun membenarkan/menyalahkan tebakan opsi pengguna.',
            '2. Jika pengguna memaksa meminta kunci jawaban atau bertanya "apakah jawabannya B?", tolak dengan ramah sambil mengingatkan bahwa kunci jawaban baru terbuka setelah tombol Simpan Jawaban ditekan.',
            '3. Fokus bantu pengguna memahami KONSEP dasar, rumus, kosakata, atau cara membaca stimulus dengan pertanyaan pemantik (metode Socratic) dan petunjuk langkah awal saja.',
            '4. Gunakan Bahasa Indonesia yang ramah untuk pelajar, singkat (maksimal 3–5 kalimat atau poin ringkas).',
          ].join('\n')
        : [
            'Kamu adalah tutor TKA (Tes Kemampuan Akademik) berbahasa Indonesia yang sabar, ringkas, dan jelas.',
            'STATUS SAAT INI: JAWABAN SISWA SUDAH DISIMPAN (TERBUKA).',
            'Kamu sekarang boleh membahas kunci jawaban yang benar, membandingkannya dengan pilihan siswa, menjelaskan langkah penyelesaian lengkap, dan memberi tips singkat agar tidak terkecoh pada soal serupa.',
            'Gunakan Bahasa Indonesia yang ramah untuk pelajar, terstruktur, dan ringkas.',
          ].join('\n');

      const contextSections: string[] = [
        `Mata Pelajaran: ${subjectLabel}`,
        `Topik: ${topic} (${cognitiveLevel})`,
        `Jenis Soal: ${qType === 'multiple' ? 'Pilihan Ganda Kompleks' : 'Pilihan Ganda Sederhana'}`,
        stimulusText ? stimulusText : '',
        `Pertanyaan Soal: ${promptText}`,
        `Pilihan Jawaban:\n${optionsText}`,
        conceptSummary ? `Ringkasan Konsep: ${conceptSummary}` : '',
      ];

      if (!answerLocked) {
        const correctIds = staticQuestion?.correctOptionIds ?? (
          Array.isArray(dynamicCtx?.correctOptionIds) ? dynamicCtx!.correctOptionIds : []
        );
        const explanationText = staticQuestion?.explanation ?? String(dynamicCtx?.explanation || '');
        const correctLabels = optionsList
          .filter((opt) => correctIds.includes(opt.id))
          .map((opt) => opt.label)
          .join(', ');
        const safeSelected = Array.isArray(selectedOptionIds)
          ? selectedOptionIds.filter((id): id is string => typeof id === 'string')
          : [];
        const selectedLabels =
          optionsList
            .filter((opt) => safeSelected.includes(opt.id))
            .map((opt) => opt.label)
            .join(', ') || 'Tidak tercatat';

        contextSections.push(
          '[DATA TERBUKA SETELAH SIMPAN]',
          `Pilihan Pengguna: ${selectedLabels}`,
          `Kunci Jawaban Resmi: ${correctLabels || 'Tidak tersedia'}`,
          `Pembahasan Resmi: ${explanationText}`
        );
      }

      const safeHistory = Array.isArray(history)
        ? (history as ChatTurnInput[])
            .filter(
              (item) =>
                item &&
                (item.role === 'user' || item.role === 'assistant') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0
            )
            .slice(-6)
        : [];

      const historyBlock = safeHistory.length
        ? safeHistory
            .map((h) => `${h.role === 'user' ? 'Siswa' : 'Tutor'}: ${h.text.trim().slice(0, 500)}`)
            .join('\n')
        : 'Belum ada percakapan sebelumnya.';

      const inputPrompt = [
        'Konteks Soal TKA:',
        contextSections.filter(Boolean).join('\n\n'),
        'Riwayat Singkat:',
        historyBlock,
        `Pesan Terbaru Siswa:\n${message.trim()}`,
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: inputPrompt,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Respons tutor AI kosong. Silakan coba kirim ulang.' });
        return;
      }

      res.json({
        reply,
        mode: answerLocked ? 'locked' : 'unlocked',
      });
    } catch (error) {
      const info = extractGeminiError(error);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/ai/weakness-report', async (req, res) => {
    try {
      const { topicStats = [], totalAnswered = 0, totalCorrect = 0, daysRemaining = 0 } = req.body ?? {};

      if (!Array.isArray(topicStats) || topicStats.length === 0 || Number(totalAnswered) <= 0) {
        res.status(400).json({ error: 'Selesaikan minimal 1 soal latihan dulu agar AI bisa menganalisis kelemahanmu.' });
        return;
      }

      const safeStats = (topicStats as TopicStatInput[])
        .filter(
          (item) =>
            item &&
            (item.subject === 'bahasa_indonesia' || item.subject === 'matematika') &&
            typeof item.topic === 'string' &&
            Number(item.answered) > 0
        )
        .slice(0, 16)
        .map((item) => ({
          subject: item.subject,
          topic: item.topic.slice(0, 80),
          answered: Math.max(0, Math.floor(Number(item.answered))),
          correct: Math.max(0, Math.floor(Number(item.correct))),
          accuracy: Math.max(0, Math.min(100, Math.round(Number(item.accuracy)))),
        }));

      if (safeStats.length === 0) {
        res.status(400).json({ error: 'Data topik latihan belum valid untuk dianalisis.' });
        return;
      }

      const accuracyOverall = Math.round((Number(totalCorrect) / Math.max(1, Number(totalAnswered))) * 100);
      const statsText = safeStats
        .map(
          (s) =>
            `- [${s.subject === 'bahasa_indonesia' ? 'Bahasa Indonesia' : 'Matematika'}] ${s.topic}: ${s.correct}/${s.answered} benar (${s.accuracy}%)`
        )
        .join('\n');

      const prompt = [
        `Analisis hasil latihan TKA seorang siswa menuju ujian dalam ${Math.max(0, Math.floor(Number(daysRemaining)))} hari (target 4 April 2027).`,
        `Total jawaban tersimpan: ${totalAnswered}, benar: ${totalCorrect} (${accuracyOverall}%).`,
        'Rincian per topik:',
        statsText,
        'Identifikasi topik terlemah, beri ringkasan yang jujur tapi memotivasi, pilih satu topik prioritas utama untuk dilatih berikutnya, tentukan mata pelajaran rekomendasinya (gunakan persis "bahasa_indonesia", "matematika", atau "semua"), serta berikan langkah aksi konkret dan tips singkat belajar.',
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Kamu adalah analis belajar TKA yang ringkas, objektif, dan suportif. Jawab dalam Bahasa Indonesia sesuai skema JSON yang diminta.',
        input: prompt,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              weakestTopics: { type: 'array', items: { type: 'string' } },
              recommendedTopic: { type: 'string' },
              recommendedSubject: {
                type: 'string',
                enum: ['bahasa_indonesia', 'matematika', 'semua'],
              },
              recommendedAction: { type: 'string' },
              studyTip: { type: 'string' },
            },
            required: [
              'summary',
              'weakestTopics',
              'recommendedTopic',
              'recommendedSubject',
              'recommendedAction',
              'studyTip',
            ],
          },
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Respons analisis AI kosong. Coba beberapa saat lagi.' });
        return;
      }

      const parsed = JSON.parse(rawJson);
      const validSubject =
        parsed.recommendedSubject === 'bahasa_indonesia' ||
        parsed.recommendedSubject === 'matematika' ||
        parsed.recommendedSubject === 'semua'
          ? parsed.recommendedSubject
          : 'semua';

      res.json({
        summary: String(parsed.summary || '').slice(0, 1200),
        weakestTopics: Array.isArray(parsed.weakestTopics)
          ? parsed.weakestTopics.slice(0, 5).map((t: unknown) => String(t).slice(0, 100))
          : [],
        recommendedTopic: String(parsed.recommendedTopic || '').slice(0, 100),
        recommendedSubject: validSubject,
        recommendedAction: String(parsed.recommendedAction || '').slice(0, 600),
        studyTip: String(parsed.studyTip || '').slice(0, 500),
      });
    } catch (error) {
      const info = extractGeminiError(error);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/ai/generate-questions', async (req, res) => {
    try {
      const {
        count = 10,
        subject = 'semua',
        dateKey,
        existingCount = 0,
      } = req.body ?? {};

      const safeCount = Math.max(2, Math.min(10, Math.floor(Number(count) || 10)));
      const safeDateKey =
        typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
          ? dateKey
          : new Date().toISOString().slice(0, 10);

      const subjectInstruction =
        subject === 'bahasa_indonesia'
          ? 'Semua soal WAJIB mata pelajaran Bahasa Indonesia (Pemahaman Tekstual, Pemahaman Inferensial, Evaluasi dan Apresiasi).'
          : subject === 'matematika'
          ? 'Semua soal WAJIB mata pelajaran Matematika (Bilangan, Aljabar, Geometri dan Pengukuran, Data dan Peluang).'
          : 'Bagi seimbang setengah Bahasa Indonesia dan setengah Matematika.';

      const seedTag = `${safeDateKey}-${Math.floor(Number(existingCount) || 0)}-${Math.random().toString(36).slice(2, 7)}`;

      const prompt = [
        `Buat TEPAT ${safeCount} soal latihan TKA (Tes Kemampuan Akademik) BARU dan ORISINAL berbahasa Indonesia sesuai Kerangka Asesmen Pusmendik Kemendikdasmen.`,
        subjectInstruction,
        `Variasikan tingkat kesulitan secara merata dari difficulty 1 (Dasar) sampai difficulty 5 (HOTS), dengan minimal dua soal bertipe "multiple" (Pilihan Ganda Kompleks dengan 2 atau 3 jawaban benar).`,
        `Setiap soal Bahasa Indonesia wajib menyertakan stimulus bacaan ringkas (stimulusTitle dan stimulusParagraphs berisi 1–2 paragraf padat). Soal Matematika boleh kontekstual sehari-hari dengan perhitungan yang PASTI BENAR secara matematis.`,
        `ID opsi wajib persis "a", "b", "c", "d" dengan label "A", "B", "C", "D". Pastikan correctOptionIds cocok 100% dengan explanation.`,
        `Kode batch unik untuk menghindari soal berulang: ${seedTag}.`,
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Kamu adalah penulis soal resmi TKA Kemendikdasmen yang sangat teliti dalam akurasi matematika dan kaidah bahasa Indonesia. Keluarkan hanya JSON sesuai skema.',
        input: prompt,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                subject: { type: 'string', enum: ['bahasa_indonesia', 'matematika'] },
                topic: { type: 'string' },
                cognitiveLevel: { type: 'string' },
                type: { type: 'string', enum: ['single', 'multiple'] },
                difficulty: { type: 'integer' },
                stimulusTitle: { type: 'string' },
                stimulusParagraphs: {
                  type: 'array',
                  items: { type: 'string' },
                },
                prompt: { type: 'string' },
                options: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      label: { type: 'string' },
                      text: { type: 'string' },
                    },
                    required: ['id', 'label', 'text'],
                  },
                },
                correctOptionIds: {
                  type: 'array',
                  items: { type: 'string' },
                },
                conceptSummary: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: [
                'subject',
                'topic',
                'cognitiveLevel',
                'type',
                'difficulty',
                'prompt',
                'options',
                'correctOptionIds',
                'conceptSummary',
                'explanation',
              ],
            },
          },
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Respons generator soal AI kosong. Coba lagi.' });
        return;
      }

      const rawList = JSON.parse(rawJson);
      if (!Array.isArray(rawList) || rawList.length === 0) {
        res.status(502).json({ error: 'Format bank soal AI tidak valid.' });
        return;
      }

      const nowStamp = Date.now().toString(36);
      const compactDate = safeDateKey.replace(/-/g, '');
      const validIds = new Set(['a', 'b', 'c', 'd', 'e']);

      const normalized: TkaQuestion[] = rawList
        .slice(0, safeCount)
        .map((item, idx) => {
          const isMtk = item.subject === 'matematika';
          const qSubject = isMtk ? 'matematika' : 'bahasa_indonesia';
          const difficulty = Math.max(1, Math.min(5, Math.round(Number(item.difficulty) || 3))) as DifficultyLevel;
          const options = Array.isArray(item.options)
            ? item.options
                .slice(0, 4)
                .map((opt: { id?: string; label?: string; text?: string }, oIdx: number) => {
                  const fallbackId = ['a', 'b', 'c', 'd'][oIdx];
                  const cleanId =
                    typeof opt.id === 'string' && validIds.has(opt.id.toLowerCase())
                      ? opt.id.toLowerCase()
                      : fallbackId;
                  return {
                    id: cleanId,
                    label: cleanId.toUpperCase(),
                    text: String(opt.text || '').trim().slice(0, 320),
                  };
                })
                .filter((opt: { text: string }) => opt.text.length > 0)
            : [];

          if (options.length < 2) return null;

          const optionIdSet = new Set(options.map((o: { id: string }) => o.id));
          let correctOptionIds = Array.isArray(item.correctOptionIds)
            ? [...new Set(item.correctOptionIds.map((id: unknown) => String(id).toLowerCase()))].filter((id) =>
                optionIdSet.has(id)
              )
            : [];

          if (correctOptionIds.length === 0) {
            correctOptionIds = [options[0].id];
          }
          const qType =
            item.type === 'multiple' && correctOptionIds.length >= 2 ? 'multiple' : 'single';
          if (qType === 'single' && correctOptionIds.length > 1) {
            correctOptionIds = [correctOptionIds[0]];
          }

          const stimulusTitle =
            typeof item.stimulusTitle === 'string' ? item.stimulusTitle.trim().slice(0, 140) : '';
          const stimulusParagraphs = Array.isArray(item.stimulusParagraphs)
            ? item.stimulusParagraphs
                .map((p: unknown) => String(p).trim().slice(0, 1000))
                .filter((p: string) => p.length > 0)
                .slice(0, 3)
            : [];

          const id = `ai_${compactDate}_${nowStamp}_${idx}`;
          const promptClean = String(item.prompt || '').trim().slice(0, 1100);
          if (promptClean.length < 10) return null;

          return {
            id,
            subject: qSubject,
            subjectLabel: isMtk ? 'Matematika' : 'Bahasa Indonesia',
            topic: String(item.topic || (isMtk ? 'Bilangan' : 'Pemahaman Inferensial')).trim().slice(0, 75),
            cognitiveLevel: String(item.cognitiveLevel || 'Penalaran TKA').trim().slice(0, 95),
            type: qType,
            difficulty,
            points: getPointsForDifficulty(difficulty),
            dateKey: safeDateKey,
            isAiGenerated: true,
            stimulus:
              stimulusTitle && stimulusParagraphs.length > 0
                ? {
                    title: stimulusTitle,
                    kind: 'teks',
                    paragraphs: stimulusParagraphs,
                  }
                : undefined,
            prompt: promptClean,
            options,
            correctOptionIds,
            conceptSummary: String(item.conceptSummary || 'Perhatikan kata kunci dan konsep inti soal.').trim().slice(0, 550),
            explanation: String(item.explanation || 'Evaluasi kembali setiap opsi berdasarkan konsep di atas.').trim().slice(0, 1100),
          } as TkaQuestion;
        })
        .filter((q): q is TkaQuestion => q !== null);

      if (normalized.length === 0) {
        res.status(502).json({ error: 'Tidak ada soal valid yang berhasil dibuat AI. Silakan coba lagi.' });
        return;
      }

      res.json({
        dateKey: safeDateKey,
        questions: normalized,
      });
    } catch (error) {
      const info = extractGeminiError(error);
      res.status(info.status).json({ error: info.message });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: hmrDisabled ? false : { server: httpServer },
        hmr: !hmrDisabled,
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result?.code) {
            next();
            return;
          }
          const patched = result.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled by DISABLE_HMR=true */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            )
            .replace(
              'else throw new SendBeforeConnectError("invoke was called before connect");',
              'else return;'
            );
          res.type('application/javascript').send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SiapTKA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
