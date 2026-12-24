import React, { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, RotateCw } from 'lucide-react';
import type { SubjectId } from '../shared/questions';

interface ConceptCard {
  id: string;
  subject: SubjectId;
  subjectLabel: string;
  topic: string;
  frontPrompt: string;
  backAnswer: string;
  quickExample: string;
}

const CONCEPT_CARDS: ConceptCard[] = [
  {
    id: 'cc-1',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Inferensial',
    frontPrompt: 'Bagaimana membedakan simpulan yang tepat dari jebakan opsi?',
    backAnswer:
      'Simpulan yang tepat merangkum semua paragraf secara seimbang tanpa kata ekstrem seperti "selalu", "pasti", atau "semua".',
    quickExample: 'Cari opsi yang memuat gagasan paragraf awal sekaligus solusi/catatan paragraf akhir.',
  },
  {
    id: 'cc-2',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Bilangan',
    frontPrompt: 'Diskon 20% lalu tambahan diskon 10%, apakah sama dengan diskon 30%?',
    backAnswer:
      'Tidak! Diskon kedua dihitung dari harga setelah diskon pertama. Total bayar menjadi 0,8 × 0,9 = 0,72 (diskon efektif 28%).',
    quickExample: 'Rp100.000 → diskon 20% jadi Rp80.000 → diskon 10% lagi jadi Rp72.000.',
  },
  {
    id: 'cc-3',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Evaluasi dan Apresiasi',
    frontPrompt: 'Ciri paling cepat membedakan kalimat opini dari fakta?',
    backAnswer:
      'Fakta berisi data/angka yang dapat diuji kebenarannya. Opini memuat penilaian subjektif ("jelas", "paling nyaman", "sebaiknya").',
    quickExample: '"Jalur bertambah 12 km" (Fakta) vs "Kota ini paling nyaman" (Opini).',
  },
  {
    id: 'cc-4',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Aljabar',
    frontPrompt: 'Apa rumus cepat mencari suku ke-n pada pola bertambah tetap?',
    backAnswer:
      'Gunakan barisan aritmetika: Un = a + (n − 1) × b, dengan a = nilai awal dan b = selisih tetap tiap langkah.',
    quickExample: 'Mulai 6 soal, naik 4 tiap hari → Hari ke-10 = 6 + (9 × 4) = 42 soal.',
  },
  {
    id: 'cc-5',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Data dan Peluang',
    frontPrompt: 'Bagaimana menghitung peluang kejadian "BUKAN A" paling cepat?',
    backAnswer:
      'Gunakan peluang komplemen: P(bukan A) = 1 − P(A), atau jumlahkan langsung semua objek selain A lalu bagi total.',
    quickExample: '4 biru, 5 hijau, 3 kuning → bukan hijau = (4 + 3) / 12 = 7/12.',
  },
  {
    id: 'cc-6',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Tekstual',
    frontPrompt: 'Trik aman menghadapi soal Pilihan Ganda Kompleks berbasis tabel?',
    backAnswer:
      'Uji setiap pernyataan satu per satu seperti kuis Benar/Salah mandiri. Jangan berhenti di satu opsi benar saja.',
    quickExample: 'Cek satuan (Wh, jam, persen) dengan teliti sebelum mencentang.',
  },
];

interface ConceptWarmupDeckProps {
  onPracticeTopic: (subject: SubjectId, topic: string) => void;
}

export const ConceptWarmupDeck: React.FC<ConceptWarmupDeckProps> = ({ onPracticeTopic }) => {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = CONCEPT_CARDS[index];

  const goTo = (nextIdx: number) => {
    setFlipped(false);
    window.setTimeout(() => {
      setIndex((nextIdx + CONCEPT_CARDS.length) % CONCEPT_CARDS.length);
    }, 100);
  };

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Pemanasan Konsep Cepat</h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Ketuk kartu untuk membalik dan menguji ingatan sebelum masuk latihan soal.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            className="w-9 h-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Kartu konsep sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs text-[#475569] tabular-nums min-w-[44px] text-center">
            {index + 1} / {CONCEPT_CARDS.length}
          </span>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            className="w-9 h-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Kartu konsep berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3D Flip Card */}
      <div className="perspective-1000">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="relative w-full min-h-[176px] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 rounded-2xl"
          aria-label={flipped ? 'Balik ke pertanyaan konsep' : 'Balik untuk melihat jawaban konsep'}
        >
          <div
            className={`relative w-full min-h-[176px] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] preserve-3d ${
              flipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* Front Face */}
            <div className="absolute inset-0 backface-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-br from-[#F0F9FF] via-white to-[#E0F2FE]/55 hover:border-sky-400 p-5 sm:p-6 flex flex-col justify-between transition-colors">
              <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                <span>
                  <strong className="text-[#0F172A]">{card.subjectLabel}</strong>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {card.topic}
                </span>
                <span className="inline-flex items-center gap-1 text-[#0284C7] font-semibold whitespace-nowrap">
                  <RotateCw className="w-3.5 h-3.5" />
                  Balik
                </span>
              </div>
              <p className="text-base sm:text-lg font-semibold text-[#0F172A] leading-snug py-2">
                {card.frontPrompt}
              </p>
              <span className="text-xs text-[#475569]">Ketuk kartu untuk melihat inti konsepnya</span>
            </div>

            {/* Back Face */}
            <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-[#ECFDF5] via-white to-[#CCFBF1]/50 p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#059669]">Inti Konsep</span>
                <span className="inline-flex items-center gap-1 text-[#475569]">
                  <RotateCw className="w-3.5 h-3.5" />
                  Tutup
                </span>
              </div>
              <div className="space-y-2 py-1">
                <p className="text-sm sm:text-base font-medium text-[#0F172A] leading-relaxed">
                  {card.backAnswer}
                </p>
                <p className="text-xs text-[#475569] leading-relaxed">
                  <strong className="text-[#0F172A]">Contoh:</strong> {card.quickExample}
                </p>
              </div>
              <span className="text-xs text-[#059669] font-semibold">
                Sudah paham? Coba soal topiknya di bawah.
              </span>
            </div>
          </div>
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {CONCEPT_CARDS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Pilih kartu ${i + 1}`}
              className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                i === index ? 'w-6 bg-[#0284C7]' : 'w-1.5 bg-slate-200 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => onPracticeTopic(card.subject, card.topic)}
          className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          Latih topik {card.topic}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
