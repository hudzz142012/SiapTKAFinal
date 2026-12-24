# SPESIFIKASI LENGKAP PROYEK: SIAPTKA (NATIVE ANDROID REBUILD BLUEPRINT)

Dokumen ini adalah **spesifikasi teknis dan fungsional 100% lengkap** dari aplikasi **SiapTKA**. Gunakan dokumen ini sebagai instruksi utama (prompt master) saat meminta AI lain atau tim pengembang membangun ulang aplikasi ini ke versi **Native Android (Kotlin + Jetpack Compose)** agar arsitektur, tampilan, logika bisnis, dan basis datanya sama persis tanpa ada fitur yang tertinggal.

---

## 1. Identitas & Ringkasan Proyek

- **Nama Aplikasi:** SiapTKA
- **Deskripsi:** Aplikasi persiapan ujian Tes Kemampuan Akademik (TKA) Kelas 9 SMP/MTs menuju target ujian nasional **4 April 2027**.
- **Mata Pelajaran Inti:** 
  1. **Bahasa Indonesia** (Literasi membaca: pemahaman tekstual, inferensial, evaluasi dan apresiasi).
  2. **Matematika** (Penalaran: bilangan, aljabar, geometri & pengukuran, data & peluang).
- **Target Pengguna:** Siswa kelas 9 SMP di seluruh Indonesia yang berambisi menghadapi TKA secara kompetitif dan terukur.
- **Warna Utama & Tema UI:** Clean, modern, mobile-first.
  - Primary Hero: Deep Slate-Sky (`#0C4A6E` / `#0B4F7A`)
  - Accent / Poin: Cerulean Sky (`#0284C7`)
  - Streak / Trophy: Warm Amber (`#D97706` / `#F59E0B`)
  - Sukses / Bank Soal: Emerald Green (`#059669` / `#10B981`)
  - Latar Belakang: Off-white Canvas (`#F8FAFC` / `#F5F8FC`)

---

## 2. Arsitektur Teknis Android yang Direkomendasikan

- **Bahasa & UI Framework:** Kotlin + Jetpack Compose (Material 3).
- **Arsitektur:** MVVM / MVI (Model-View-ViewModel / Intent) dengan `StateFlow` dan Coroutines.
- **Navigasi:** Jetpack Navigation Compose (5 Tab Utama + 1 Tab Khusus Admin):
  1. `home` (Beranda)
  2. `practice` (Latihan Soal)
  3. `ranking` (Papan Peringkat / Hall of Fame)
  4. `tutor` (Tutor AI Pengunci Jawaban)
  5. `progress` (Progres & Pengaturan Akun)
  6. `admin` (Khusus Developer: `hudzzgj@gmail.com`)
- **Penyimpanan Lokal:** Room Database / DataStore (untuk caching offline saat tidak ada sinyal).
- **Backend & Cloud:** Firebase Firestore + Firebase Authentication (Google Sign-In).
- **Layanan AI:** Google Gemini API (Interactions API / `@google/genai` atau via backend proxy).

---

## 3. Skema Basis Data (Cloud Firestore) & Aturan Keamanan

### A. Koleksi `users/{userId}`
Dokumen profil pribadi siswa (PII terlindungi).
```json
{
  "uid": "STRING (User UID, max 128 chars)",
  "displayName": "STRING (Nama siswa, 1-100 chars)",
  "email": "STRING (Email siswa, max 150 chars)",
  "examDate": "STRING (Format YYYY-MM-DD, default '2027-04-04')",
  "city": "STRING (Kota/Kabupaten hasil GPS, max 60 chars)",
  "cityLocked": "BOOLEAN (True jika sudah dikunci permanen)",
  "cityLockedAt": "TIMESTAMP (Waktu saat GPS dikunci)",
  "currentStreak": "INTEGER (Streak hari berturut-turut)",
  "longestStreak": "INTEGER (Rekor streak terpanjang)",
  "lastStudyDate": "STRING (Format YYYY-MM-DD)",
  "recentActiveDates": ["STRING YYYY-MM-DD (Maksimal 7 hari terakhir)"],
  "totalAnswered": "INTEGER (Total soal yang pernah dikerjakan)",
  "totalCorrect": "INTEGER (Total jawaban benar)",
  "totalPoints": "INTEGER (Akumulasi poin)",
  "createdAt": "TIMESTAMP",
  "updatedAt": "TIMESTAMP"
}
```

