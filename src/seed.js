// Data awal (seed): basis pengetahuan, template, contoh storyboard.
// Jalankan: npm run seed   (mengosongkan data lalu mengisi ulang)
const fs = require('fs');
const path = require('path');
const db = require('./db');
const { ASSETS_DIR, DATA_DIR } = require('./config');
const masKreasi = require('./agents/masKreasi');
const templates = require('./templates');
const { buatIlustrasi } = require('./ilustrasi');

const KB = [
  {
    topik: 'struktur-video-promo',
    judul: 'Struktur video promo 15–45 detik',
    isi: [
      '15 detik: hook (≤3 dtk) → 1 manfaat utama → harga → ajakan beli. 4–5 adegan.',
      '30 detik: hook → perkenalan → 2 keunggulan → harga → ajakan beli. 6–7 adegan.',
      '45 detik: hook → perkenalan → 3 keunggulan/detail → harga → ajakan beli. 9–10 adegan.',
      'Format 9:16 (720×1280), teks penting di tengah 80% layar agar tidak tertutup tombol aplikasi.',
      'Setiap foto tampil minimal sekali; adegan tanpa narasi dipakai sebagai galeri.',
      'Klip AI dipakai hanya untuk adegan kunci (maks 3 per video, 4–10 detik).',
    ],
  },
  {
    topik: 'panduan-hook',
    judul: 'Panduan hook (3 detik pertama)',
    isi: [
      'Sebut nama produk di 3 detik pertama dan tampilkan foto terbaik.',
      'Pakai pertanyaan atau ajakan ("Sudah pernah coba…?", "Yuk lihat…").',
      'Jangan memakai klaim berlebihan ("terbaik", "nomor 1") kecuali ada di data pengguna.',
      'Gerakan kamera halus (zoom-in pelan) membuat foto diam terasa hidup.',
    ],
  },
  {
    topik: 'panduan-voiceover',
    judul: 'Panduan voice-over',
    isi: [
      'Kecepatan ±2,3 kata per detik (bahasa Indonesia santai).',
      'Satu kalimat per adegan; jeda di transisi.',
      'Hanya memakai suara stok/sintetis dari layanan TTS. Dilarang meniru atau mengkloning suara orang nyata atau tokoh publik.',
      'Musik diturunkan otomatis (ducking) saat voice-over berbicara.',
      'Subtitle maksimal 2 baris, ±30 karakter per baris.',
    ],
  },
  {
    topik: 'aturan-musik-hak-cipta',
    judul: 'Aturan musik & hak cipta',
    isi: [
      'Hanya musik bebas royalti atau berlisensi. Musik bawaan Klipora dikomposisi secara prosedural (CC0).',
      'Musik tambahan wajib dicatat di assets/music/library.json lengkap dengan lisensi dan sumber; tanpa lisensi = tidak dipakai.',
      'Font: Poppins (SIL Open Font License 1.1).',
      'Foto yang diunggah harus milik pengguna atau sudah diizinkan pemiliknya (wajib dicentang).',
      'Video dengan klip generatif diberi label "Dibuat dengan bantuan AI".',
    ],
  },
  {
    topik: 'aturan-klaim-produk',
    judul: 'Aturan klaim produk',
    isi: [
      'Semua teks layar, narasi, dan caption hanya boleh berisi fakta dari data produk pengguna.',
      'Klaim seperti halal, BPOM, organik, tanpa pengawet, handmade, terlaris, garansi, gratis ongkir hanya boleh jika tertulis di data.',
      'Angka (harga, persen, ukuran) harus ada di data; persentase diskon dihitung dari harga awal dan harga promo.',
      'Klip AI tidak boleh mengubah bentuk, warna, atau label produk. Teguh Wibowo membandingkan klip dengan foto asli; jika berubah, buat ulang (maks 2×) atau pakai slideshow.',
      'Tidak ada talking-head, deepfake, atau wajah orang nyata.',
    ],
  },
];

