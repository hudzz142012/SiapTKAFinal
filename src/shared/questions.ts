export type SubjectId = 'bahasa_indonesia' | 'matematika';
export type QuestionType = 'single' | 'multiple';
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface QuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface StimulusBlock {
  title: string;
  kind: 'teks' | 'tabel' | 'infografis';
  paragraphs?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
  source?: string;
}

export interface TkaQuestion {
  id: string;
  subject: SubjectId;
  subjectLabel: string;
  topic: string;
  cognitiveLevel: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  points: number;
  dateKey?: string;
  isAiGenerated?: boolean;
  stimulus?: StimulusBlock;
  prompt: string;
  options: QuestionOption[];
  correctOptionIds: string[];
  explanation: string;
  conceptSummary: string;
}

export const DAILY_QUESTION_TARGET = 100;

export const POINTS_BY_DIFFICULTY: Record<DifficultyLevel, number> = {
  1: 10,
  2: 20,
  3: 30,
  4: 45,
  5: 60,
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Dasar',
  2: 'Mudah',
  3: 'Sedang',
  4: 'Sulit',
  5: 'HOTS',
};

export function getPointsForDifficulty(difficulty: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(difficulty))) as DifficultyLevel;
  return POINTS_BY_DIFFICULTY[clamped];
}

export function getRankTier(points: number): { name: string; nextAt: number | null } {
  if (points >= 1000) return { name: 'Ambis Nasional', nextAt: null };
  if (points >= 600) return { name: 'Kandidat Juara', nextAt: 1000 };
  if (points >= 300) return { name: 'Penalar Andal', nextAt: 600 };
  if (points >= 100) return { name: 'Pejuang Muda', nextAt: 300 };
  return { name: 'Pemula TKA', nextAt: 100 };
}

export const SUBJECT_META: Record<
  SubjectId,
  { id: SubjectId; label: string; shortLabel: string; description: string }
> = {
  bahasa_indonesia: {
    id: 'bahasa_indonesia',
    label: 'Bahasa Indonesia',
    shortLabel: 'B. Indonesia',
    description: 'Literasi membaca: pemahaman tekstual, inferensial, serta evaluasi dan apresiasi teks.',
  },
  matematika: {
    id: 'matematika',
    label: 'Matematika',
    shortLabel: 'Matematika',
    description: 'Bilangan, aljabar, geometri & pengukuran, serta data & peluang berbasis penalaran.',
  },
};

export const TKA_TARGET_DATE = '2027-04-04';

