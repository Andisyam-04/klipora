# Dokumentasi Teknis Klipora

> ← Kembali ke [README](../README.md)

Klipora memotong dan memberi subtitle pada video mentah, dan juga **membuat video baru** dari foto produk, template, dan (opsional) klip AI generatif. Semua pekerjaan dikerjakan oleh tim agent AI yang statusnya tampil langsung di Beranda.

## Menjalankan

```bash
npm install          # FFmpeg ikut terpasang lewat ffmpeg-static, tidak perlu instalasi terpisah
npm run seed         # data awal (template, storyboard, basis pengetahuan, musik)
npm start            # buka http://localhost:3000
npm test             # tes unit + integrasi (node --test), termasuk tes link YouTube dengan yt-dlp tiruan
```

Butuh Node.js 18 atau lebih baru. Tanpa `.env`, aplikasi otomatis berjalan dalam **mode demo**. Fitur **Potong Klip dari link YouTube** butuh `yt-dlp` (lihat [Sumber video dari YouTube](#sumber-video-dari-youtube)).

## Akun (Masuk & Daftar)

Halaman depan (`#/awal`) terbuka untuk umum. Dasbor dan seluruh `/api` (kecuali `/api/auth/*` dan webhook video) wajib masuk.

- Daftar di `#/daftar`: nama, email, kata sandi (minimal 8 karakter, berisi huruf dan angka), dan persetujuan etika.
- Kata sandi disimpan sebagai hash `scrypt`. Sesi disimpan di cookie `HttpOnly` dan berlaku 7 hari. Setelah 10 kali gagal masuk dalam 15 menit, IP diblokir sementara.
- Proyek dipakai bersama oleh semua akun di satu instalasi.
- Untuk pemakaian lokal tanpa login, isi `STUDIO_WAJIB_LOGIN=0` di `.env`.

## Mode gelap

Tombol bulan/matahari di bilah atas mengganti tema terang/gelap. Pilihan disimpan di browser (`localStorage`, kunci `studio-tema`); bila belum pernah dipilih, tema mengikuti pengaturan sistem. Mode gelap berlaku untuk dasbor; halaman depan, Masuk, dan Daftar tetap memakai tampilannya sendiri.

## Tiga mode pembuatan

| Mode | Cara kerja | Biaya |
|---|---|---|
| 1. Dari Foto Produk (utama) | 3–10 foto → slideshow 9:16 dengan zoom/geser halus, transisi, teks (nama, harga, ajakan beli), voice-over, subtitle, musik bebas royalti. Dirender dengan FFmpeg. | Murah (hanya TTS) |
| 2. Dari Template | promo, diskon, hitung mundur, testimoni, cara pesan, pengumuman → video teks animasi | Gratis (FFmpeg) |
| 3. Klip AI Generatif (opsional, default **nonaktif**) | image-to-video yang **selalu** dimulai dari foto produk asli; 4–10 detik per klip, maksimal 3 klip per video, digabung dengan slideshow | Per detik, perlu persetujuan |

## Wizard "Buat Video"

a. Pilih tujuan (promo produk, cara pembuatan/resep, testimoni, diskon, edukasi)
b. Unggah foto, isi info produk, dan centang izin foto
c. Pilih gaya, durasi (15/30/45 detik), bahasa voice-over dan subtitle, mode, efek sinematik (aktif bawaan), gaya subtitle (karaoke/biasa), dan stiker promo
d. Storyboard dan naskah dari Bima Santoso: **setujui** atau minta revisi (wajib sebelum render)
e. Estimasi biaya klip AI: **setujui** atau tolak (wajib sebelum klip dibuat)
f. Tunggu proses di Beranda
g. Hasil: pratinjau, lalu **setujui** sebelum unduhan video, `.srt`, caption, dan hashtag dibuka. Tidak ada posting otomatis.

## Merek toko

Halaman **Merek Toko** (`#/merek`) menyimpan identitas toko per akun. Identitas ini dipasang otomatis di video baru dari ketiga mode (foto, template, potong klip):
- **Logo / watermark**: PNG, JPG, atau WebP maks 5 MB, wajib dicentang "milik toko saya". Logo diperkecil ke maks 600×600. Pilih posisi (kiri, tengah, atau kanan bawah), ukuran (12/16/20% lebar video), dan kejelasan (30–100%). Nama toko bisa ditampilkan di bawah logo.
- **Warna khas**: dipakai untuk teks harga, tombol ajakan, dan latar gradien template. Warna teks disesuaikan otomatis dari kecerahan warna agar tetap terbaca. Jika kosong, warna mengikuti gaya video.
- **Font**: Poppins, Anton, DM Serif Display, Pacifico, atau Righteous. Semua berlisensi SIL OFL dan dicek Teguh Wibowo. Font ini dipakai untuk judul, harga, dan ajakan; subtitle tetap Poppins.
- Merek diletakkan di zona bawah agar tidak menutupi judul, label "DATA CONTOH", atau label AI. Zona teks bawah dan kartu foto otomatis bergeser naik.
- Merek bisa dimatikan per video lewat centang "Pakai merek toko" (`pakai_merek=false`).
- Merek **dibekukan** ke proyek saat proyek dibuat: logonya disalin ke folder proyek. Mengubah merek nanti tidak mengubah proyek yang sudah ada maupun hasil render ulangnya.
- **Intro & outro merek** (bisa dimatikan masing-masing): intro 1,5 detik — logo muncul di tengah lalu terbang ke posisi watermark; outro 2,5 detik — kartu penutup berisi logo dan nama toko di atas tombol ajakan. Hanya untuk video foto (≥5 detik untuk intro, ≥8 detik untuk outro) dan potong klip. Template tidak memakainya karena sudah punya kartu sendiri. Efek ini ditumpuk di atas video, jadi durasi video tidak bertambah. Lihat simulasinya di pratinjau "Intro & outro".

API: `GET/PUT /api/merek`, `POST/DELETE/GET /api/merek/logo`.

## Efek video

- **Tata letak rapi (video foto)**: layar dibagi menjadi zona tetap supaya teks tidak pernah menutupi produk:
  1. Label "DATA CONTOH"/AI di paling atas.
  2. Zona judul/hook.
  3. **Kartu foto**: foto utuh bersudut bulat dengan bayangan, di atas latar foto yang diburamkan dan digelapkan. Ukuran kartu menyesuaikan zoom gaya, jadi saat kamera mendekat pun foto tidak masuk ke zona teks.
  4. Zona bawah untuk subtitle, harga, ajakan, dan testimoni.
  5. Merek toko di paling bawah.

  Teks dibungkus menurut lebar huruf sebenarnya. Baris dibuat seimbang tanpa kata yatim ("40 / cm" tidak terjadi; angka tetap bersama satuannya), font dikecilkan bila perlu, dan kotak tiap baris sama tinggi. Subtitle tidak dibakar ke video bila teks layar adegan itu sudah menyampaikan isi yang sama (harga, ajakan, testimoni, atau judul yang sama dengan narasi), jadi tidak ada teks dobel. Berkas `.srt` tetap lengkap.

- **Efek sinematik otomatis** (bawaan untuk setiap video foto baru; bisa dimatikan di langkah c, `brief.sinematik=false`). Semua efek menyesuaikan gaya (hangat, energik, elegan, minimalis):
  - Color grading dan vignette. Gaya elegan juga mendapat film grain halus.
  - Transisi xfade yang berganti tiap adegan, misalnya energik: zoomin, smoothleft, fadewhite, slideup.
  - Kilau cahaya (light leak) yang melintas saat transisi.
  - Kilap (shine) menyapu produk di adegan harga dan ajakan.
  - Zoom hentak di adegan pembuka.
  - Teks judul, harga, dan ajakan muncul dengan efek pop memantul.
  - Bar progres tipis di atas berwarna merek.

  Durasi video tidak berubah. Teguh Wibowo mencantumkan efek yang dipakai di pemeriksaan akhir. Storyboard lama tanpa transisi per adegan tetap mendapat ragam transisi saat dirender ulang.

  **Template** dan **Potong Klip** juga mendapat efek sinematik bawaan. Sakelarnya ada di masing-masing form (`sinematik:false` di API).
  - Template: vignette, grain halus, dan kontras ringan tanpa menggeser warna palet atau merek. Kilau cahaya muncul di tiap pergantian kartu, kilap di kartu pertama dan terakhir, dan teks utama tiap kartu muncul dengan efek pop.
  - Potong Klip: grading ringan yang aman untuk warna kulit, vignette, zoom hentak, dan kilau pembuka. Ada juga bar progres di atas.
- **Subtitle karaoke** (bawaan untuk video foto dan potong klip baru): kata yang sedang diucapkan menyala dalam kotak berwarna merek (atau warna gaya). Waktu tiap kata dibagi menurut panjang kata. Pilih "Biasa" untuk subtitle kotak hitam klasik. Proyek lama tetap memakai gaya lama.
  - **Potong Klip memakai gaya reel**: potongan pendek 3–4 kata dalam satu baris (dibagi seimbang, angka tetap bersama satuannya), huruf Poppins Bold putih bergaris hitam tanpa kotak, dan kata yang diucapkan disorot kotak bulat hijau (atau warna merek). Posisinya di sekitar 3/4 tinggi layar, naik otomatis di atas merek. Kotak sorot dirender sebagai deret PNG lewat satu input concat FFmpeg, sedangkan teksnya tetap drawtext. Video tegak (rasio ≤ 0,8, rotasi ponsel diperhitungkan) mengisi penuh layar 9:16. Video mendatar tetap utuh di atas latar buram agar isinya tidak terpotong.
    - **Potong Klip gaya estetik** (pilihan bawaan di form Potong Klip; API `subtitle_gaya: "estetik"`): subtitle gaya lirik di tengah layar, maks. 3 kata per tampilan. Memadukan italic serif (DM Serif Display Italic) dan huruf tebal (Inter Bold). Tata letak berganti tiap tampilan (tidak pernah sama dua kali berturut-turut): *klasik* (italic kecil di atas, kata terakhir besar tebal di bawah), *terbalik* (kata pertama besar di atas, sisanya italic di bawah), *sebaris* (italic + kata tebal dalam satu baris), dan *serif* (label kapital kecil di atas, kata besar italic di bawah). Kata besar diberi warna pastel bergantian dengan putih: satu palet dipilih per video, atau warna merek bila cukup terang. Semua huruf kecil tanpa tanda baca di akhir kata, dengan bayangan lembut. Kata akhir yang sangat pendek ("ya", "di") digabung dengan kata sebelumnya. Kedua font berlisensi SIL OFL (`assets/fonts/OFL-dmserifdisplay.txt`, `assets/fonts/OFL-inter.txt`).
    - **Potong Klip gaya tegas, neon, dan ketik** (API `subtitle_gaya: "tegas" | "neon" | "ketik"`):
      - *Tegas*: 1–2 kata KAPITAL Anton besar bergaris hitam tebal yang muncul memantul. Kata utama (terpanjang) berwarna kuning atau warna merek yang cukup terang.
      - *Neon*: huruf kecil Righteous putih dengan pendar berwarna (pink/biru muda/hijau bergantian, atau warna merek). Teks menyala berkedip saat muncul.
      - *Ketik*: kartu gelap selebar kalimat di bawah layar, lalu kata diketik satu per satu tepat saat diucapkan. Kata terbaru berwarna kuning.
      - Semua posisinya otomatis naik di atas merek toko. Font Anton & Righteous berlisensi SIL OFL.
    - **Potong Klip gaya paduan** (API `subtitle_gaya: "paduan"`): dua baris dalam satu tampilan seperti judul poster. Separuh kata pertama ditulis dengan kuas Mr Dafoe putih (huruf kecil, muncul kata demi kata saat diucapkan) dan menumpang sedikit di atas baris kedua. Baris kedua berisi sisa kata dalam huruf KAPITAL League Gothic tinggi ramping warna krem di atas pita gelap; kata yang belum diucapkan tampil samar lalu menyala penuh. Huruf kapital font kuas tidak dipakai karena A/I/J sulit dibaca.
    - **Potong Klip gaya tangga** (API `subtitle_gaya: "tangga"`): hingga tiga kata muncul saat diucapkan, membentuk anak tangga dari kiri bawah ke kanan atas. Tiap kelompok dimulai kembali dari tingkat pertama.
      - Font Mr Dafoe & League Gothic berlisensi SIL OFL (`assets/fonts/OFL-mrdafoe.txt`, `assets/fonts/OFL-leaguegothic.txt`).
    - **Potong Klip gaya maroon, klasik, dan manis** (API `subtitle_gaya: "maroon" | "klasik" | "manis"`):
      - *Maroon*: hanya dua warna, putih dan merah maroon (`#7A1F2B`). Pita maroon selebar kalimat berisi 1–3 kata KAPITAL Poppins Bold putih; kata yang belum diucapkan tampil samar, dan kata yang sedang diucapkan dibalik jadi kotak putih berhuruf maroon.
      - *Klasik*: serif DM Serif Display putih bergaya elegan, hingga 4 kata; tiap kata muncul memudar & naik pelan tepat saat diucapkan.
      - *Manis*: tulisan bulat Pacifico huruf kecil, isi putih dengan garis tebal pink/ungu/oranye bergantian (atau warna merek terang), muncul memantul per potongan.
      - Font DM Serif Display & Pacifico berlisensi SIL OFL (`assets/fonts/OFL-dmserifdisplay.txt`, `assets/fonts/OFL-pacifico.txt`).
    - **Potong Klip gaya jumbo** (API `subtitle_gaya: "jumbo"`): satu kata per tampilan, huruf kecil Poppins Bold raksasa berwarna kuning limau (`#E6E86C`) tanpa kotak atau garis, hanya bayangan lembut. Kata berganti tepat saat diucapkan, tanda baca di tepi kata dibuang, dan kata panjang dikecilkan agar muat selebar layar.
    - **Potong Klip gaya kinetik** (API `subtitle_gaya: "kinetik"`): tipografi bertumpuk seperti poster kutipan, hingga 5 kata per tampilan. Urutannya: baris kecil Inter Bold putih rata kiri di atas, satu kata putih raksasa (huruf kecil), kata kuas Mr Dafoe merah (`#D0312D`) rata kanan yang menumpang di bagian bawah kata besar, lalu kata terakhir kecil rata kanan di bawahnya. Tiap kata muncul tepat saat diucapkan. Jarak baris menyesuaikan bentuk huruf (titik i/j, huruf bertangkai, ekor bawah kata merah). Font Inter berlisensi SIL OFL (`assets/fonts/OFL-inter.txt`).
    - **Potong Klip gaya coret** (API `subtitle_gaya: "coret"`): tulisan tangan spidol Covered By Your Grace berwarna ungu muda (`#C9A6FF`) seperti judul poster film, hingga 3 kata per tampilan dalam dua baris di tengah (kata pertama di atas). Hurufnya bercampur: kata ke-1, 3, … KAPITAL kecuali o/e kecil, kata ke-2, 4, … huruf kecil, sehingga "Nothing ever does" menjadi "NoTHING / ever DoeS". Tiap kata muncul tepat saat diucapkan. Font berlisensi SIL OFL (`assets/fonts/OFL-coveredbyyourgrace.txt`).
    - **Subtitle Potong Klip selaras dengan suara** (`src/sinkron.js`): subtitle tidak lagi dibagi rata sepanjang durasi. Tiap potongan (dan tiap kata besar/sorot) muncul tepat saat katanya diucapkan dan tidak pernah lebih dulu dari suaranya. Waktu diambil dari:
      1. **Waktu per kata subtitle YouTube** (sumber YouTube; selalu diambil walau transkrip diketik sendiri). Transkrip dicocokkan kata per kata dengan acuan itu, dan kata yang diucapkan di luar rentang klip tidak ditampilkan.
      2. **Deteksi suara** dari audio klip (energi per 20 ms dengan ambang adaptif). Kata yang jatuh di jeda hening digeser ke awal suara berikutnya. Untuk unggahan berkas tanpa acuan waktu, kata disebar hanya di bagian bersuara (perkiraan, belum setepat sumber YouTube).

      Tiap potongan tampil minimal 0,45 dtk; bila perlu potongan berikutnya sedikit ditunda (tidak pernah dimajukan). Berkas `.srt` memakai waktu yang sama.
- **Stiker promo animasi** (langkah c wizard, video foto): Promo, Diskon %, Produk baru, Stok terbatas, Gratis ongkir. Stiker memantul masuk, bergoyang pelan di kanan atas di bawah zona judul, lalu menghilang sebelum outro. Teks stiker dibuat server dari pilihan tetap (bukan teks bebas) dan mengikuti bahasa video. Stiker **Diskon %** hanya bisa dipilih untuk tujuan Diskon dengan harga awal > harga promo; persennya dihitung otomatis (dibulatkan ke bawah). Teguh Wibowo meminta penjual memastikan klaim stiker lain (stok, ongkir) benar.

## Sumber video dari YouTube

Di halaman **Potong Klip**, bagian "Video mentah" punya dua tab: **Upload file** (MP4/MOV/WebM, sama seperti sebelumnya) dan **Link YouTube**.

1. Tempel link (`youtube.com/watch?v=…`, `youtu.be/…`, atau `youtube.com/shorts/…`), lalu klik **Ambil video**. Thumbnail, judul, channel, dan durasi akan tampil tanpa mengunduh video.
2. Isi **Mulai dari** dan **Durasi klip** dalam detik (`75`) atau `mm:ss` (`1:15`). Durasi klip maksimal 90 detik dan tidak boleh melewati akhir video.
3. Untuk video mendatar (16:9), pilih reframe: **Otomatis** (perilaku lama), **Crop kiri/tengah/kanan** (jendela 9:16 digeser dan tampil di thumbnail), atau **Blur-background** (seluruh frame terlihat di atas latar buram).
4. Jika kolom Transkrip kosong, tombol **Ambil subtitle otomatis dari YouTube** mengisinya dengan subtitle (manual atau otomatis) yang dipotong sesuai rentang klip. Bila kolom tetap dibiarkan kosong, subtitle itu diambil otomatis saat klip dibuat (jika video tidak punya subtitle, klip dibuat tanpa subtitle). Waktu per kata subtitle YouTube selalu dipakai agar subtitle pas dengan suara.
5. Centang izin (wajib), lalu klik **Potong & buat 9:16**. Progress berjalan lewat tahap *Mengunduh → Memotong → Memberi efek → Selesai*. Hasilnya tampil sebagai pratinjau dulu. Unduhan terbuka setelah video disetujui di halaman proyek, sama seperti hasil upload.

**Pilihkan otomatis (bawaan untuk link YouTube).** Tidak perlu menentukan titik mulai. Pilih jumlah opsi (1/3/4/5) dan durasi tiap opsi (bawaan 30 detik), lalu klik **Pilihkan & buat N opsi klip**. Server menilai seluruh video tanpa mengunduhnya (`src/sorotan.js`) memakai:
- grafik **"paling sering diputar ulang"** YouTube (`heatmap`, bila tersedia; bobot terbesar);
- isi subtitle: kepadatan ucapan, pembuka yang memancing rasa penasaran (*ternyata, rahasia, kenapa, cara, jangan…* atau pertanyaan), kata penekanan, dan klip yang dimulai di awal kalimat serta berakhir di ujung kalimat;
- intro (sapaan pembuka) dan outro (ajakan subscribe/like) dihindari.

Opsi tidak saling tumpang tindih dan diurutkan dari yang terbaik. Tiap opsi diunduh bergiliran lalu diproses seperti klip biasa (subtitle tetap selaras per kata). Tiap opsi menampilkan rentang waktu, cuplikan ucapan, alasan pemilihan, tombol **Putar**, dan tautan **Tinjau & unduh**. Bila video tidak punya subtitle maupun data penonton, opsi disebar merata di 10–90% durasi video. Mode **Atur sendiri** tetap tersedia untuk menentukan rentang secara manual.

Server hanya mengunduh **bagian yang dibutuhkan** (`--download-sections "*MULAI-AKHIR" --force-keyframes-at-cuts`, maks. 1080p, mp4) ke folder sementara. File itu lalu diteruskan ke pipeline Potong Klip yang sudah ada (reframe 9:16, subtitle gaya reel, grading & vignette, zoom hentak, kilau pembuka, bar progres, merek) seolah-olah hasil upload. Folder sementara selalu dihapus, baik saat berhasil maupun gagal.

### Memasang yt-dlp dan ffmpeg

**yt-dlp** (wajib untuk fitur ini). Pilih salah satu:

```bash
# Python 3.9+ (disarankan; pip memasang yt-dlp beserta dependensi opsionalnya)
python -m pip install -U "yt-dlp[default]"

# Windows (winget)
winget install yt-dlp.yt-dlp

# macOS (Homebrew) / Linux
brew install yt-dlp
sudo apt install yt-dlp          # versi paket distro sering tertinggal; pip lebih baru
```

Bisa juga memakai file mandiri `yt-dlp.exe`/`yt-dlp` dari https://github.com/yt-dlp/yt-dlp/releases, lalu isi `YTDLP_PATH` di `.env` dengan path file tersebut. Cek dengan `yt-dlp --version`. YouTube sering berubah, jadi perbarui yt-dlp secara berkala (`python -m pip install -U yt-dlp` atau `yt-dlp -U`). Server mencari yt-dlp berurutan: `YTDLP_PATH` → `yt-dlp` di PATH → `python -m yt_dlp`.

yt-dlp versi baru butuh *JavaScript runtime* untuk YouTube. Server otomatis memberikan Node.js yang sedang berjalan (`--js-runtimes node:<path>`). Ubah lewat `YTDLP_JS_RUNTIME`, atau kosongkan untuk mematikannya.

**ffmpeg** sudah ikut terpasang lewat paket `ffmpeg-static` (`npm install`) dan dipakai juga oleh yt-dlp (`--ffmpeg-location`). Instalasi terpisah tidak perlu. Jika ingin memakai ffmpeg sistem untuk yt-dlp, pasang dulu (`winget install Gyan.FFmpeg`, `brew install ffmpeg`, atau `sudo apt install ffmpeg`), lalu isi `YTDLP_FFMPEG`.

### API

| Endpoint | Isi | Keterangan |
|---|---|---|
| `POST /api/youtube/info` | `{ url }` | `{ title, duration, thumbnail, channel, ... }` lewat `yt-dlp --dump-json --no-playlist` (tanpa unduh) |
| `POST /api/youtube/subtitle` | `{ url, start, duration }` | `{ transkrip, bahasa, otomatis }` (subtitle `--write-auto-subs` dipotong sesuai rentang) |
| `POST /api/youtube/clip` | `{ url, start, duration, izin: true, reframe?, transkrip?, subtitle_gaya?, sinematik?, merek? }` | Membuat background job dan mengembalikan `{ id, tahap, progres, ... }` |
| `GET /api/youtube/job/:id` | – | Polling status: `tahap` = `mengunduh` / `memotong` / `efek` / `selesai` / `gagal`, `progres` 0–100, `proyek_id`, `galat` |
| `POST /api/youtube/sorotan` | `{ url, izin: true, jumlah? (1–5, bawaan 3), duration? (5–90, bawaan 30), reframe?, subtitle_gaya?, sinematik?, merek? }` | Pilihkan otomatis: job yang memilih lalu membuat beberapa opsi klip terbaik. Batas 3 permintaan per 10 menit |
| `GET /api/youtube/sorotan/:id` | – | Polling: `tahap` = `menganalisis` / `memproses` / `selesai` / `gagal`, `sumber_analisis`, dan `klip[]` berisi `{ no, mulai, durasi, alasan, cuplikan, tahap, progres, proyek_id }` |

`reframe`: `otomatis` (bawaan), `kiri`, `tengah`, `kanan`, atau `blur`. `start`/`duration` menerima detik atau `mm:ss`.

### Keamanan dan batas

- URL divalidasi ketat: hanya host YouTube, ID video 11 karakter, dan URL dibangun ulang ke bentuk kanonik. Tanpa playlist.
- yt-dlp dijalankan dengan `spawn` dan argumen array (bukan string shell). URL selalu diletakkan setelah pemisah `--`, ditambah `--ignore-config` agar konfigurasi luar tidak ikut terbaca.
- Rate limit per pengguna/IP: info 20/menit, subtitle 10/menit, klip 6 per 10 menit. Satu unduhan aktif per pengguna dan maks. `YOUTUBE_MAX_CONCURRENT` unduhan sekaligus.
- Timeout (`YOUTUBE_INFO_TIMEOUT_MS`, `YOUTUBE_DOWNLOAD_TIMEOUT_MS`) dan batas ukuran file (`--max-filesize` + pemantau folder, `YOUTUBE_MAX_FILE_MB`). Video lebih panjang dari `YOUTUBE_MAX_VIDEO_SECONDS` dan siaran langsung ditolak.
- Galat yt-dlp diterjemahkan ke pesan bahasa Indonesia: link tidak valid, video private, dibatasi umur/wilayah, khusus anggota, terlalu besar/panjang, gagal diunduh, dan waktu habis.
- Pengguna wajib mencentang bahwa video miliknya sendiri atau sudah ada izin dari pemiliknya. Sumber YouTube dicatat di proyek dan di laporan cek kualitas.

## Agent (5 komponen: peran, goal, instruksi dan larangan, tools, memori)

| Agent | Ruangan | Tools utama |
|---|---|---|
| Raka Pratama (Koordinator) | Koordinasi / Ruang Rapat | `arahkan_permintaan`, `adakan_rapat`. Permintaan potong klip diarahkan ke Bima Santoso → Laras Wulandari → Arjuna Hidayat → Sekar Ayuningtyas → Teguh Wibowo. |
| **Bima Santoso** (Kurator Momen) | **Studio Kreasi** | `pilih_sorotan`, `tinjau_hook`, `buat_storyboard` (template & rapat) |
| Laras Wulandari (Penata Subtitle) | Ruang Suara | `transkripsi`, `sinkron_suara`, `buat_subtitle` |
| Arjuna Hidayat (Editor Video) | Ruang Edit | `potong_video`, `reframe_9x16`, `efek_sinematik`, `buat_video_template` |
| Sekar Ayuningtyas (Penulis Caption) | Meja Naskah | caption & hashtag tiap klip (mengutip isi klip + kredit sumber YouTube) |
| Teguh Wibowo (Penjaga Mutu & Etika) | Ruang Mutu | mutu klip (rasio, subtitle, durasi), izin sumber, klaim, hak cipta |

Definisi lengkap ada di `src/agents/definisi.js`. Setiap klip yang dipotong melewati kelima agent itu secara berurutan, dan statusnya terlihat langsung di Kantor Virtual 3D (`#/kantor`) serta di panel "Kantor Virtual" di Beranda. Permintaan besar (misalnya 10 video promo Lebaran) dibahas di Ruang Rapat.

## Penyedia video (`VideoProvider`)

Penyedia dan model diganti lewat `.env` tanpa mengubah kode (lihat `.env.example`):

```env
VIDEO_PROVIDER=replicate        # demo | replicate | fal | http
VIDEO_MODEL=pemilik/nama-model
VIDEO_API_KEY=...
VIDEO_PRICE_PER_SECOND=0.05
VIDEO_MAX_CLIP_SECONDS=10
VIDEO_ALLOWED_DURATIONS=5,10    # opsional
```

- `http` adalah adaptor generik: `POST {VIDEO_API_URL}` membuat tugas dan `GET {VIDEO_API_URL}/{id}` mengambil status.
- Nama kolom input diatur lewat `VIDEO_INPUT_*_KEY`.
- Pemrosesan berjalan asinkron (antrean, polling, atau webhook `POST /api/webhook/video?secret=...` jika `VIDEO_WEBHOOK_BASE_URL` diisi). Progres tampil di Beranda.
- Menambah penyedia baru: buat turunan `VideoProvider` (`src/providers/video/base.js`) yang mengimplementasikan `kirim()`, `cekStatus()`, dan opsional `parseWebhook()`, lalu panggil `daftarkanPenyedia('nama', () => KelasBaru)` dari `src/providers/video/index.js`.

Voice-over: `TTS_PROVIDER=demo | edge | google | gemini | openai | sapi`.
- **gemini**: key dari Google AI Studio (`TTS_API_KEY`). Model bawaan `gemini-3.8-flash-tts` (ubah lewat `TTS_MODEL`), suara stok lewat `TTS_VOICE_ID` (Kore, Aoede, Leda, Zephyr, Puck, Charon, Fenrir, Orus). Proyek Google harus punya billing aktif. Jika belum, API menolak dengan "free tier is not available".
- **edge** (disarankan, gratis): suara neural Microsoft Edge "Read Aloud" (Gadis/Ardi untuk Indonesia, Aria/Guy untuk Inggris). Tanpa kunci API, tetapi butuh internet. Jika gagal tersambung 3×, segmen diganti hening dan video diberi label demo.
- **sapi**: suara lokal Windows. **google**/**openai**: butuh `TTS_API_KEY`.
- Bawaan kode tetap `demo` (hening). Untuk menyalakan suara, isi `TTS_PROVIDER=edge` di `.env`.

## Mode demo

Jika kunci API video atau suara belum diisi, aplikasi tetap berjalan:
- Klip AI dibuat dari foto asli dengan gerak halus FFmpeg, tanpa memanggil AI.
- Voice-over diganti trek hening (subtitle tetap tampil).
- Semua hasil diberi label **"data contoh"**.
- Mode Foto dan Template tetap berjalan penuh dengan FFmpeg.

`DEMO_VIDEO_DRIFT=1` mensimulasikan klip yang menyimpang dari produk, untuk menguji evaluasi.

## Kendali biaya

- Estimasi ditampilkan sebelum klip AI dibuat: durasi tagihan total × harga per detik, ditambah biaya suara.
- Setiap proyek punya anggaran maksimum (bawaan `DEFAULT_PROJECT_BUDGET`). Persetujuan ditolak jika estimasi melebihi anggaran, dan produksi **berhenti otomatis** begitu anggaran tercapai (sisa adegan memakai slideshow).
- Semua pemakaian dicatat di log agent dan ditampilkan di halaman **Laporan**.

## Evaluasi dan etika

- Klip AI wajib dimulai dari foto asli. Teguh Wibowo membandingkan bentuk (hash bingkai awal), warna (histogram), dan detail atau label. Jika menyimpang, klip dibuat ulang maksimal 2 kali, lalu kembali ke slideshow.
- Naskah, teks, dan prompt ditolak jika memuat fitur, bahan, atau klaim (misalnya "organik", "terbaik", angka atau harga) yang tidak ada di data pengguna.
- Video yang memuat klip generatif diberi label **"Dibuat dengan bantuan AI"**.
- Tidak ada wajah atau suara orang nyata, tokoh publik, peniruan suara, talking-head, atau deepfake. Prompt seperti itu ditolak.
- Musik dibuat secara prosedural dan dirilis CC0. Font Poppins, Anton, DM Serif Display, Pacifico, dan Righteous memakai lisensi SIL OFL 1.1 (berkas lisensi ada di `assets/fonts/`). Foto dan logo unggahan wajib dicentang "milik saya atau diizinkan".
- Unduhan hanya dibuka setelah persetujuan manusia. Tidak ada posting otomatis.

## Data awal (seed)

- 6 template video
- 5 contoh storyboard
- 5 entri basis pengetahuan: struktur video promo 15–45 detik, panduan hook, panduan voice-over, aturan musik dan hak cipta, aturan klaim produk

## Struktur

```
server.js                 API Express + berkas statis
src/config.js             konfigurasi .env (dibaca ulang setiap dipakai)
src/agents/               definisi dan logika agent (masKreasi, mbakSuara, kakPotong, pakNilai, ...)
src/pipeline/             buatVideo (wizard), klipAi (antrean, polling, webhook, anggaran), lain
src/providers/video/      VideoProvider + demo, replicate, fal, http
src/providers/tts/        penyedia text-to-speech
src/templates.js          6 template video
src/merek.js              merek toko: logo, warna khas (palet), font OFL, snapshot per proyek
src/efek.js               subtitle karaoke, stiker promo, frame intro/outro merek, tampilan sinematik
src/youtube.js            sumber video dari link YouTube: validasi, yt-dlp (info, unduh sebagian, subtitle), job, rate limit
src/sorotan.js            pilihkan otomatis: menilai bagian terbaik video (heatmap penonton + isi subtitle)
src/seed.js               data awal
public/                   antarmuka (beranda, wizard, laporan, ...)
test/                     tes unit dan integrasi
```