const PRODUK_CONTOH = {
  kue: {
    judul: 'Klepon Bu Sari — promo (data contoh)',
    brief: {
      tujuan: 'promo', gaya: 'hangat', durasi: 15, bahasa: 'id', subtitle: true, mode: 'slideshow',
      produk: {
        nama: 'Klepon Bu Sari', toko: 'Dapur Bu Sari', harga: 25000,
        deskripsi: 'Klepon kenyal berisi gula merah cair, dibalur kelapa parut. Dibuat setiap pagi dengan daun pandan.',
        keunggulan: ['Dibuat setiap pagi', 'Isi gula merah cair'], bahan: ['tepung ketan', 'daun pandan', 'gula merah', 'kelapa parut'],
        langkah: ['Uleni tepung ketan dengan air pandan', 'Isi dengan gula merah lalu bulatkan', 'Rebus sampai mengapung', 'Gulingkan di kelapa parut'],
        cara_pesan: 'WA 0812-0000-0000 (contoh)',
        testimoni: { teks: 'Kleponnya lembut, gula merahnya pas.', nama: 'Ibu Rina (contoh)', izin: true },
      },
    },
  },
  sarung: {
    judul: 'Sarung Tenun Sengkang — diskon + klip AI (data contoh)',
    brief: {
      tujuan: 'diskon', gaya: 'elegan', durasi: 30, bahasa: 'id', subtitle: true, mode: 'ai',
      produk: {
        nama: 'Sarung Tenun Sengkang', toko: 'Tenun Contoh', harga: 299000, harga_awal: 350000, periode_promo: '1–7 April (contoh)',
        deskripsi: 'Sarung tenun motif kotak khas Sengkang. Warna merah marun dengan benang emas.',
        keunggulan: ['Motif kotak khas Sengkang', 'Benang emas'],
        cara_pesan: 'DM Instagram @tenun.contoh',
        testimoni: { teks: 'Motifnya rapi dan warnanya cantik.', nama: 'Pak Andi (contoh)', izin: true },
      },
    },
  },
  pinisi: {
    judul: 'Miniatur Pinisi 40 cm — edukasi (data contoh)',
    brief: {
      tujuan: 'edukasi', gaya: 'minimalis', durasi: 45, bahasa: 'id', subtitle: true, mode: 'slideshow',
      produk: {
        nama: 'Miniatur Pinisi 40 cm', toko: 'Pinisi Craft (contoh)', harga: 450000,
        deskripsi: 'Miniatur kapal Pinisi sepanjang 40 cm. Pinisi adalah kapal layar tradisional dari Sulawesi Selatan. Miniatur ini memakai tujuh layar seperti kapal aslinya.',
        keunggulan: ['Panjang 40 cm', 'Tujuh layar', 'Dilengkapi kotak pajangan'],
        cara_pesan: 'Shopee: Pinisi Craft (contoh)',
      },
    },
  },
};

function fotoContoh(jenis) {
  const dir = path.join(ASSETS_DIR, 'contoh', jenis);
  return fs.readdirSync(dir).filter((f) => /\.jpg$/i.test(f)).sort().map((f) => path.join(dir, f));
}

async function pastikanIlustrasi() {
  for (const jenis of Object.keys(PRODUK_CONTOH)) {
    const dir = path.join(ASSETS_DIR, 'contoh', jenis);
    if (!fs.existsSync(dir) || fotoContoh(jenis).length < 3) await buatIlustrasi(jenis, dir);
  }
}

function storyboardContoh() {
  const foto3 = [1, 2, 3].map((i) => ({ id: `f${i}`, izin: true }));
  const daftar = [];
  for (const [jenis, c] of Object.entries(PRODUK_CONTOH)) {
    const sb = masKreasi.buatStoryboard({ ...c.brief, foto: fotoContoh(jenis).map((_, i) => ({ id: `f${i + 1}`, izin: true })) }, c.brief.durasi, { versi: 1 });
    daftar.push({ judul: `${c.brief.produk.nama} — ${c.brief.tujuan} ${c.brief.durasi} dtk`, tujuan: c.brief.tujuan, durasi: c.brief.durasi, gaya: c.brief.gaya, storyboard: sb });
  }
  const kue = PRODUK_CONTOH.kue.brief;
  const resep = masKreasi.buatStoryboard({ ...kue, tujuan: 'resep', gaya: 'hangat', foto: foto3 }, 30, { versi: 1 });
  daftar.push({ judul: 'Klepon Bu Sari — cara pembuatan 30 dtk', tujuan: 'resep', durasi: 30, gaya: 'hangat', storyboard: resep });
  const sarung = PRODUK_CONTOH.sarung.brief;
  const testi = masKreasi.buatStoryboard({ ...sarung, tujuan: 'testimoni', mode: 'slideshow', gaya: 'elegan', foto: foto3 }, 15, { versi: 1 });
  daftar.push({ judul: 'Sarung Tenun Sengkang — testimoni 15 dtk', tujuan: 'testimoni', durasi: 15, gaya: 'elegan', storyboard: testi });
  return daftar;
}

async function isiData({ reset = false, tanpaMusik = false } = {}) {
  if (reset) {
    db.reset();
    fs.rmSync(path.join(DATA_DIR, 'proyek'), { recursive: true, force: true });
  }
  await pastikanIlustrasi();
  for (const k of KB) db.insert('kb', { id: `kb_${k.topik}`, ...k });
  for (const t of templates.daftar()) {
    const contoh = {};
    for (const f of t.field) contoh[f.key] = f.contoh;
    if (t.id === 'hitung_mundur') contoh.tanggal = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
    db.insert('template', { id: `tpl_${t.id}`, jenis: t.id, nama: t.nama, deskripsi: t.deskripsi, field: t.field, data_contoh: contoh, contoh: true });
  }
  for (const s of storyboardContoh()) db.insert('storyboard_contoh', { ...s, contoh: true });
  db.flush();
  if (!tanpaMusik) {
    const musik = require('./musik');
    for (const lagu of musik.pustaka().filter((m) => m.bawaan)) await musik.render(lagu, 15);
  }
}

if (require.main === module) {
  isiData({ reset: true }).then(() => {
    console.log(`Seed selesai: ${db.all('kb').length} basis pengetahuan, ${db.all('template').length} template, ${db.all('storyboard_contoh').length} contoh storyboard.`);
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { isiData, KB, PRODUK_CONTOH };
