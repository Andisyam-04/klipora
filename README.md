<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-terang.png">
  <img src="docs/images/logo-gelap.png" alt="Klipora" width="320">
</picture>

### Video panjang jadi klip 9:16 yang siap diunggah — dikerjakan tim agen AI, disetujui oleh Anda.

[![CI](https://github.com/Andisyam-04/klipora/actions/workflows/ci.yml/badge.svg)](https://github.com/Andisyam-04/klipora/actions/workflows/ci.yml)
[![Lisensi: MIT](https://img.shields.io/badge/Lisensi-MIT-2ea44f.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-render-007808?logo=ffmpeg&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-kantor%203D-000000?logo=threedotjs&logoColor=white)

[Fitur](#-fitur-unggulan) •
[Tim Agen](#-tim-agen-ai) •
[Cara Kerja](#-cara-kerja) •
[Mulai Cepat](#-mulai-cepat) •
[Konfigurasi](#%EF%B8%8F-konfigurasi) •
[Dokumentasi Lengkap](docs/DOKUMENTASI.md)

<br>

<img src="docs/images/beranda.png" alt="Halaman depan Klipora" width="900">

</div>

---

## 📌 Tentang

**Klipora** adalah aplikasi web yang mengubah video panjang (file sendiri atau **link YouTube**) menjadi klip pendek vertikal **9:16** untuk TikTok, Reels, dan Shorts. Pengguna cukup menempelkan link, lalu **6 agen AI** di sebuah *kantor virtual 3D* bekerja berurutan: memilih momen terbaik, memotong, memberi subtitle yang selaras per kata, menambah efek sinematik, menulis caption, dan memeriksa mutu serta etika.

Klipora tidak pernah memposting otomatis. Setiap video **wajib disetujui manusia** sebelum bisa diunduh.

Selain memotong klip, Klipora juga bisa **membuat video baru** dari foto produk (slideshow dengan voice-over), dari template teks animasi, dan (opsional) dari klip AI generatif image-to-video.

## ✨ Fitur Unggulan

| | Fitur | Keterangan |
|---|---|---|
| 🔗 | **Dua sumber video** | Unggah MP4/MOV/WebM atau tempel link YouTube. Hanya bagian yang dipotong yang diunduh. |
| 🎯 | **Pilihkan otomatis** | Menilai grafik *"paling sering diputar ulang"* YouTube, kepadatan ucapan, dan hook pembuka, lalu membuat 1–5 opsi klip terbaik yang tidak saling tumpang tindih. |
| 💬 | **Subtitle selaras suara** | Waktu per kata diambil dari subtitle YouTube atau deteksi suara. Tersedia **14 gaya** (Estetik, Reel, Tegas, Neon, Ketik, Paduan, Tangga, Maroon, Klasik, Manis, Jumbo, Kinetik, Coret, Biasa). |
| 🎬 | **Efek sinematik** | Color grading, vignette, transisi xfade, kilau cahaya, zoom hentak, teks pop, dan bar progres. |
| 📐 | **Reframe 9:16** | Otomatis, crop kiri/tengah/kanan, atau latar blur untuk video mendatar. |
| 🏷️ | **Merek toko** | Logo/watermark, warna khas, font berlisensi OFL, serta intro & outro merek. |
| 🛍️ | **Video dari foto produk** | 3–10 foto → slideshow dengan teks harga, ajakan beli, voice-over (Edge/Google/Gemini/OpenAI/SAPI), dan musik bebas royalti. |
| 🏢 | **Kantor virtual 3D** | Status tiap agen tampil langsung dalam kantor Three.js. |
| 🛡️ | **Penjaga mutu & etika** | Cek rasio, subtitle, durasi, izin sumber, klaim produk, dan hak cipta sebelum unduhan dibuka. |
| 💸 | **Kendali biaya** | Estimasi sebelum klip AI dibuat, anggaran per proyek, dan produksi berhenti otomatis saat anggaran habis. |
| 🧪 | **Mode demo** | Berjalan penuh tanpa kunci API apa pun. Hasil diberi label "data contoh". |

<div align="center">
<img src="docs/images/gaya-subtitle.png" alt="14 gaya subtitle" width="520">
<br><sub>14 gaya subtitle, contohnya langsung tampil di pratinjau ponsel</sub>
</div>

## 🤖 Tim Agen AI

Setiap agen punya 5 komponen: **peran, goal, instruksi & larangan, tools, dan memori** (lihat [`src/agents/definisi.js`](src/agents/definisi.js)).

| # | Agen | Peran | Tools utama |
|:-:|---|---|---|
| 1 | **Raka Pratama** | Koordinator | `arahkan_permintaan`, `adakan_rapat` |
| 2 | **Bima Santoso** | Kurator Momen | `pilih_sorotan`, `tinjau_hook`, `buat_storyboard` |
| 3 | **Laras Wulandari** | Penata Subtitle | `transkripsi`, `sinkron_suara`, `buat_subtitle` |
| 4 | **Arjuna Hidayat** | Editor Video | `potong_video`, `reframe_9x16`, `efek_sinematik` |
| 5 | **Sekar Ayuningtyas** | Penulis Caption | caption & hashtag + kredit sumber |
| 6 | **Teguh Wibowo** | Penjaga Mutu & Etika | cek rasio, subtitle, durasi, izin, klaim, hak cipta |

<div align="center">
<img src="docs/images/kantor-virtual-3d.png" alt="Kantor virtual 3D" width="760">
<br><sub>Kantor Virtual 3D (Three.js): status tiap agen tampil secara langsung</sub>
</div>

## 🔄 Cara Kerja

```mermaid
flowchart LR
    A["🔗 Link YouTube /<br>📁 Unggah video"] --> B["🧭 Raka<br>Koordinator"]
    B --> C["🎯 Bima<br>Pilih momen & hook"]
    C --> D["💬 Laras<br>Subtitle per kata"]
    D --> E["🎬 Arjuna<br>Potong, reframe, efek"]
    E --> F["✍️ Sekar<br>Caption & hashtag"]
    F --> G["🛡️ Teguh<br>Mutu & etika"]
    G --> H{"👤 Disetujui<br>pengguna?"}
    H -- Ya --> I["⬇️ Unduh .mp4, .srt, caption"]
    H -- Tidak --> C
```

1. **Pilih video**: unggah file atau tempel link YouTube, lalu klik *Ambil video*.
2. **Tentukan bagian klip**: *Pilihkan otomatis* (1–5 opsi) atau *Atur sendiri* titik mulai & durasi.
3. **Pilih gaya subtitle**: contohnya langsung terlihat di pratinjau ponsel.
4. **Sentuhan akhir**: efek sinematik + centang izin video, lalu *Potong & buat*.
5. **Agen bekerja**: *Mengunduh → Memotong → Memberi efek → Selesai* dengan progres langsung.
6. **Tinjau, setujui & unduh**: cek pemeriksaan akhir, setujui, lalu unduh `.mp4` dan `.srt`.

## 🚀 Mulai Cepat

**Prasyarat:** [Node.js](https://nodejs.org) 18 atau lebih baru. FFmpeg ikut terpasang otomatis lewat `ffmpeg-static`. Untuk fitur link YouTube, pasang juga [yt-dlp](https://github.com/yt-dlp/yt-dlp).

> [!NOTE]
> **Linux:** binary `ffmpeg-static` untuk Linux tidak menyertakan filter `drawtext` yang dipakai untuk teks & subtitle. Pasang ffmpeg sistem (`sudo apt install ffmpeg`) lalu jalankan dengan `FFMPEG_BIN=/usr/bin/ffmpeg npm start`.

```bash
# 1. Klon repo
git clone https://github.com/Andisyam-04/klipora.git
cd klipora

# 2. Pasang dependensi
npm install

# 3. (Opsional) salin konfigurasi; tanpa .env aplikasi berjalan dalam mode demo
cp .env.example .env          # Windows: copy .env.example .env

# 4. Isi data awal (template, storyboard, basis pengetahuan, musik)
npm run seed

# 5. Jalankan
npm start                     # buka http://localhost:3000
```

Pasang yt-dlp (pilih salah satu):

```bash
python -m pip install -U "yt-dlp[default]"   # disarankan
winget install yt-dlp.yt-dlp                 # Windows
brew install yt-dlp                          # macOS
```

### Menjalankan tes

```bash
npm test    # tes unit + integrasi (node --test), memakai yt-dlp tiruan sehingga tidak butuh internet
```

## ⚙️ Konfigurasi

Semua konfigurasi lewat `.env` (lihat [`.env.example`](.env.example)). **Semua kunci boleh dikosongkan**: aplikasi tetap berjalan dalam mode demo.

| Variabel | Bawaan | Keterangan |
|---|---|---|
| `PORT` | `3000` | Port server |
| `TTS_PROVIDER` | `demo` | `demo` · `edge` (gratis) · `google` · `gemini` · `openai` · `sapi` |
| `TTS_API_KEY` | – | Kunci API untuk penyedia TTS berbayar |
| `VIDEO_PROVIDER` | `demo` | `demo` · `replicate` · `fal` · `http` (klip AI generatif) |
| `VIDEO_MODEL` / `VIDEO_API_KEY` | – | Model & kunci penyedia video |
| `DEFAULT_PROJECT_BUDGET` | `2` | Anggaran maksimum per proyek (USD) |
| `STUDIO_WAJIB_LOGIN` | `1` | `0` = dasbor bisa dibuka tanpa login (pemakaian lokal) |
| `YTDLP_PATH` | – | Path yt-dlp jika tidak ada di PATH |

> [!IMPORTANT]
> Jangan pernah meng-commit file `.env`. File ini sudah tercantum di `.gitignore`.

## 🗂️ Struktur Proyek

```
klipora/
├── server.js                 # API Express + berkas statis
├── src/
│   ├── agents/               # definisi & logika 6 agen AI
│   ├── pipeline/             # buatVideo (wizard), klipAi (antrean, webhook, anggaran)
│   ├── providers/
│   │   ├── video/            # VideoProvider: demo, replicate, fal, http
│   │   └── tts/              # penyedia text-to-speech
│   ├── youtube.js            # validasi link, yt-dlp, job, rate limit
│   ├── sorotan.js            # "Pilihkan otomatis": heatmap + analisis subtitle
│   ├── sinkron.js            # sinkronisasi subtitle per kata dengan suara
│   ├── efek.js               # subtitle bergaya, stiker, intro/outro, sinematik
│   ├── merek.js              # merek toko: logo, warna, font
│   └── ...
├── public/                   # antarmuka (SPA tanpa framework) + kantor 3D Three.js
├── assets/                   # font OFL & foto contoh
├── test/                     # tes unit & integrasi (node --test)
└── docs/                     # dokumentasi teknis & gambar
```

## 🧰 Teknologi

| Lapisan | Teknologi |
|---|---|
| Backend | Node.js, Express, Multer |
| Video & audio | FFmpeg / FFprobe (`ffmpeg-static`), yt-dlp, Sharp |
| Suara | Microsoft Edge TTS, Google TTS, Gemini, OpenAI, Windows SAPI |
| Frontend | HTML, CSS, JavaScript murni, Three.js |
| Penyimpanan | Basis data JSON lokal (`data/db.json`) |
| Tes | `node:test` bawaan Node.js |

## 🛡️ Keamanan & Etika

- Kata sandi di-hash dengan **scrypt**, sesi memakai cookie `HttpOnly`, dan IP diblokir sementara setelah 10 kali gagal masuk.
- URL YouTube divalidasi ketat. yt-dlp dijalankan dengan `spawn` + argumen array (tanpa shell) serta `--ignore-config`.
- Ada rate limit, batas ukuran/durasi unduhan, dan timeout untuk setiap job.
- Pengguna wajib menyatakan video miliknya atau sudah diizinkan. Sumber YouTube dikreditkan di caption.
- Tidak ada deepfake, peniruan suara, atau klaim produk yang tidak ada di data pengguna.
- Musik bawaan dibuat secara prosedural (CC0). Font berlisensi SIL OFL 1.1 (lihat `assets/fonts/`).

Detail lengkap ada di [dokumentasi teknis](docs/DOKUMENTASI.md#evaluasi-dan-etika). Untuk melaporkan celah keamanan, lihat [SECURITY.md](SECURITY.md).

## 📖 Dokumentasi

Dokumentasi teknis lengkap ada di **[docs/DOKUMENTASI.md](docs/DOKUMENTASI.md)**, mencakup:

- Daftar endpoint API YouTube & job
- Detail setiap gaya subtitle dan efek video
- Menambah penyedia video baru (`VideoProvider`)
- Mode demo, kendali biaya, evaluasi kesetiaan produk

## 🤝 Kontribusi

Kontribusi sangat diterima. Baca [CONTRIBUTING.md](CONTRIBUTING.md) untuk panduannya.

## 📄 Lisensi

Kode dirilis di bawah [Lisensi MIT](LICENSE). Font di `assets/fonts/` mengikuti lisensi SIL OFL 1.1 masing-masing.

<div align="center">
<sub>Dibuat dengan ☕ oleh <a href="https://github.com/Andisyam-04">@Andisyam-04</a></sub>
</div>
