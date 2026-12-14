// Isi halaman Basis Pengetahuan: panduan memotong video panjang jadi klip vertikal 9:16.
// Semua angka & pilihan di sini mengikuti fitur Potong Klip yang benar-benar ada.

const PANDUAN = [
  {
    topik: 'memilih-momen', ikon: '🎯', warna: '#e2546b',
    judul: 'Memilih momen terbaik',
    ringkas: 'Cara Klipora menilai bagian video yang layak jadi klip.',
    isi: [
      'Mode "Pilihkan otomatis" memberi 3–5 opsi klip dari video YouTube panjang.',
      'Bagian yang paling sering diputar ulang penonton (grafik heatmap YouTube) mendapat nilai lebih tinggi.',
      'Klip yang padat ucapan dan dibuka kata pemancing ("ternyata", "rahasia", "cara", "jangan") lebih diutamakan.',
      'Klip diusahakan berakhir di kalimat yang tuntas, tidak terpotong di tengah ucapan.',
      'Sapaan pembuka dan ajakan subscribe di akhir video dihindari.',
    ],
  },
  {
    topik: 'hook-3-detik', ikon: '⚡', warna: '#f2b632',
    judul: 'Hook 3 detik pertama',
    ringkas: 'Penonton memutuskan lanjut atau geser di awal klip.',
    isi: [
      'Mulai klip tepat di kalimat yang bikin penasaran, bukan di "halo guys".',
      'Pertanyaan atau pernyataan berani di awal membuat orang menonton sampai habis.',
      'Efek sinematik menambah zoom hentak dan kilau di pembuka agar langsung menarik perhatian.',
      'Hindari jeda hening lebih dari 1 detik di awal klip.',
    ],
  },
  {
    topik: 'durasi-platform', ikon: '⏱️', warna: '#7c4dff',
    judul: 'Durasi & platform',
    ringkas: 'Pilih panjang klip sesuai tempat Anda mengunggah.',
    isi: [
      '15 detik (Teaser): cuplikan singkat untuk Story atau iklan.',
      '30 detik (Reels): paling aman untuk Reels dan TikTok, mudah ditonton sampai habis.',
      '45 detik (Cerita): cukup untuk satu cerita utuh atau satu tips lengkap.',
      '60 detik (Shorts): batas aman YouTube Shorts.',
      '90 detik (Maksimal): untuk penjelasan panjang; pastikan isinya tetap padat.',
    ],
  },
  {
    topik: 'reframe-9-16', ikon: '📱', warna: '#3563e9',
    judul: 'Reframe ke 9:16',
    ringkas: 'Mengubah video mendatar menjadi tegak 720×1280.',
    isi: [
      'Otomatis: video tegak mengisi layar; video mendatar tampil utuh di atas latar buram.',
      'Latar buram: seluruh frame terlihat, sisa ruang diisi versi buram videonya.',
      'Crop kiri / tengah / kanan: layar penuh, pilih sisi tempat pembicara berada.',
      'Pilihan reframe muncul saat memakai link YouTube.',
      'Taruh teks penting di tengah 80% layar agar tidak tertutup tombol aplikasi.',
    ],
  },
  {
    topik: 'subtitle-terbaca', ikon: '💬', warna: '#1f9d61',
    judul: 'Subtitle yang mudah dibaca',
    ringkas: 'Sebagian besar penonton menonton tanpa suara.',
    isi: [
      'Subtitle diselaraskan per kata dengan suara, jadi kata muncul tepat saat diucapkan.',
      'Tempel transkrip sendiri (satu kalimat per baris) supaya bebas salah ketik.',
      'Subtitle otomatis YouTube dipakai bila kolom transkrip kosong; periksa ejaannya dulu.',
      'Pilih satu gaya per klip; gaya yang ramai cocok untuk klip pendek dan bertenaga.',
    ],
  },
  {
    topik: 'hak-cipta-izin', ikon: '🛡️', warna: '#9b1c31',
    judul: 'Hak cipta & izin',
    ringkas: 'Pastikan klip aman diunggah ulang.',
    isi: [
      'Hanya potong video milik sendiri atau yang sudah mendapat izin pemiliknya (wajib dicentang).',
      'Dari YouTube, hanya bagian yang dipotong yang diunduh (maks. 1080p).',
      'Musik bawaan Klipora disintesis sendiri dan bebas royalti; musik tambahan wajib berlisensi.',
      'Font Poppins, Inter, Mr Dafoe, League Gothic, DM Serif Display, Pacifico, dan Covered By Your Grace memakai SIL Open Font License 1.1.',
      'Tidak ada deepfake, kloning suara, atau peniruan wajah orang nyata.',
    ],
  },
];