### B. Subkoleksi `users/{userId}/attempts/{attemptId}`
Riwayat pengerjaan soal (jawaban tersimpan dan terkunci permanen).
```json
{
  "uid": "STRING",
  "questionId": "STRING (ID soal, max 64 chars)",
  "subject": "STRING ('bahasa_indonesia' | 'matematika')",
  "topic": "STRING (max 80 chars)",
  "selectedOptionIds": ["STRING (Pilihan siswa, misal ['b'])"],
  "isCorrect": "BOOLEAN",
  "difficulty": "INTEGER (1 - 5)",
  "pointsEarned": "INTEGER (0 jika salah, 10-60 jika benar)",
  "savedAt": "TIMESTAMP"
}
```

### C. Subkoleksi `users/{userId}/reports/latest`
Laporan analisis AI kelemahan siswa.
```json
{
  "uid": "STRING",
  "summary": "STRING (Ringkasan evaluasi, max 1200 chars)",
  "weakestTopics": ["STRING (Maksimal 5 topik terlemah)"],
  "recommendedTopic": "STRING (Topik prioritas latihan berikutnya)",
  "recommendedSubject": "STRING ('bahasa_indonesia' | 'matematika' | 'semua')",
  "recommendedAction": "STRING (Langkah konkret, max 600 chars)",
  "studyTip": "STRING (Tips belajar ringkas, max 500 chars)",
  "generatedAt": "TIMESTAMP"
}
```

### D. Koleksi Publik `leaderboard/{userId}`
Data peringkat global tanpa email (aman dibaca publik).
```json
{
  "uid": "STRING",
  "displayName": "STRING (max 60 chars)",
  "city": "STRING (Kota siswa untuk ranking lokal)",
  "cityLocked": "BOOLEAN",
  "isPublic": "BOOLEAN (true)",
  "totalPoints": "INTEGER",
  "totalAnswered": "INTEGER",
  "totalCorrect": "INTEGER",
  "currentStreak": "INTEGER",
  "updatedAt": "TIMESTAMP"
}
```

### E. Koleksi Bersama `questions/{questionId}`
Bank soal harian hasil AI yang dipakai bersama seluruh siswa.
```json
{
  "id": "STRING (Unique ID, misal 'ai_20261223_...')",
  "subject": "STRING ('bahasa_indonesia' | 'matematika')",
  "subjectLabel": "STRING ('Bahasa Indonesia' | 'Matematika')",
  "topic": "STRING (max 80 chars)",
  "cognitiveLevel": "STRING (max 100 chars)",
  "type": "STRING ('single' | 'multiple')",
  "difficulty": "INTEGER (1 - 5)",
  "points": "INTEGER (10, 20, 30, 45, 60)",
  "dateKey": "STRING ('YYYY-MM-DD')",
  "isPublic": "BOOLEAN (true)",
  "stimulusTitle": "STRING (Opsional, max 160 chars)",
  "stimulusParagraphs": ["STRING (Paragraf bacaan, max 1200 chars)"],
  "prompt": "STRING (Teks pertanyaan, 10 - 1200 chars)",
  "options": [
    { "id": "a", "label": "A", "text": "STRING" },
    { "id": "b", "label": "B", "text": "STRING" },
    { "id": "c", "label": "C", "text": "STRING" },
    { "id": "d", "label": "D", "text": "STRING" }
  ],
  "correctOptionIds": ["STRING (misal ['a'])"],
  "conceptSummary": "STRING (Konsep dasar, max 600 chars)",
  "explanation": "STRING (Pembahasan lengkap, max 1200 chars)",
  "createdBy": "STRING (UID pembuat)",
  "createdAt": "TIMESTAMP"
}
```

