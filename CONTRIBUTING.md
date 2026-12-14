# Panduan Kontribusi

Terima kasih sudah tertarik berkontribusi ke **Klipora**! 🎬

## Menyiapkan lingkungan

```bash
git clone https://github.com/Andisyam-04/klipora.git
cd klipora
npm install
npm run seed
npm start        # http://localhost:3000
```

Tanpa `.env`, aplikasi berjalan dalam **mode demo**, jadi kunci API tidak diperlukan untuk pengembangan.

## Alur kerja

1. **Fork** repo ini, lalu buat branch dari `main`:
   ```bash
   git checkout -b fitur/nama-fitur
   ```
2. Buat perubahan yang kecil dan terfokus.
3. Tambahkan atau perbarui tes di `test/` untuk perilaku yang berubah.
4. Pastikan semua tes lulus:
   ```bash
   npm test
   ```
5. Commit dengan pesan yang jelas, misalnya `feat: gaya subtitle baru "retro"` atau `fix: subtitle mendahului suara`.
6. Buka **Pull Request** dan jelaskan apa yang diubah serta alasannya.

## Konvensi

- Nama variabel, fungsi, dan pesan antarmuka memakai **bahasa Indonesia**, mengikuti kode yang sudah ada.
- Jangan menambah dependensi tanpa alasan yang kuat.
- Agen baru wajib punya 5 komponen: peran, goal, instruksi & larangan, tools, dan memori (`src/agents/definisi.js`).
- Penyedia video baru dibuat sebagai turunan `VideoProvider` (`src/providers/video/base.js`).
- Font/musik baru wajib berlisensi jelas (misalnya SIL OFL atau CC0) dan menyertakan berkas lisensinya.

## Yang tidak boleh di-commit

- `.env` atau kunci API apa pun
- Folder `data/` (akun pengguna, sesi, video proyek)
- Video/audio hasil render dan `node_modules/`

## Melaporkan bug / usulan fitur

Gunakan [Issues](https://github.com/Andisyam-04/klipora/issues) dengan template yang tersedia. Untuk celah keamanan, ikuti [SECURITY.md](SECURITY.md).