const GAYA = [
  { id: 'estetik', nama: 'Estetik', contoh: '<i>kata yang</i><b>indah</b>', cocok: 'Lifestyle, kecantikan, kuliner', ket: 'Huruf kecil di tengah layar, perpaduan italic serif dan huruf tebal pastel.' },
  { id: 'karaoke', nama: 'Reel', contoh: '<span>kata <mark>aktif</mark></span>', cocok: 'Podcast, ngobrol, jualan live', ket: '3–4 kata per tampilan; kata yang diucapkan disorot kotak warna.' },
  { id: 'tegas', nama: 'Tegas', contoh: '<span>BIKIN <em>VIRAL</em></span>', cocok: 'Motivasi, edukasi, fakta cepat', ket: '1–2 kata kapital besar yang memantul, kata utama berwarna kuning.' },
  { id: 'neon', nama: 'Neon', contoh: '<span>menyala</span>', cocok: 'Musik, gaming, konten malam', ket: 'Huruf bulat bercahaya warna-warni seperti lampu neon.' },
  { id: 'ketik', nama: 'Ketik', contoh: '<span>kata demi <em>kata</em><u></u></span>', cocok: 'Tutorial, cerita, storytime', ket: 'Kartu gelap di bawah; kata muncul satu per satu seperti diketik.' },
  { id: 'paduan', nama: 'Paduan', contoh: '<i>authentic</i><span>OBLISK</span>', cocok: 'Sinematik, travel, quotes', ket: 'Tulisan kuas di atas, huruf tinggi ramping berpita gelap di bawah.' },
  { id: 'biasa', nama: 'Biasa', contoh: '<span class="kotak">teks klasik</span>', cocok: 'Berita, wawancara, formal', ket: 'Subtitle klasik di bawah layar dengan kotak hitam per baris.' },
  { id: 'tangga', nama: 'Tangga', contoh: '<span><b>naik</b> <b>satu</b> <b>tingkat</b></span>', cocok: 'Tutorial, olahraga, motivasi', ket: 'Kata muncul mengikuti ucapan, naik bertingkat dari kiri ke kanan dengan warna putih, mint, dan biru muda.' },
  { id: 'maroon', nama: 'Maroon', contoh: '<span>KATA <mark>AKTIF</mark></span>', cocok: 'Bisnis, berita, konten elegan', ket: 'Hanya putih dan merah maroon: pita maroon dengan kata kapital putih; kata yang diucapkan dibalik jadi kotak putih berhuruf maroon.' },
  { id: 'klasik', nama: 'Klasik', contoh: '<span>Kata yang elegan</span>', cocok: 'Quotes, puisi, sinematik', ket: 'Huruf serif putih yang elegan; kata muncul memudar satu per satu saat diucapkan.' },
  { id: 'manis', nama: 'Manis', contoh: '<span>manis sekali</span>', cocok: 'Vlog, kuliner, konten santai', ket: 'Tulisan bulat huruf kecil, putih bergaris tebal pink/ungu/oranye yang muncul memantul.' },
  { id: 'jumbo', nama: 'Jumbo', contoh: '<span>paradise</span>', cocok: 'Travel, sinematik, musik', ket: 'Satu kata per tampilan, huruf kecil tebal raksasa berwarna kuning limau tanpa kotak, berganti mengikuti ucapan.' },
  { id: 'kinetik', nama: 'Kinetik', contoh: '<span><i>have you</i><b>ever</b><em>asked</em><i>yourself,</i></span>', cocok: 'Quotes, motivasi, storytelling', ket: 'Tipografi bertumpuk: baris kecil putih, satu kata putih raksasa, kata kuas merah yang menumpang, dan baris kecil di bawahnya.' },
  { id: 'coret', nama: 'Coret', contoh: '<span>NoTHING<br>ever DoeS</span>', cocok: 'Sinematik, vlog, film pendek, quotes', ket: 'Tulisan tangan spidol ungu muda dengan huruf besar-kecil bercampur, dua baris di tengah; tiap kata muncul saat diucapkan.' },
];

const RESEP = [
  { judul: 'Podcast & ngobrol', ikon: '🎙️', durasi: '45–60 dtk', gaya: 'Reel', reframe: 'Crop tengah', langkah: ['Tempel link YouTube podcast', 'Pilih "Pilihkan otomatis" → 4 opsi', 'Gaya Reel agar mudah diikuti', 'Bandingkan opsi, unduh yang terbaik'] },
  { judul: 'Tutorial & tips', ikon: '🧑‍🏫', durasi: '30–45 dtk', gaya: 'Ketik', reframe: 'Latar buram', langkah: ['Pilih satu tips yang tuntas', 'Mulai dari kalimat "caranya…"', 'Tempel transkrip sendiri', 'Nyalakan efek sinematik'] },
  { judul: 'Live jualan', ikon: '🛍️', durasi: '15–30 dtk', gaya: 'Reel', reframe: 'Otomatis', langkah: ['Potong saat produk ditunjukkan', 'Sebut harga dalam klip', 'Aktifkan identitas merek', 'Unggah sebagai Reels / TikTok'] },
  { judul: 'Motivasi & quotes', ikon: '🔥', durasi: '15–30 dtk', gaya: 'Tegas', reframe: 'Crop tengah', langkah: ['Ambil satu kalimat terkuat', 'Durasi Teaser atau Reels', 'Gaya Tegas untuk penekanan', 'Biarkan zoom hentak di pembuka'] },
  { judul: 'Vlog & travel', ikon: '✈️', durasi: '30 dtk', gaya: 'Paduan', reframe: 'Latar buram', langkah: ['Pilih momen dengan pemandangan', 'Gaya Paduan bernuansa poster', 'Efek sinematik untuk warna hidup', 'Tempel transkrip agar kuasnya rapi'] },
  { judul: 'Musik & gaming', ikon: '🎮', durasi: '30–45 dtk', gaya: 'Neon', reframe: 'Crop kanan/kiri', langkah: ['Cari momen puncak (paling diputar ulang)', 'Crop ke sisi aksi utama', 'Gaya Neon yang menyala', 'Durasi Reels atau Cerita'] },
];

module.exports = { PANDUAN, GAYA, RESEP };
