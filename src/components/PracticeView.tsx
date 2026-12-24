import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import {
  DAILY_QUESTION_TARGET,
  type SubjectId,
  type TkaQuestion,
} from '../shared/questions';
import { StarRating } from './StarRating';
import { TutorChatPanel, type TutorMessage } from './TutorChatPanel';

export interface SavedQuestionState {
  selectedOptionIds: string[];
  isCorrect: boolean;
}

interface PracticeViewProps {
  questions: TkaQuestion[];
  dailyGeneratedCount: number;
  generatingBatch: boolean;
  generateError: string | null;
  subjectFilter: SubjectId | 'semua';
  topicFilter: string | null;
  activeQuestionId: string;
  draftSelections: Record<string, string[]>;
  savedAnswers: Record<string, SavedQuestionState>;
  chatHistory: Record<string, TutorMessage[]>;
  savingId: string | null;
  onGenerateMore: (subject: SubjectId | 'semua') => void;
  onChangeFilter: (subject: SubjectId | 'semua', topic?: string | null) => void;
  onSelectQuestion: (questionId: string) => void;
  onToggleOption: (question: TkaQuestion, optionId: string) => void;
  onSaveAnswer: (question: TkaQuestion) => void;
  onResetSessionQuestion: (questionId: string) => void;
  onAddChatMessage: (questionId: string, msg: TutorMessage) => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  questions,
  dailyGeneratedCount,
  generatingBatch,
  generateError,
  subjectFilter,
  topicFilter,
  activeQuestionId,
  draftSelections,
  savedAnswers,
  chatHistory,
  savingId,
  onGenerateMore,
  onChangeFilter,
  onSelectQuestion,
  onToggleOption,
  onSaveAnswer,
  onResetSessionQuestion,
  onAddChatMessage,
}) => {
  const [showMobileTutor, setShowMobileTutor] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (subjectFilter !== 'semua' && q.subject !== subjectFilter) return false;
      if (topicFilter && q.topic.toLowerCase() !== topicFilter.toLowerCase()) return false;
      return true;
    });
  }, [questions, subjectFilter, topicFilter]);

  const effectiveQuestions = filteredQuestions.length > 0 ? filteredQuestions : questions;
  const dailyDropPercent = Math.min(
    100,
    Math.round((dailyGeneratedCount / DAILY_QUESTION_TARGET) * 100)
  );
  const currentIndex = Math.max(
    0,
    effectiveQuestions.findIndex((q) => q.id === activeQuestionId)
  );
  const question = effectiveQuestions[currentIndex];
  const saved = savedAnswers[question.id];
  const isSaved = Boolean(saved);
  const selectedIds = isSaved ? saved.selectedOptionIds : draftSelections[question.id] ?? [];
  const isSavingThis = savingId === question.id;

  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < effectiveQuestions.length - 1;
  const completedCount = effectiveQuestions.filter((q) => Boolean(savedAnswers[q.id])).length;
  const progressPercent = Math.round((completedCount / Math.max(1, effectiveQuestions.length)) * 100);

  useEffect(() => {
    setShowHint(false);
  }, [question.id]);

  // Desktop keyboard shortcuts (ignored when typing inside input/textarea)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (!isSaved) {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const optIdx = keyMap[e.key.toLowerCase()];
        if (optIdx !== undefined && question.options[optIdx]) {
          onToggleOption(question, question.options[optIdx].id);
          return;
        }
        if (e.key === 'Enter' && selectedIds.length > 0 && !isSavingThis) {
          onSaveAnswer(question);
          return;
        }
      }

      if (e.key === 'ArrowRight' && canGoNext) {
        onSelectQuestion(effectiveQuestions[currentIndex + 1].id);
      } else if (e.key === 'ArrowLeft' && canGoPrev) {
        onSelectQuestion(effectiveQuestions[currentIndex - 1].id);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    canGoNext,
    canGoPrev,
    currentIndex,
    effectiveQuestions,
    isSaved,
    isSavingThis,
    onSaveAnswer,
    onSelectQuestion,
    onToggleOption,
    question,
    selectedIds.length,
  ]);

  const correctLabels = question.options
    .filter((o) => question.correctOptionIds.includes(o.id))
    .map((o) => o.label)
    .join(', ');

  return (
    <div className="space-y-4 pb-8 animate-soft-enter">
      {/* Filter Toolbar + Completion */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit max-w-full overflow-x-auto">
          {(
            [
              { id: 'semua', label: 'Semua Mapel' },
              { id: 'bahasa_indonesia', label: 'B. Indonesia' },
              { id: 'matematika', label: 'Matematika' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeFilter(tab.id, null)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                subjectFilter === tab.id && !topicFilter
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-[#475569]">
          {topicFilter && (
            <button
              type="button"
              onClick={() => onChangeFilter(subjectFilter, null)}
              className="inline-flex items-center gap-1.5 font-medium text-[#0284C7] hover:text-[#0369A1] cursor-pointer whitespace-nowrap"
            >
              <span>Topik: {topicFilter}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="font-mono tabular-nums whitespace-nowrap">
            Selesai {completedCount}/{effectiveQuestions.length} ({progressPercent}%)
          </span>
        </div>
      </div>

      {/* Smooth Top Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#0284C7] transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Daily Shared Question Bank Strip (Target 100/hari) */}
      <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-r from-[#ECFDF5] via-white to-[#F0FDF4] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#0F172A]">
              Bank soal baru hari ini
              <span className="mx-1.5 text-[#94A3B8]" aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#059669] tabular-nums">
                {dailyGeneratedCount}/{DAILY_QUESTION_TARGET}
              </span>
            </span>
            <span className="font-mono text-[11px] text-[#475569] tabular-nums">
              Total {questions.length} soal
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-emerald-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${dailyDropPercent}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          disabled={generatingBatch}
          onClick={() => onGenerateMore(subjectFilter)}
          className="h-9 px-3.5 rounded-lg bg-[#059669] hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
        >
          {generatingBatch ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Membuat 10 Soal…
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              +10 Soal AI
            </>
          )}
        </button>
      </div>

      {generateError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#DC2626]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{generateError}</span>
        </div>
      )}

      {/* Question Index Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {effectiveQuestions.map((q, idx) => {
          const itemSaved = savedAnswers[q.id];
          const isActive = q.id === question.id;
          let classes = 'bg-white border-[#E2E8F0] text-[#475569] hover:border-sky-300';
          if (itemSaved?.isCorrect) {
            classes = 'bg-emerald-50 border-emerald-300 text-[#059669]';
          } else if (itemSaved && !itemSaved.isCorrect) {
            classes = 'bg-red-50 border-red-300 text-[#DC2626]';
          }
          if (isActive) {
            classes = 'bg-[#0284C7] border-[#0284C7] text-white scale-105 shadow-xs';
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectQuestion(q.id)}
              className={`min-w-[38px] h-9 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-all shrink-0 cursor-pointer ${classes}`}
              aria-label={`Soal nomor ${idx + 1}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Main Split-Pane: Question Left, AI Tutor Right (Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)] gap-5 items-start">
        {/* Question Card */}
        <article
          key={question.id}
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-5 animate-soft-enter"
        >
          {/* Metadata Header */}
          <div className="flex flex-col gap-2 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#475569]">
                <span className="font-semibold text-[#0F172A]">{question.subjectLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{question.topic}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {question.type === 'multiple'
                    ? 'Pilihan Ganda Kompleks'
                    : 'Pilihan Ganda'}
                </span>
                {question.isAiGenerated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#059669]">AI Baru</span>
                  </>
                )}
              </div>
              <span className="font-mono text-xs font-medium text-[#475569] tabular-nums">
                {currentIndex + 1} / {effectiveQuestions.length}
              </span>
            </div>
            <StarRating difficulty={question.difficulty} points={question.points} />
          </div>

          {/* Stimulus */}
          {question.stimulus && (
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">{question.stimulus.title}</h3>
              {question.stimulus.paragraphs?.map((para, idx) => (
                <p key={idx} className="text-sm text-[#0F172A] leading-relaxed">
                  {para}
                </p>
              ))}
              {question.stimulus.table && (
                <div className="overflow-x-auto -mx-1 px-1">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] text-[#475569]">
                        {question.stimulus.table.headers.map((header) => (
                          <th key={header} className="py-2 pr-4 font-semibold whitespace-nowrap">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {question.stimulus.table.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="border-b border-slate-100 last:border-b-0">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2 pr-4 text-[#0F172A] ${
                                cIdx > 0 ? 'tabular-nums' : 'font-medium'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {question.stimulus.source && (
                <p className="text-[11px] text-[#475569]">{question.stimulus.source}</p>
              )}
            </div>
          )}

          {/* Prompt */}
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-lg font-semibold text-[#0F172A] leading-snug">
              {question.prompt}
            </h2>
            {question.type === 'multiple' && (
              <p className="text-xs text-[#475569]">
                Centang lebih dari satu pernyataan yang menurutmu benar sebelum menyimpan jawaban.
              </p>
            )}
          </div>

          {/* Interactive Conceptual Hint Nudge (No Answer Reveal) */}
          {!isSaved && (
            <div>
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] hover:text-amber-700 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHint ? 'Sembunyikan petunjuk konsep' : 'Butuh petunjuk kecil sebelum menjawab?'}
              </button>
              {showHint && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 leading-relaxed animate-soft-enter">
                  <strong className="font-semibold">Petunjuk konsep:</strong> {question.conceptSummary}
                </div>
              )}
            </div>
          )}

          {/* Options */}
          <div className="space-y-2.5">
            {question.options.map((opt) => {
              const isSelected = selectedIds.includes(opt.id);
              const isCorrectOption = question.correctOptionIds.includes(opt.id);

              let optionStyle =
                'border-[#E2E8F0] bg-white hover:border-sky-300 hover:bg-sky-50/40 text-[#0F172A]';
              if (isSaved) {
                if (isCorrectOption) {
                  optionStyle = 'border-emerald-400 bg-emerald-50/80 text-emerald-950';
                } else if (isSelected && !isCorrectOption) {
                  optionStyle = 'border-red-400 bg-red-50/80 text-red-950';
                } else {
                  optionStyle = 'border-[#E2E8F0] bg-slate-50/70 text-[#475569]';
                }
              } else if (isSelected) {
                optionStyle = 'border-[#0284C7] bg-sky-50 text-[#0F172A] shadow-xs';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isSaved}
                  onClick={() => onToggleOption(question, opt.id)}
                  className={`w-full min-h-[52px] px-4 py-3 rounded-xl border text-left flex items-start gap-3 transition-all duration-150 ${
                    isSaved ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                  } ${optionStyle}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center font-mono text-xs font-semibold mt-0.5 transition-colors ${
                      isSaved && isCorrectOption
                        ? 'bg-[#059669] text-white'
                        : isSaved && isSelected && !isCorrectOption
                        ? 'bg-[#DC2626] text-white'
                        : isSelected
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-slate-100 text-[#0F172A]'
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed pt-0.5">{opt.text}</span>
                  {isSaved && isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] shrink-0 pt-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Benar</span>
                    </span>
                  )}
                  {isSaved && isSelected && !isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] shrink-0 pt-1">
                      <XCircle className="w-4 h-4" />
                      <span className="hidden sm:inline">Pilihanmu</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary Save Action OR Saved Explanation */}
          {!isSaved ? (
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-[#D97706]">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Kunci jawaban terbuka setelah jawaban disimpan.</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMobileTutor(true)}
                  className="lg:hidden h-11 px-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4 text-[#0284C7]" />
                  Tanya AI
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0 || isSavingThis}
                  onClick={() => onSaveAnswer(question)}
                  className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap"
                >
                  {isSavingThis ? 'Menyimpan…' : 'Simpan Jawaban'}
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl border p-4 space-y-2.5 animate-soft-enter ${
                saved.isCorrect
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-red-50/70 border-red-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  {saved.isCorrect ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-[#059669]" />
                      <span className="text-sm font-semibold text-[#059669]">
                        Jawabanmu Benar
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5 text-[#DC2626]" />
                      <span className="text-sm font-semibold text-[#DC2626]">
                        Jawabanmu Belum Tepat
                      </span>
                    </>
                  )}
                </div>
                <span className="font-mono text-xs font-semibold text-[#0F172A]">
                  Kunci: {correctLabels}
                  {saved.isCorrect && (
                    <span className="ml-2 text-[#0284C7]">+{question.points} poin</span>
                  )}
                </span>
              </div>
              <p className="text-sm text-[#0F172A] leading-relaxed">{question.explanation}</p>
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMobileTutor(true)}
                  className="lg:hidden h-10 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#0284C7]" />
                  Diskusi di Tutor AI
                </button>
                <button
                  type="button"
                  onClick={() => onResetSessionQuestion(question.id)}
                  className="h-10 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#475569] hover:text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Coba Ulang
                </button>
              </div>
            </div>
          )}

          {/* Previous / Next Navigation */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => onSelectQuestion(effectiveQuestions[currentIndex - 1].id)}
              className="h-10 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Sebelumnya
            </button>
            <span className="hidden sm:inline text-xs text-[#475569]">
              Pintasan keyboard: A–D pilih · Enter simpan · ← → pindah
            </span>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={() => onSelectQuestion(effectiveQuestions[currentIndex + 1].id)}
              className="h-10 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
            >
              Berikutnya
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </article>

        {/* Desktop Split-Pane AI Tutor */}
        <aside className="hidden lg:block sticky top-20 h-[calc(100vh-7rem)]">
          <TutorChatPanel
            question={question}
            isAnswerSaved={isSaved}
            selectedOptionIds={selectedIds}
            messages={chatHistory[question.id] ?? []}
            onAddMessage={onAddChatMessage}
          />
        </aside>
      </div>

      {/* Mobile Bottom Sheet AI Tutor */}
      {showMobileTutor && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full">
            <TutorChatPanel
              question={question}
              isAnswerSaved={isSaved}
              selectedOptionIds={selectedIds}
              messages={chatHistory[question.id] ?? []}
              onAddMessage={onAddChatMessage}
              onCloseMobile={() => setShowMobileTutor(false)}
              isSheet
            />
          </div>
        </div>
      )}
    </div>
  );
};
