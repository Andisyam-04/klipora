// Teguh Wibowo — Penjaga Mutu & Etika.
const fs = require('fs');
const path = require('path');
const ff = require('../ffmpeg');
const { ASSETS_DIR } = require('../config');

// ---------- periksa_klaim ----------
// Istilah yang dianggap klaim produk: hanya boleh muncul bila juga ada di data pengguna.
const ISTILAH_KLAIM = [
  'alami', 'natural', 'organik', 'organic', 'halal', 'bpom', 'sni', 'pirt', 'p-irt', 'tanpa pengawet', 'tanpa bahan pengawet', 'no preservatives',
  'sehat', 'menyehatkan', 'healthy', 'menyembuhkan', 'sembuh', 'obat', 'cure', 'terbaik', 'best', 'nomor 1', 'no. 1', 'no 1', '#1', 'number one',
  'termurah', 'paling murah', 'cheapest', 'asli', 'original', 'handmade', 'buatan tangan', 'tenun tangan', 'hand woven', 'handwoven', 'premium',
  'garansi', 'bergaransi', 'warranty', 'anti air', 'tahan air', 'waterproof', 'bebas gluten', 'gluten free', 'vegan', 'rendah gula', 'tanpa gula',
  'sugar free', 'rendah kalori', 'diet', 'terlaris', 'best seller', 'bestseller', 'terbatas', 'limited', 'gratis ongkir', 'free shipping', 'gratis', 'free',
  'cod', 'bersertifikat', 'certified', 'awet', 'tahan lama', 'long lasting', 'sutra', 'silk', 'kayu jati', 'teak', 'diskon', 'discount', 'hemat', 'save',
  'potongan harga', 'impor', 'import', 'ekspor', 'export', 'viral', 'dijamin', 'guaranteed', 'klinis', 'clinically', 'teruji', 'tested',
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function sumberData(produk = {}) {
  const t = produk.testimoni || {};
  const bag = [produk.nama, produk.toko, produk.deskripsi, produk.cara_pesan, produk.periode_promo, produk.info_tambahan, t.teks, t.nama,
    ...(produk.keunggulan || []), ...(produk.bahan || []), ...(produk.langkah || [])];
  let s = norm(bag.filter(Boolean).join(' \n '));
  const angka = new Set();
  for (const m of s.matchAll(/\d[\d.,]*/g)) angka.add(m[0].replace(/[.,]/g, ''));
  const h = Number(produk.harga) || 0;
  const awal = Number(produk.harga_awal) || 0;
  if (h) angka.add(String(h));
  if (awal) angka.add(String(awal));
  if (awal > h && h > 0) {
    // Angka turunan yang sah dari data harga.
    angka.add(String(Math.round(((awal - h) / awal) * 100)));
    angka.add(String(awal - h));
    s += ' diskon discount hemat save potongan harga';
  }
  return { teks: s, angka };
}

function adaKata(teks, istilah) {
  const esc = istilah.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`).test(teks);
}

function periksaKlaim(teks, produk) {
  const t = norm(teks);
  const src = sumberData(produk);
  const masalah = [];
  for (const istilah of ISTILAH_KLAIM) {
    if (adaKata(t, istilah) && !adaKata(src.teks, istilah)) masalah.push({ jenis: 'klaim', istilah, pesan: `Klaim "${istilah}" tidak ada di data produk` });
  }
  for (const m of t.matchAll(/(rp\.?\s*)?(\d[\d.,]*\d|\d)\s*(%|persen|percent)?/g)) {
    const digit = m[2].replace(/[.,]/g, '');
    const uang = !!m[1];
    const persen = !!m[3];
    const kecil = !uang && !persen && Number(digit) <= 10;
    if (kecil || src.angka.has(digit)) continue;
    masalah.push({ jenis: 'angka', istilah: m[0].trim(), pesan: `Angka "${m[0].trim()}" tidak ada di data produk` });
  }
  const unik = [];
  for (const x of masalah) if (!unik.some((u) => u.istilah === x.istilah)) unik.push(x);
  return { lolos: unik.length === 0, masalah: unik };
}

function periksaStoryboard(sb, produk) {
  const hasil = sb.adegan.map((a) => {
    const r = periksaKlaim(`${a.teks_layar || ''} \n ${a.narasi || ''}`, produk);
    return { adegan: a.no, ...r };
  });
  return { lolos: hasil.every((h) => h.lolos), perAdegan: hasil.filter((h) => !h.lolos) };
}

// ---------- periksa_etika_prompt ----------
const TERLARANG = [
  'face', 'faces', 'person', 'people', 'man', 'woman', 'girl', 'boy', 'human', 'celebrity', 'actor', 'actress', 'president', 'politician', 'influencer',
  'presenter', 'host', 'talking', 'speaking', 'lip sync', 'lipsync', 'deepfake', 'avatar', 'look like', 'looks like', 'in the style of', 'voice of',
  'wajah', 'muka', 'orang', 'manusia', 'pria', 'wanita', 'perempuan', 'laki-laki', 'anak', 'artis', 'selebriti', 'seleb', 'tokoh', 'presiden', 'pejabat',
  'bicara', 'berbicara', 'mirip', 'meniru', 'tiruan', 'suara', 'model manusia',
];

function periksaEtikaPrompt(prompt) {
  // Kalimat batasan ("No people...", "Tanpa wajah...") boleh menyebut kata terlarang.
  const inti = norm(prompt).split(/(?<=[.!?])\s+/).filter((k) => !/^\s*(no|without|tanpa|jangan|do not|don't|never)\b/.test(k)).join(' ');
  const kena = TERLARANG.filter((w) => adaKata(inti, w));
  return { lolos: kena.length === 0, masalah: kena.map((w) => `Prompt memuat "${w}" (dilarang: orang nyata, wajah, tokoh publik, peniruan)`) };
}

// ---------- periksa_hak_cipta ----------
function periksaHakCipta({ foto = [], musik = null, font = null }) {
  const catatan = [];
  let lolos = true;
  const tanpaIzin = foto.filter((f) => !f.izin);
  if (tanpaIzin.length) { lolos = false; catatan.push(`${tanpaIzin.length} foto belum dinyatakan milik/diizinkan pengguna`); }
  if (musik && !musik.lisensi) { lolos = false; catatan.push(`Musik "${musik.judul}" tidak punya lisensi`); }
  if (musik && musik.lisensi) catatan.push(`Musik: ${musik.judul} — ${musik.lisensi}`);
  if (!fs.existsSync(path.join(ASSETS_DIR, 'fonts', 'OFL.txt'))) { lolos = false; catatan.push('Lisensi font tidak ditemukan'); } else catatan.push('Font: Poppins — SIL Open Font License 1.1');
  if (font && font.nama !== 'Poppins') {
    if (!fs.existsSync(path.join(ASSETS_DIR, 'fonts', font.lisensi))) { lolos = false; catatan.push(`Lisensi font ${font.nama} tidak ditemukan`); } else catatan.push(`Font merek: ${font.nama} — SIL Open Font License 1.1`);
  }
  return { lolos, catatan };
}

// ---------- periksa_kemiripan_klip ----------
const AMBANG = {
  hashAwalMaks: Number(process.env.EVAL_HASH_START_MAX || 32), // dari 128 bit
  histMin: Number(process.env.EVAL_HIST_MIN || 0.55),
  warnaMaks: Number(process.env.EVAL_COLOR_SHIFT_MAX || 45),
  detailMin: Number(process.env.EVAL_DETAIL_MIN || 0.4),
  detailMaks: Number(process.env.EVAL_DETAIL_MAX || 2.6),
};

async function ciri(file, t) {
  const [rgb, dh, gray] = await Promise.all([
    ff.ambilBingkai(file, t, 36, 64, 'rgb24'),
    ff.ambilBingkai(file, t, 9, 16, 'gray'),
    ff.ambilBingkai(file, t, 72, 128, 'gray'),
  ]);
  const hist = new Array(64).fill(0);
  const rata = [0, 0, 0];
  const n = rgb.length / 3;
  for (let i = 0; i < rgb.length; i += 3) {
    hist[(rgb[i] >> 6) * 16 + (rgb[i + 1] >> 6) * 4 + (rgb[i + 2] >> 6)] += 1 / n;
    rata[0] += rgb[i] / n; rata[1] += rgb[i + 1] / n; rata[2] += rgb[i + 2] / n;
  }
  const bit = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) bit.push(dh[y * 9 + x] > dh[y * 9 + x + 1] ? 1 : 0);
  let energi = 0; let c = 0;
  for (let y = 32; y < 96; y++) {
    for (let x = 14; x < 58; x++) {
      const p = gray[y * 72 + x];
      energi += Math.abs(4 * p - gray[y * 72 + x - 1] - gray[y * 72 + x + 1] - gray[(y - 1) * 72 + x] - gray[(y + 1) * 72 + x]);
      c++;
    }
  }
  return { hist, rata, bit, detail: energi / c };
}

const irisan = (a, b) => a.reduce((s, v, i) => s + Math.min(v, b[i]), 0);
const hamming = (a, b) => a.reduce((s, v, i) => s + (v !== b[i] ? 1 : 0), 0);

async function periksaKemiripanKlip(fotoAwal, klip) {
  const info = await ff.probe(klip);
  if (!info.adaVideo || info.durasi < 1) return { lolos: false, alasan: ['Klip kosong atau rusak'], skor: {} };
  const ref = await ciri(fotoAwal, 0);
  const titik = [0, 0.25, 0.5, 0.75, 0.95].map((p) => Math.max(0, Math.min(info.durasi - 0.15, p * info.durasi)));
  const bingkai = [];
  for (const t of titik) bingkai.push(await ciri(klip, t));
  const alasan = [];
  const hashAwal = hamming(ref.bit, bingkai[0].bit);
  if (hashAwal > AMBANG.hashAwalMaks) alasan.push(`Bingkai awal tidak sama dengan foto asli (beda bentuk ${hashAwal}/128)`);
  const histMin = Math.min(...bingkai.map((b) => irisan(ref.hist, b.hist)));
  if (histMin < AMBANG.histMin) alasan.push(`Warna produk berubah (kemiripan warna ${(histMin * 100).toFixed(0)}%)`);
  const geserWarna = Math.max(...bingkai.map((b) => Math.max(...b.rata.map((v, i) => Math.abs(v - ref.rata[i])))));
  if (geserWarna > AMBANG.warnaMaks) alasan.push(`Pergeseran warna rata-rata terlalu besar (${geserWarna.toFixed(0)})`);
  const rasio = bingkai.map((b) => b.detail / Math.max(1, ref.detail));
  const rMin = Math.min(...rasio);
  const rMaks = Math.max(...rasio);
  if (rMin < AMBANG.detailMin) alasan.push('Detail/label produk hilang atau kabur');
  if (rMaks > AMBANG.detailMaks) alasan.push('Muncul detail/teks baru yang tidak ada di foto');
  return {
    lolos: alasan.length === 0,
    alasan,
    skor: { hashAwal, kemiripanWarna: +histMin.toFixed(3), geserWarna: +geserWarna.toFixed(1), rasioDetailMin: +rMin.toFixed(2), rasioDetailMaks: +rMaks.toFixed(2) },
    catatan: 'Pemeriksaan otomatis (heuristik warna, bentuk, detail). Tetap tinjau hasil secara manual.',
  };
}

module.exports = { periksaKlaim, periksaStoryboard, periksaEtikaPrompt, periksaHakCipta, periksaKemiripanKlip, sumberData, AMBANG };