### F. Aturan Keamanan Firestore (`firestore.rules`)
- **Default Deny:** Semua akses ditutup kecuali ditentukan.
- **Single-Write City Lock:** Kolom `city` dan `cityLocked` pada `users` dan `leaderboard` hanya boleh ditulis **1 KALI**. Sekali `cityLocked == true`, user tidak dapat mengubahnya lagi.
- **Admin Bypass:** Email `hudzzgj@gmail.com` memiliki hak akses khusus:
  - Boleh membaca daftar seluruh pengguna (`allow list: if isAdmin()`).
  - Boleh membuka kunci kota (`cityLocked = false, city = ''`).
  - Boleh mereset/mengoreksi poin atau streak.
  - Boleh menghapus entri dari `leaderboard`.
  - Boleh menghapus soal yang tidak sesuai dari `questions`.

---

## 4. Logika Bisnis & Fitur Inti

### 1. Format ID Peserta (`TKA-XXXXXX`)
Setiap pengguna memiliki ID siswa unik berbasis hash deterministik dari UID (atau 'local' jika guest):
- Algoritma: 32-bit FNV-1a Hash dari string UID -> Modulo 900.000 + 100.000 -> menghasilkan angka 6 digit.
- Format: `TKA-123456`.
- ID ini konsisten di perangkat yang sama dan ditampilkan di Banner Beranda serta Halaman Akun/Progres.

### 2. Sistem Poin & Tingkat Ambis (Rank Tiers)
Poin didapat saat menjawab soal dengan benar berdasarkan tingkat bintang/kesulitan:
- **★1 (Dasar):** 10 Poin
- **★2 (Mudah):** 20 Poin
- **★3 (Sedang):** 30 Poin
- **★4 (Sulit):** 45 Poin
- **★5 (HOTS):** 60 Poin
*(Jawaban salah mendapatkan 0 poin, tidak ada minus).*

**5 Tingkatan Ambis:**
1. **Pemula TKA** (0 - 99 Poin)
2. **Pejuang Muda** (100 - 299 Poin)
3. **Penalar Andal** (300 - 599 Poin)
4. **Kandidat Juara** (600 - 999 Poin)
5. **Ambis Nasional** (1.000+ Poin)

### 3. Logika Streak & Api Hidup (Living Flame)
- Jika belajar di hari yang sama: streak tetap.
- Jika belajar di hari berikutnya (H+1): streak bertambah +1.
- Jika terlewat > 1 hari: streak kembali ke 1.
- **Interaksi Api:** Mengetuk elemen api menampilkan quote motivasi acak (misal: *"Wussh! Api belajarmu berkobar kencang. Pertahankan!"*).
- Pelacak 7 hari terakhir: Menampilkan status aktif lingkaran Sen - Min.

### 4. Banner Profil Beranda (Sleek Horizontal Banner)
- **Tampilan:** Persegi panjang ramping, warna Deep Slate-Sky (`#0C4A6E`) dengan overlay meja belajar halus (opacity ~12%).
- **Sisi Kiri:** Foto profil bulat (lingkaran putih tipis + dot online hijau) atau inisial nama jika belum ada foto.
- **Sisi Kanan (Align Right):**
  - Ikon matahari/bulan + sapaan waktu otomatis (Selamat Pagi / Siang / Sore / Malam).
  - Nama siswa huruf tebal (Kapital).
  - ID Peserta `TKA-XXXXXX` dan nama kota (jika sudah terkunci).
  - Tag program: `TKA 9 SMP · Target 4 April 2027`.
- **Baris Bawah (Countdown & CTA):**
  - Hitung mundur horizontal kompak: `[X]h : [X]j : [X]m : [X]d menuju TKA`.
  - Tombol **Mulai Latihan** (Warna kuning amber `#F59E0B`).