export const TKA_QUESTIONS: TkaQuestion[] = [
  // ===================== BAHASA INDONESIA (9 Soal) =====================
  {
    id: 'bi-01',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Tekstual',
    cognitiveLevel: 'Menemukan Informasi Tersurat',
    type: 'single',
    difficulty: 1,
    points: 10,
    stimulus: {
      title: 'Hutan Kota sebagai Penyerap Panas',
      kind: 'teks',
      paragraphs: [
        'Suhu udara di kawasan pusat kota pada siang hari kerap lebih tinggi 2°C hingga 4°C dibandingkan daerah pinggiran yang masih rimbun. Fenomena ini dikenal sebagai efek pulau bahang perkotaan (urban heat island) yang dipicu oleh dominasi beton dan aspal.',
        'Salah satu langkah mitigasi yang efektif adalah memperluas hutan kota dengan kanopi pohon berlapis. Selain menurunkan suhu mikro melalui penguapan daun, tajuk pohon juga mampu menahan hingga 30% debu melayang di sekitar jalan protokol dan menyediakan ruang resapan air hujan.',
      ],
      source: 'Disadur dari ringkasan artikel lingkungan perkotaan.',
    },
    prompt: 'Berdasarkan teks tersebut, manfaat langsung kanopi pohon berlapis terhadap kualitas udara di sekitar jalan protokol adalah…',
    options: [
      { id: 'a', label: 'A', text: 'Menggantikan seluruh fungsi beton dan aspal di pusat kota' },
      { id: 'b', label: 'B', text: 'Menahan hingga 30% debu melayang di sekitar jalan protokol' },
      { id: 'c', label: 'C', text: 'Menurunkan suhu daerah pinggiran hingga lebih dari 4°C' },
      { id: 'd', label: 'D', text: 'Meningkatkan intensitas penguapan air dari jalan beraspal' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Informasi tersurat dinyatakan langsung secara eksplisit dalam kalimat teks tanpa perlu menafsirkan makna tersembunyi.',
    explanation: 'Pada paragraf kedua tertulis secara eksplisit: "tajuk pohon juga mampu menahan hingga 30% debu melayang di sekitar jalan protokol." Opsi lain tidak sesuai dengan pernyataan teks.',
  },
  {
    id: 'bi-02',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Inferensial',
    cognitiveLevel: 'Menyimpulkan Ide Pokok',
    type: 'single',
    difficulty: 3,
    points: 30,
    stimulus: {
      title: 'Kebiasaan Membaca Mendalam di Era Notifikasi',
      kind: 'teks',
      paragraphs: [
        'Sebagian besar pembaca muda saat ini terbiasa memindai informasi secara cepat dari layar ponsel. Pergerakan mata membentuk pola huruf F: baris awal dibaca penuh, lalu perhatian melompat ke kata kunci di sisi kiri layar sebelum beralih ke tautan lain.',
        'Kebiasaan memindai memang membantu menyaring berita ringkas dalam waktu singkat. Namun, saat menghadapi bacaan panjang yang menuntut penalaran sebab-akibat, kemampuan membaca mendalam (deep reading) tetap tidak tergantikan agar pembaca tidak mudah salah menyimpulkan.',
      ],
    },
    prompt: 'Simpulan utama yang paling tepat dari keseluruhan teks tersebut adalah…',
    options: [
      { id: 'a', label: 'A', text: 'Membaca di layar ponsel selalu menyebabkan salah pengertian pada semua jenis berita' },
      { id: 'b', label: 'B', text: 'Teknik memindai berguna untuk menyaring informasi singkat, tetapi membaca mendalam tetap diperlukan untuk memahami teks kompleks' },
      { id: 'c', label: 'C', text: 'Pembaca muda sebaiknya berhenti menggunakan ponsel untuk membaca berita harian' },
      { id: 'd', label: 'D', text: 'Pola baca huruf F adalah metode terbaik untuk menganalisis bacaan ilmiah panjang' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Simpulan utama merangkum gagasan inti dari setiap paragraf secara seimbang tanpa menambahkan klaim ekstrem.',
    explanation: 'Paragraf 1 menjelaskan fenomena memindai cepat, sedangkan paragraf 2 menegaskan sisi guna sekaligus keterbatasannya sehingga membaca mendalam tetap penting untuk bacaan kompleks. Opsi A, C, dan D terlalu ekstrem atau bertentangan dengan isi teks.',
  },
  {
    id: 'bi-03',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Inferensial',
    cognitiveLevel: 'Menyimpulkan Watak & Amanat',
    type: 'single',
    difficulty: 2,
    points: 20,
    stimulus: {
      title: 'Sepeda Pinjaman Raka',
      kind: 'teks',
      paragraphs: [
        'Pagi itu ban sepeda Dira kempes tepat sebelum jadwal ulangan. Raka, yang biasanya tiba paling awal untuk belajar sendiri di kelas, melihat Dira tergesa-gesa di persimpangan. Tanpa banyak bicara, ia menyerahkan sepedanya.',
        '"Pakai saja dulu supaya tidak terlambat. Aku bisa jalan cepat, rumahku sudah dekat dari sini," kata Raka. Ketika bel masuk berbunyi lima menit kemudian, Dira sudah duduk rapi di bangku, sementara Raka masih melangkah pelan sambil tersenyum.',
      ],
    },
    prompt: 'Sifat tokoh Raka yang paling menonjol berdasarkan tindakan dan ucapannya adalah…',
    options: [
      { id: 'a', label: 'A', text: 'Rela berkorban dan peduli terhadap teman' },
      { id: 'b', label: 'B', text: 'Suka menunda waktu kedatangan ke sekolah' },
      { id: 'c', label: 'C', text: 'Cemas tidak bisa mengerjakan soal ulangan' },
      { id: 'd', label: 'D', text: 'Ingin mendapatkan pujian dari guru kelas' },
    ],
    correctOptionIds: ['a'],
    conceptSummary: 'Watak tokoh dalam teks fiksi dapat disimpulkan dari kombinasi tindakan nyata, dialog, dan konsekuensi yang rela ia terima.',
    explanation: 'Raka rela melepas kebiasaan datang paling awal dan berjalan kaki agar Dira tidak terlambat mengikuti ulangan, lalu tetap tersenyum tanpa mengeluh. Itu menunjukkan sikap peduli dan rela berkorban.',
  },
  {
    id: 'bi-04',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Evaluasi dan Apresiasi',
    cognitiveLevel: 'Menilai Kesesuaian Pernyataan',
    type: 'multiple',
    difficulty: 5,
    points: 60,
    stimulus: {
      title: 'Penggunaan Energi Listrik Rumah Tangga',
      kind: 'tabel',
      table: {
        headers: ['Peralatan', 'Daya Rata-rata', 'Durasi Harian', 'Saran Hemat'],
        rows: [
          ['Lampu LED', '10 watt', '6 jam', 'Matikan saat ruangan kosong'],
          ['Pendingin Ruangan', '750 watt', '5 jam', 'Atur suhu 25°C dan tutup pintu'],
          ['Penanak Nasi', '350 watt', '2 jam', 'Cabut mode penghangat bila tidak perlu'],
          ['Kulkas', '120 watt', '24 jam', 'Jangan terlalu sering membuka pintu'],
        ],
      },
      source: 'Simulasi profil pemakaian listrik harian keluarga.',
    },
    prompt: 'Pilih semua pernyataan yang BENAR berdasarkan tabel di atas! (Pilihan Ganda Kompleks — boleh lebih dari satu jawaban)',
    options: [
      { id: 'a', label: 'A', text: 'Pendingin ruangan memiliki daya rata-rata paling besar dibandingkan peralatan lain' },
      { id: 'b', label: 'B', text: 'Konsumsi energi harian lampu LED (60 Wh) lebih besar daripada penanak nasi (700 Wh)' },
      { id: 'c', label: 'C', text: 'Total energi harian kulkas mencapai 2.880 Wh karena menyala 24 jam' },
      { id: 'd', label: 'D', text: 'Menutup pintu saat AC menyala merupakan saran penghematan pada tabel' },
    ],
    correctOptionIds: ['a', 'c', 'd'],
    conceptSummary: 'Energi listrik dihitung dengan Daya (watt) × Durasi (jam) = Wh. Pada pilihan ganda kompleks, evaluasi kebenaran setiap pernyataan satu per satu.',
    explanation: 'Pernyataan A benar (750 W terbesar). Pernyataan B salah karena 60 Wh lebih kecil dari 700 Wh. Pernyataan C benar (120 × 24 = 2.880 Wh). Pernyataan D benar sesuai kolom Saran Hemat untuk Pendingin Ruangan.',
  },
  {
    id: 'bi-05',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Tekstual',
    cognitiveLevel: 'Makna Kosakata Kontekstual',
    type: 'single',
    difficulty: 2,
    points: 20,
    stimulus: {
      title: 'Arsip Digital Sekolah',
      kind: 'teks',
      paragraphs: [
        'Digitalisasi buku catatan sejarah lokal di perpustakaan sekolah membantu mencegah kerusakan akibat kelembapan udara. Koleksi langka yang dulu rentan lapuk kini dapat diakses siswa secara terkurasi tanpa harus sering disentuh lembaran aslinya.',
      ],
    },
    prompt: 'Makna kata "rentan" dalam kalimat kedua teks tersebut paling dekat dengan…',
    options: [
      { id: 'a', label: 'A', text: 'Mudah terkena atau peka terhadap kerusakan' },
      { id: 'b', label: 'B', text: 'Sulit ditemukan di katalog perpustakaan' },
      { id: 'c', label: 'C', text: 'Terbuat dari bahan sintetis tahan air' },
      { id: 'd', label: 'D', text: 'Bernilai jual tinggi di pasar buku' },
    ],
    correctOptionIds: ['a'],
    conceptSummary: 'Arti kata dapat dipastikan dengan melihat konteks sebelum dan sesudahnya serta mengujinya dengan kata pengganti di kalimat yang sama.',
    explanation: 'Frasa "rentan lapuk" dan kalimat sebelumnya "mencegah kerusakan akibat kelembapan" menegaskan bahwa "rentan" bermakna mudah terkena/mengalami kerusakan.',
  },
  {
    id: 'bi-06',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Evaluasi dan Apresiasi',
    cognitiveLevel: 'Menilai Relevansi Argumen',
    type: 'single',
    difficulty: 3,
    points: 30,
    stimulus: {
      title: 'Program Bank Sampah di Sekolah',
      kind: 'teks',
      paragraphs: [
        'Sejak memulai program bank sampah enam bulan lalu, volume sampah plastik di kantin turun hampir separuhnya. Siswa tidak lagi membuang botol sekali pakai secara sembarangan karena setiap 1 kg plastik terpilah dapat ditukar poin perlengkapan belajar.',
        'Meski demikian, ketua tim lingkungan mencatat tantangan baru: masih ada botol yang belum dibilas sehingga mengurangi nilai jual di pengepul.',
      ],
    },
    prompt: 'Langkah evaluasi paling relevan untuk mengatasi tantangan yang disebutkan pada paragraf kedua adalah…',
    options: [
      { id: 'a', label: 'A', text: 'Menghapus seluruh poin perlengkapan belajar agar siswa tidak menyetor botol' },
      { id: 'b', label: 'B', text: 'Menyediakan fasilitas bilas sederhana dan panduan pemilahan di dekat titik kumpul bank sampah' },
      { id: 'c', label: 'C', text: 'Melarang siswa membeli seluruh jenis makanan di area sekolah' },
      { id: 'd', label: 'D', text: 'Menaikkan harga botol plastik agar jumlah sampah meningkat kembali' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Evaluasi solusi yang baik harus langsung menjawab akar masalah yang dinyatakan dalam teks secara realistis dan konstruktif.',
    explanation: 'Masalah pada paragraf kedua adalah botol yang belum dibilas sehingga menurunkan nilai jual. Menyediakan tempat bilas dan panduan pemilahan langsung menyelesaikan akar masalah tersebut.',
  },
  {
    id: 'bi-07',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Inferensial',
    cognitiveLevel: 'Makna Kiasan & Ungkapan',
    type: 'single',
    difficulty: 3,
    points: 30,
    stimulus: {
      title: 'Perjalanan Kelompok Paduan Suara',
      kind: 'teks',
      paragraphs: [
        'Di awal latihan, suara para anggota masih berjalan sendiri-sendiri. Baru setelah tiga pekan berlatih mendengarkan satu sama lain, mereka tak lagi mengejar sorotan pribadi dan akhirnya tampil selaras sebagai satu napas di panggung provinsi.',
      ],
    },
    prompt: 'Ungkapan "tampil selaras sebagai satu napas" dalam teks tersebut bermakna…',
    options: [
      { id: 'a', label: 'A', text: 'Seluruh anggota bernyanyi dengan sangat pelan karena kelelahan' },
      { id: 'b', label: 'B', text: 'Bernyanyi hanya dalam satu tarikan napas sepanjang lagu selesai' },
      { id: 'c', label: 'C', text: 'Menampilkan kekompakan dan kesatuan harmoni tanpa menonjolkan ego sendiri' },
      { id: 'd', label: 'D', text: 'Menunjuk satu penyanyi utama untuk menggantikan seluruh kelompok' },
    ],
    correctOptionIds: ['c'],
    conceptSummary: 'Ungkapan kiasan tidak diartikan secara harfiah, melainkan dikaitkan dengan kontras kalimat sebelumnya.',
    explanation: 'Kontras antara "berjalan sendiri-sendiri / mengejar sorotan pribadi" dengan "satu napas" menunjukkan makna kiasan kekompakan dan kesatuan harmoni tim.',
  },
  {
    id: 'bi-08',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Pemahaman Tekstual',
    cognitiveLevel: 'Mengidentifikasi Hubungan Sebab-Akibat',
    type: 'multiple',
    difficulty: 4,
    points: 45,
    stimulus: {
      title: 'Dampak Pola Tidur terhadap Fokus Belajar',
      kind: 'teks',
      paragraphs: [
        'Selama tidur nyenyak, otak mengonsolidasikan informasi yang dipelajari sepanjang hari menjadi memori jangka panjang. Pelajar yang tidur kurang dari enam jam secara rutin cenderung lebih sulit berkonsentrasi saat membaca teks panjang dan lebih mudah lupa konsep yang baru dihafal.',
        'Sebaliknya, jadwal tidur yang konsisten selama 7 hingga 8 jam membantu menjaga kestabilan suasana hati serta kecepatan pengambilan keputusan ketika menghadapi ujian.',
      ],
    },
    prompt: 'Pilih semua pernyataan yang sesuai dengan hubungan sebab-akibat dalam teks! (Pilihan Ganda Kompleks)',
    options: [
      { id: 'a', label: 'A', text: 'Kurang tidur rutin menyebabkan kesulitan berkonsentrasi saat membaca teks panjang' },
      { id: 'b', label: 'B', text: 'Tidur nyenyak membantu memindahkan informasi harian ke memori jangka panjang' },
      { id: 'c', label: 'C', text: 'Tidur di bawah lima jam meningkatkan kecepatan pengambilan keputusan ujian' },
      { id: 'd', label: 'D', text: 'Jadwal tidur konsisten 7–8 jam berkontribusi pada kestabilan suasana hati' },
    ],
    correctOptionIds: ['a', 'b', 'd'],
    conceptSummary: 'Hubungan sebab-akibat dikenali lewat penanda seperti "selama", "sehingga", "cenderung", dan "membantu".',
    explanation: 'A, B, dan D sesuai langsung dengan pernyataan teks. C bertentangan karena teks menyebut jadwal tidur konsisten 7–8 jam (bukan di bawah 5 jam) yang membantu kecepatan pengambilan keputusan.',
  },
  {
    id: 'bi-09',
    subject: 'bahasa_indonesia',
    subjectLabel: 'Bahasa Indonesia',
    topic: 'Evaluasi dan Apresiasi',
    cognitiveLevel: 'Membedakan Fakta dan Opini',
    type: 'single',
    difficulty: 2,
    points: 20,
    stimulus: {
      title: 'Jalur Sepeda Perkotaan',
      kind: 'teks',
      paragraphs: [
        '(1) Panjang jalur sepeda terproteksi di kota itu bertambah 12 kilometer pada tahun 2026. (2) Kehadiran jalur baru tersebut jelas menjadikan kota itu sebagai kota paling nyaman di seluruh Asia Tenggara. (3) Data dinas perhubungan mencatat kenaikan jumlah pesepeda harian sebesar 18%. (4) Setiap jalur dilengkapi pembatas karet setinggi 15 cm.',
      ],
    },
    prompt: 'Kalimat yang merupakan OPINI (pendapat subjektif) pada paragraf tersebut adalah kalimat nomor…',
    options: [
      { id: 'a', label: 'A', text: 'Kalimat (1)' },
      { id: 'b', label: 'B', text: 'Kalimat (2)' },
      { id: 'c', label: 'C', text: 'Kalimat (3)' },
      { id: 'd', label: 'D', text: 'Kalimat (4)' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Fakta dapat diverifikasi secara objektif lewat pengukuran atau data resmi, sedangkan opini memuat penilaian subjektif ("jelas", "paling nyaman", "sebaiknya").',
    explanation: 'Kalimat (1), (3), dan (4) menyajikan data terukur yang dapat diverifikasi. Kalimat (2) memuat klaim evaluatif subjektif "jelas menjadikan... paling nyaman".',
  },

  // ===================== MATEMATIKA (9 Soal) =====================
  {
    id: 'mtk-01',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Bilangan',
    cognitiveLevel: 'Penerapan Persen & Diskon Bertahap',
    type: 'single',
    difficulty: 3,
    points: 30,
    prompt: 'Harga sebuah buku persiapan TKA adalah Rp120.000. Toko memberikan diskon 20%, lalu khusus pembayaran nontunai diberikan potongan tambahan 10% dari harga setelah diskon pertama. Berapa total yang harus dibayar?',
    options: [
      { id: 'a', label: 'A', text: 'Rp84.000' },
      { id: 'b', label: 'B', text: 'Rp86.400' },
      { id: 'c', label: 'C', text: 'Rp90.000' },
      { id: 'd', label: 'D', text: 'Rp96.000' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Diskon bertahap dihitung berurutan dari harga terbaru (bukan dijumlahkan langsung 20% + 10% = 30%).',
    explanation: 'Setelah diskon 20%: Rp120.000 × 0,8 = Rp96.000. Setelah diskon tambahan 10% dari Rp96.000: Rp96.000 × 0,9 = Rp86.400.',
  },
  {
    id: 'mtk-02',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Bilangan',
    cognitiveLevel: 'Penalaran Rasio & Pecahan',
    type: 'single',
    difficulty: 1,
    points: 10,
    prompt: 'Seorang pelajar membagi waktu belajarnya selama 2 jam 30 menit untuk Bahasa Indonesia dan Matematika dengan rasio 2 : 3. Berapa menit waktu yang dialokasikan untuk Matematika?',
    options: [
      { id: 'a', label: 'A', text: '60 menit' },
      { id: 'b', label: 'B', text: '75 menit' },
      { id: 'c', label: 'C', text: '90 menit' },
      { id: 'd', label: 'D', text: '100 menit' },
    ],
    correctOptionIds: ['c'],
    conceptSummary: 'Konversikan satuan ke menit terlebih dahulu, lalu gunakan bagian rasio dibagi jumlah seluruh bagian rasio.',
    explanation: '2 jam 30 menit = 150 menit. Jumlah bagian rasio = 2 + 3 = 5. Porsi Matematika = (3 / 5) × 150 menit = 90 menit.',
  },
  {
    id: 'mtk-03',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Aljabar',
    cognitiveLevel: 'Pemodelan Persamaan Linear',
    type: 'single',
    difficulty: 3,
    points: 30,
    prompt: 'Harga 3 buku tulis dan 2 pulpen adalah Rp23.000. Jika harga 1 buku tulis Rp1.000 lebih mahal daripada 1 pulpen, maka harga 1 buku tulis adalah…',
    options: [
      { id: 'a', label: 'A', text: 'Rp4.000' },
      { id: 'b', label: 'B', text: 'Rp5.000' },
      { id: 'c', label: 'C', text: 'Rp5.500' },
      { id: 'd', label: 'D', text: 'Rp6.000' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Ubah kalimat cerita menjadi variabel (misal pulpen = p, buku = p + 1.000) lalu substitusi ke persamaan total harga.',
    explanation: 'Misal harga pulpen = p, maka harga buku = p + 1.000. Substitusi: 3(p + 1.000) + 2p = 23.000 ⇒ 5p + 3.000 = 23.000 ⇒ 5p = 20.000 ⇒ p = 4.000. Jadi harga 1 buku = 4.000 + 1.000 = Rp5.000.',
  },
  {
    id: 'mtk-04',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Aljabar',
    cognitiveLevel: 'Penalaran Barisan Aritmetika',
    type: 'single',
    difficulty: 2,
    points: 20,
    prompt: 'Rani berlatih soal TKA dengan target bertambah tetap setiap hari. Pada hari ke-1 ia mengerjakan 6 soal, hari ke-2 mengerjakan 10 soal, dan hari ke-3 mengerjakan 14 soal. Berapa jumlah soal yang dikerjakan Rani pada hari ke-10?',
    options: [
      { id: 'a', label: 'A', text: '38 soal' },
      { id: 'b', label: 'B', text: '40 soal' },
      { id: 'c', label: 'C', text: '42 soal' },
      { id: 'd', label: 'D', text: '46 soal' },
    ],
    correctOptionIds: ['c'],
    conceptSummary: 'Pada barisan aritmetika dengan suku awal a dan beda b, suku ke-n dihitung dengan Un = a + (n − 1)b.',
    explanation: 'Suku pertama a = 6, beda tetap b = 10 − 6 = 4. Untuk n = 10: U10 = 6 + (10 − 1) × 4 = 6 + 36 = 42 soal.',
  },
  {
    id: 'mtk-05',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Geometri dan Pengukuran',
    cognitiveLevel: 'Penerapan Luas & Keliling',
    type: 'single',
    difficulty: 4,
    points: 45,
    prompt: 'Sebuah taman berbentuk persegi panjang berukuran 16 m × 10 m. Di sekeliling bagian luar taman dibuat jalan setapak selebar 1 m dengan biaya pemasangan ubin Rp100.000 per m². Berapa total biaya pemasangan ubin jalan setapak tersebut?',
    options: [
      { id: 'a', label: 'A', text: 'Rp5.200.000' },
      { id: 'b', label: 'B', text: 'Rp5.600.000' },
      { id: 'c', label: 'C', text: 'Rp6.000.000' },
      { id: 'd', label: 'D', text: 'Rp6.400.000' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Jalan selebar 1 m di sekeliling luar menambah panjang total dan lebar total masing-masing 2 × 1 m = 2 m. Luas jalan = luas besar − luas taman.',
    explanation: 'Ukuran luar termasuk jalan: (16 + 2) × (10 + 2) = 18 × 12 = 216 m². Luas taman = 16 × 10 = 160 m². Luas jalan = 216 − 160 = 56 m². Biaya = 56 × Rp100.000 = Rp5.600.000.',
  },
  {
    id: 'mtk-06',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Geometri dan Pengukuran',
    cognitiveLevel: 'Volume Bangun Ruang & Konversi',
    type: 'single',
    difficulty: 3,
    points: 30,
    prompt: 'Sebuah akuarium berbentuk balok dengan panjang 80 cm, lebar 50 cm, dan tinggi 40 cm akan diisi air hingga 3/4 bagian tingginya. Berapa liter air yang dibutuhkan? (1 liter = 1.000 cm³)',
    options: [
      { id: 'a', label: 'A', text: '100 liter' },
      { id: 'b', label: 'B', text: '120 liter' },
      { id: 'c', label: 'C', text: '140 liter' },
      { id: 'd', label: 'D', text: '160 liter' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Hitung volume penuh balok (p × l × t), kalikan bagian isi (3/4), lalu bagi 1.000 untuk mengubah cm³ menjadi liter.',
    explanation: 'Volume penuh = 80 × 50 × 40 = 160.000 cm³ = 160 liter. Karena diisi 3/4 tinggi, volume air = (3/4) × 160 = 120 liter.',
  },
  {
    id: 'mtk-07',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Data dan Peluang',
    cognitiveLevel: 'Evaluasi Data Tabel',
    type: 'multiple',
    difficulty: 5,
    points: 60,
    stimulus: {
      title: 'Nilai Latihan Mingguan 5 Siswa',
      kind: 'tabel',
      table: {
        headers: ['Nama Siswa', 'B. Indonesia', 'Matematika'],
        rows: [
          ['Ayu', '84', '76'],
          ['Bima', '78', '82'],
          ['Citra', '90', '88'],
          ['Dimas', '72', '70'],
          ['Eka', '86', '84'],
        ],
      },
    },
    prompt: 'Pilih semua pernyataan yang BENAR berdasarkan data nilai di atas! (Pilihan Ganda Kompleks)',
    options: [
      { id: 'a', label: 'A', text: 'Rata-rata nilai Bahasa Indonesia kelima siswa adalah 82' },
      { id: 'b', label: 'B', text: 'Median nilai Matematika kelima siswa adalah 82' },
      { id: 'c', label: 'C', text: 'Jangkauan (selisih tertinggi dan terendah) nilai Bahasa Indonesia adalah 18' },
      { id: 'd', label: 'D', text: 'Rata-rata nilai Matematika lebih tinggi daripada rata-rata Bahasa Indonesia' },
    ],
    correctOptionIds: ['a', 'b', 'c'],
    conceptSummary: 'Rata-rata = jumlah data ÷ banyak data. Median = nilai tengah setelah data diurutkan. Jangkauan = nilai maksimum − nilai minimum.',
    explanation: 'B. Indonesia: jumlah = 84+78+90+72+86 = 410 ⇒ rata-rata = 82 (A benar). Matematika urut: 70, 76, 82, 84, 88 ⇒ median = 82 (B benar), rata-rata = 400 ÷ 5 = 80 (D salah). Jangkauan B. Indonesia = 90 − 72 = 18 (C benar).',
  },
  {
    id: 'mtk-08',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Data dan Peluang',
    cognitiveLevel: 'Peluang Kejadian Sederhana',
    type: 'single',
    difficulty: 2,
    points: 20,
    prompt: 'Di dalam sebuah kotak terdapat 4 bola biru, 5 bola hijau, dan 3 bola kuning. Jika diambil 1 bola secara acak, peluang terambil bola BUKAN hijau adalah…',
    options: [
      { id: 'a', label: 'A', text: '5/12' },
      { id: 'b', label: 'B', text: '7/12' },
      { id: 'c', label: 'C', text: '1/3' },
      { id: 'd', label: 'D', text: '3/4' },
    ],
    correctOptionIds: ['b'],
    conceptSummary: 'Peluang komplemen (bukan kejadian A) = 1 − P(A), atau hitung langsung jumlah bola selain hijau dibagi total bola.',
    explanation: 'Total bola = 4 + 5 + 3 = 12. Bola bukan hijau = biru + kuning = 4 + 3 = 7. Jadi peluangnya adalah 7/12.',
  },
  {
    id: 'mtk-09',
    subject: 'matematika',
    subjectLabel: 'Matematika',
    topic: 'Bilangan',
    cognitiveLevel: 'Penalaran FPB / KPK',
    type: 'single',
    difficulty: 4,
    points: 45,
    prompt: 'Lampu indikator hijau menyala setiap 12 menit, sedangkan lampu kuning menyala setiap 18 menit. Jika keduanya menyala bersamaan pukul 07.15, pada pukul berapa keduanya akan menyala bersamaan kembali untuk pertama kalinya?',
    options: [
      { id: 'a', label: 'A', text: '07.33' },
      { id: 'b', label: 'B', text: '07.45' },
      { id: 'c', label: 'C', text: '07.51' },
      { id: 'd', label: 'D', text: '08.05' },
    ],
    correctOptionIds: ['c'],
    conceptSummary: 'Soal tentang kejadian berulang yang terjadi bersamaan lagi selalu menggunakan Kelipatan Persekutuan Terkecil (KPK).',
    explanation: 'KPK dari 12 (2² × 3) dan 18 (2 × 3²) adalah 2² × 3² = 36 menit. Maka keduanya menyala bersamaan kembali pada pukul 07.15 + 36 menit = 07.51.',
  },
];

export function evaluateAnswer(question: TkaQuestion, selectedOptionIds: string[]): boolean {
  const uniqueSelected = [...new Set(selectedOptionIds)].sort();
  const sortedCorrect = [...new Set(question.correctOptionIds)].sort();
  if (uniqueSelected.length !== sortedCorrect.length) {
    return false;
  }
  return uniqueSelected.every((id, idx) => id === sortedCorrect[idx]);
}
