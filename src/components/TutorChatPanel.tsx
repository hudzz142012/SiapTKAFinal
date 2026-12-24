import React, { useEffect, useRef, useState } from 'react';
import { Lock, LockOpen, Send, AlertCircle, X } from 'lucide-react';
import type { TkaQuestion } from '../shared/questions';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'locked' | 'unlocked';
}

interface TutorChatPanelProps {
  question: TkaQuestion;
  isAnswerSaved: boolean;
  selectedOptionIds: string[];
  messages: TutorMessage[];
  onAddMessage: (questionId: string, msg: TutorMessage) => void;
  onCloseMobile?: () => void;
  isSheet?: boolean;
}

const LOCKED_QUICK_PROMPTS = [
  'Konsep apa yang perlu kuingat untuk soal ini?',
  'Beri petunjuk langkah awal tanpa sebut jawaban',
  'Jelaskan istilah penting dalam soal ini',
];

const UNLOCKED_QUICK_PROMPTS = [
  'Jelaskan langkah penyelesaian lengkapnya',
  'Kenapa opsi yang benar itu paling tepat?',
  'Beri tips agar tidak terkecoh soal serupa',
];

export const TutorChatPanel: React.FC<TutorChatPanelProps> = ({
  question,
  isAnswerSaved,
  selectedOptionIds,
  messages,
  onAddMessage,
  onCloseMobile,
  isSheet = false,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setError(null);
    setInput('');

    const userMsg: TutorMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      mode: isAnswerSaved ? 'unlocked' : 'locked',
    };
    onAddMessage(question.id, userMsg);
    setLoading(true);

    try {
      const questionContext = question.isAiGenerated
        ? {
            id: question.id,
            subject: question.subject,
            subjectLabel: question.subjectLabel,
            topic: question.topic,
            cognitiveLevel: question.cognitiveLevel,
            type: question.type,
            stimulus: question.stimulus
              ? {
                  title: question.stimulus.title,
                  paragraphs: question.stimulus.paragraphs,
                }
              : undefined,
            prompt: question.prompt,
            options: question.options,
            conceptSummary: question.conceptSummary,
            ...(isAnswerSaved
              ? {
                  correctOptionIds: question.correctOptionIds,
                  explanation: question.explanation,
                }
              : {}),
          }
        : undefined;

      const response = await fetch('/api/ai/tutor-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: question.id,
          questionContext,
          message: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          isAnswerSaved,
          selectedOptionIds: isAnswerSaved ? selectedOptionIds : [],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Gagal mendapatkan jawaban dari tutor AI.');
      }

      onAddMessage(question.id, {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        mode: data.mode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi gangguan jaringan.');
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = isAnswerSaved ? UNLOCKED_QUICK_PROMPTS : LOCKED_QUICK_PROMPTS;

  return (
    <div
      className={`flex flex-col bg-white ${
        isSheet
          ? 'h-[80vh] rounded-t-3xl'
          : 'h-full min-h-[480px] border border-[#E2E8F0] rounded-2xl overflow-hidden'
      }`}
    >
      {isSheet && (
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-1 shrink-0" />
      )}

      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#0F172A] truncate">Tutor AI Soal Ini</h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#475569]">
            <span>{question.subjectLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{question.topic}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isAnswerSaved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] whitespace-nowrap">
              <LockOpen className="w-3.5 h-3.5" />
              Jawaban Terbuka
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] whitespace-nowrap">
              <Lock className="w-3.5 h-3.5" />
              Jawaban Terkunci
            </span>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="min-w-[40px] min-h-[40px] -mr-2 rounded-xl flex items-center justify-center text-[#475569] hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup panel chat"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Mode explanation strip */}
      <div
        className={`px-4 py-2.5 text-xs leading-relaxed border-b border-[#E2E8F0] shrink-0 ${
          isAnswerSaved ? 'bg-emerald-50/70 text-emerald-900' : 'bg-amber-50/70 text-amber-900'
        }`}
      >
        {isAnswerSaved
          ? 'Jawabanmu sudah tersimpan. Kamu bebas menanyakan kunci jawaban dan pembahasan lengkapnya.'
          : 'Tanyakan konsep, rumus, atau arti kata dalam soal. Kunci jawaban dikunci server hingga kamu menekan Simpan Jawaban.'}
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 ? (
          <div className="space-y-3 pt-2">
            <p className="text-xs text-[#475569]">
              Belum ada pertanyaan untuk soal ini. Pilih topik cepat atau ketik langsung pertanyaanmu:
            </p>
            <div className="flex flex-col gap-2">
              {quickPrompts.map((promptText) => (
                <button
                  key={promptText}
                  type="button"
                  onClick={() => void sendMessage(promptText)}
                  className="text-left px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-sky-50 hover:border-sky-200 text-xs text-[#0F172A] transition-colors cursor-pointer min-h-[42px]"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {messages.length > 0 && !loading && (
              <div className="pt-2 flex flex-wrap gap-2">
                {quickPrompts.slice(0, 2).map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    onClick={() => void sendMessage(promptText)}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {loading && (
          <div className="flex items-start">
            <div className="rounded-2xl px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569]">
              Tutor sedang menyusun penjelasan…
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-[#DC2626]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-3 border-t border-[#E2E8F0] bg-white flex items-center gap-2 shrink-0 pb-safe"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={800}
          placeholder={
            isAnswerSaved
              ? 'Tanyakan pembahasan atau langkahnya…'
              : 'Tanyakan konsep yang belum paham…'
          }
          className="flex-1 h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0284C7]"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="min-w-[44px] h-11 px-3.5 rounded-xl bg-[#0284C7] text-white inline-flex items-center justify-center hover:bg-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          aria-label="Kirim pertanyaan ke tutor AI"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