### 5. Dialog Izin GPS & Penguncian Kota Permanen
- **Tampilan:** Dialog modal bergaya Android native (bukan form ketik manual).
- **Alur Izin:**
  1. Meminta izin akses lokasi perangkat (`ACCESS_COARSE_LOCATION` atau `ACCESS_FINE_LOCATION`).
  2. Menampilkan visual perkiraan lokasi (hanya kota/kabupaten).
  3. Membaca koordinat lintang & bujur (in-memory saja, tidak disimpan ke server).
  4. Melakukan Reverse Geocoding ke API resmi untuk mendapatkan nama Kota/Kabupaten (contoh: `"Kota Bandung"` atau `"Kabupaten Sleman"`).
  5. Menampilkan konfirmasi hasil kota dengan peringatan gembok: *"Kota ini akan dikunci permanen untuk peringkat lokal dan tidak bisa diubah lagi."*
  6. Saat tombol **Kunci Kota Permanen** ditekan, simpan `city` dan `cityLocked: true` ke Firestore.

### 6. Podium Top 3 & Peringkat Nasional vs Kota (Slide / Carousel)
- **Desain Podium 2 - 1 - 3:**
  - Posisi 1 (Tengah): Balok kuning emas tertinggi, avatar bermahkota mahkota emas mengambang, badge juara #1.
  - Posisi 2 (Kiri): Balok perak sedang, badge perak #2.
  - Posisi 3 (Kanan): Balok perunggu lebih rendah, badge perunggu #3.
- **Fitur Slide / Switcher:**
  - Tab geser: **Nasional** ↔ **[Nama Kota Siswa]**.
  - Dapat digeser dengan gesture *swipe* horizontal kiri/kanan.
  - Jika siswa belum menetapkan kota, slide Kota menampilkan tombol *"Aktifkan GPS untuk Peringkat Kota"*.

### 7. Bank Soal AI Harian (Target 100 Soal/Hari)
- Tombol **+10 Soal AI**: Menghasilkan batch 10 soal baru berstandar Pusmendik Kemendikdasmen secara instan via Gemini API.
- Tipe soal: Pilihan ganda biasa (single) dan pilihan ganda kompleks (multiple, lebih dari 1 jawaban benar).
- Soal yang dibuat otomatis tersimpan ke Firestore koleksi `questions` agar bisa dikerjakan oleh seluruh siswa lain.

### 8. Tutor AI Pengunci Jawaban (Answer-Locked Tutor)
- Siswa dapat berdiskusi dengan AI tentang soal tertentu.
- **Mode Terkunci (Sebelum tombol Simpan Jawaban ditekan):**
  - AI **DILARANG KERAS** membocorkan huruf jawaban (A, B, C, D) atau membenarkan tebakan siswa.
  - AI menggunakan metode Socratic: memberikan pertanyaan pemantik, rumus dasar, atau cara memahami bacaan.
- **Mode Terbuka (Setelah tombol Simpan Jawaban ditekan):**
  - Kunci jawaban dan pembahasan resmi terbuka. AI boleh membahas mengapa opsi tersebut benar dan mengevaluasi jawaban siswa.

### 9. Analisis Kelemahan Belajar AI
- Membaca akurasi per topik dari kedua mapel (Bahasa Indonesia & Matematika).
- Mengirim data statistik topik ke Gemini API.
- Output JSON: Ringkasan kelemahan, daftar topik terlemah, topik prioritas rekomendasi, dan tips belajar konkret.

