# Security Specification — SiapTKA Firestore Rules

## 1. Data Invariants
1. **Owner-Only PII Isolation**: Dokumen `/users/{userId}` memuat `email` dan hanya dapat dibaca/ditulis oleh pemilik akun terverifikasi (`request.auth.uid == userId && request.auth.token.email_verified == true`). Tidak ada `allow list` di `/users`.
2. **Master Gate on Subcollections**: Seluruh akses ke `/users/{userId}/attempts/{attemptId}` dan `/users/{userId}/reports/{reportId}` wajib memverifikasi keberadaan parent `/users/{userId}` dan kesesuaian `uid`.
3. **Immutable Saved Attempts**: Setelah jawaban disimpan di `attempts`, dokumen tidak boleh diubah atau dihapus (`allow update, delete: if false`) untuk menjamin integritas skor dan penguncian jawaban.
4. **Strict Timestamps & Bounds**: `createdAt`, `updatedAt`, `savedAt`, dan `generatedAt` wajib menggunakan `request.time`. Seluruh string dan array memiliki batas ukuran tegas.
5. **Query Enforcer**: Setiap `allow list` mengevaluasi `resource.data.uid == request.auth.uid`.

## 2. "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-User Read**: User B mencoba `get /users/userA`.
2. **Users Directory Scrape**: User B mencoba `list /users`.
3. **Identity Spoofing on Profile Create**: User A mencoba menulis `uid: "userB"` pada `/users/userA`.
4. **Shadow Ghost Field**: User A mengirim `isAdmin: true` saat membuat `/users/userA`.
5. **Oversized DisplayName**: User A mengirim `displayName` sepanjang 500 karakter.
6. **Bad ExamDate Format**: User A mengirim `examDate: "4 April 2027"` alih-alih `YYYY-MM-DD`.
7. **Unverified Email Write**: User dengan `email_verified: false` mencoba menulis profil.
8. **Mutating Locked Attempt**: User A mencoba `update` dokumen `/users/userA/attempts/q1` untuk mengubah `isCorrect: true`.
9. **Deleting Attempt History**: User A mencoba `delete /users/userA/attempts/q1`.
10. **Forged Timestamp**: User A mengirim `savedAt` berupa tanggal client di masa lalu.
11. **Unbounded Array Injection**: User A mengirim `recentActiveDates` berisi 20 item atau `selectedOptionIds` berisi 10 item.
12. **Poisoned Document ID**: User A mencoba membuat dokumen `/users/userA/attempts/` dengan ID berisi spasi/karakter berbahaya atau > 128 karakter.
