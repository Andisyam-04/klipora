# Kebijakan Keamanan

## Melaporkan celah keamanan

Mohon **jangan** melaporkan celah keamanan lewat Issue publik.

Gunakan fitur **[Report a vulnerability](https://github.com/Andisyam-04/klipora/security/advisories/new)** (GitHub private vulnerability reporting) dan sertakan:

- Deskripsi celah dan dampaknya
- Langkah untuk mereproduksi
- Versi/commit yang terdampak
- Saran perbaikan (jika ada)

Laporan akan ditanggapi secepatnya.

## Praktik keamanan di Klipora

- Kata sandi di-hash dengan `scrypt`; sesi memakai cookie `HttpOnly`.
- Blokir IP sementara setelah 10 kali gagal masuk dalam 15 menit.
- URL YouTube divalidasi ketat dan dibangun ulang ke bentuk kanonik.
- yt-dlp dijalankan lewat `spawn` dengan argumen array (tanpa shell), `--ignore-config`, dan pemisah `--`.
- Rate limit, timeout, serta batas ukuran dan durasi unduhan.
- Rahasia disimpan di `.env` yang tidak pernah di-commit.