### 10. Ruang Admin Developer (Khusus `hudzzgj@gmail.com`)
- Tab rahasia hanya tampil jika email yang login terverifikasi adalah `hudzzgj@gmail.com`.
- Fitur Panel Admin:
  1. Ringkasan KPI: Total Pengguna, Kota Terkunci, Peserta Ranking, Soal AI Aktif.
  2. Pencarian cepat pengguna berdasarkan nama, email, kota, atau `TKA-XXXXXX`.
  3. Tombol **Buka Kunci Kota**: Untuk mereset status kunci GPS jika ada siswa yang salah lokasi atau pindah sekolah.
  4. Tombol **Atur Poin**: Untuk mengoreksi poin ranking jika terjadi kecurangan.
  5. Tombol **Hapus dari Ranking**: Menghapus entri tanpa menghapus akun siswa.
  6. Tombol **Hapus Soal**: Menghapus soal AI yang cacat dari bank soal bersama.

---

## 5. System Prompt AI & Spesifikasi API

### A. System Instruction: Tutor AI (`gemini-flash-latest`)
```text
Kamu adalah tutor TKA (Tes Kemampuan Akademik) Kelas 9 SMP berbahasa Indonesia yang sabar, ringkas, dan jelas.
Jika STATUS = LOCKED (Jawaban belum disimpan):
1. JANGAN PERNAH memberitahu, membocorkan, atau mengonfirmasi huruf jawaban (A/B/C/D).
2. Jika siswa bertanya "apakah jawabannya A?", tolak dengan sopan dan jelaskan bahwa kunci baru terbuka setelah jawaban disimpan.
3. Bantu hanya dengan konsep dasar, rumus, atau petunjuk langkah awal (metode Socratic). Maksimal 3-5 kalimat.
Jika STATUS = UNLOCKED (Jawaban sudah disimpan):
Bahas kunci jawaban, bandingkan dengan jawaban siswa, dan beri pembahasan langkah lengkap.
```

### B. Prompt Generator Soal AI Harian
```text
Buat 10 soal latihan TKA (Tes Kemampuan Akademik) Kelas 9 SMP baru dan orisinal sesuai standar Pusmendik Kemendikdasmen.
Mapel: 5 soal Bahasa Indonesia (literasi teks dengan stimulus bacaan), 5 soal Matematika (penalaran bilangan/aljabar/geometri).
Variasikan difficulty dari 1 (Dasar, 10 poin) hingga 5 (HOTS, 60 poin). Sertakan minimal 2 soal pilihan ganda kompleks (multiple).
Format output: JSON Array sesuai schema TkaQuestion dengan id opsi persis "a", "b", "c", "d".
```

### C. Prompt Analisis Kelemahan Siswa
```text
Analisis hasil latihan TKA siswa kelas 9 menuju ujian 4 April 2027 berdasarkan statistik akurasi per topik.
Identifikasi topik terlemah, berikan ringkasan objektif memotivasi, tentukan satu topik rekomendasi utama, dan berikan tips belajar konkret.
Format output: JSON object { summary, weakestTopics, recommendedTopic, recommendedSubject, recommendedAction, studyTip }.
```

---

## 6. Checklist Verifikasi Hasil Build Native

AI atau pengembang yang membangun versi native wajib memastikan:
- [ ] Siswa otomatis mendapatkan ID berformat `TKA-XXXXXX` saat membuka aplikasi.
- [ ] Banner atas berbentuk persegi panjang ramping dengan teks sapaan dan nama rata kanan.
- [ ] Streak harian memiliki animasi api dan bertambah jika belajar setiap hari.
- [ ] Diagram skor berbentuk lingkaran (donut chart) dengan persentase benar/salah.
- [ ] Dialog GPS meminta izin perangkat dan mengunci kota secara permanen (write-once).
- [ ] Podium Top 3 memiliki susunan balok 2 - 1 - 3 dengan mahkota mengambang pada posisi 1.
- [ ] Slider / tab geser dapat berpindah mulus antara Peringkat Nasional dan Kota.
- [ ] Tutor AI tidak membocorkan kunci jawaban sebelum tombol Simpan ditekan.
- [ ] Akun `hudzzgj@gmail.com` memiliki akses ke Panel Admin untuk mengelola user dan bank soal.
