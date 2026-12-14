// Pengaturan merek toko: logo/watermark, warna khas, dan font. Disimpan per akun
// (atau "umum" bila login tidak diwajibkan), lalu dibekukan ke setiap proyek saat dibuat
// sehingga render ulang tetap konsisten walau pengaturan merek diubah kemudian.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const db = require('./db');
const { DATA_DIR, ASSETS_DIR } = require('./config');

// Hanya font berlisensi SIL Open Font License 1.1 (berkas lisensi di assets/fonts).
const FONT = {
  poppins: { nama: 'Poppins', ket: 'Bawaan — bersih & mudah dibaca', bold: 'Poppins-Bold.ttf', semi: 'Poppins-SemiBold.ttf', lisensi: 'OFL.txt' },
  anton: { nama: 'Anton', ket: 'Tegas & padat — cocok untuk promo', bold: 'Anton-Regular.ttf', semi: 'Anton-Regular.ttf', lisensi: 'OFL-anton.txt' },
  dmserif: { nama: 'DM Serif Display', ket: 'Elegan — cocok untuk butik & kuliner premium', bold: 'DMSerifDisplay-Regular.ttf', semi: 'DMSerifDisplay-Regular.ttf', lisensi: 'OFL-dmserifdisplay.txt' },
  pacifico: { nama: 'Pacifico', ket: 'Santai & ramah — cocok untuk jajanan', bold: 'Pacifico-Regular.ttf', semi: 'Pacifico-Regular.ttf', lisensi: 'OFL-pacifico.txt' },
  righteous: { nama: 'Righteous', ket: 'Modern & membulat', bold: 'Righteous-Regular.ttf', semi: 'Righteous-Regular.ttf', lisensi: 'OFL-righteous.txt' },
};
// Logo & nama toko selalu di zona bawah: pojok atas dipakai label "DATA CONTOH"/"AI", tengah atas untuk hook.
const POSISI = ['kanan-bawah', 'kiri-bawah', 'tengah-bawah'];
const UKURAN = { kecil: 0.12, sedang: 0.16, besar: 0.2 };

const BAWAAN = { aktif: true, nama_toko: '', tampil_nama: true, warna: '', font: 'poppins', posisi: 'kanan-bawah', ukuran: 'sedang', opasitas: 0.9, logo: null, logo_versi: null, intro: true, outro: true };

const galat = (pesan) => Object.assign(new Error(pesan), { status: 400 });
const kunciAman = (k) => (/^[\w-]{1,64}$/.test(String(k)) ? String(k) : 'umum');
const dirMerek = (k) => path.join(DATA_DIR, 'merek', kunciAman(k));
const relData = (f) => path.relative(DATA_DIR, f).split(path.sep).join('/');
const absData = (r) => (r ? path.join(DATA_DIR, r) : null);

// ---------- warna ----------
const HEX = /^#[0-9a-f]{6}$/i;
const keRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const keHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const campur = (h, ke, t) => { const a = keRgb(h); const b = keRgb(ke); return keHex(a.map((v, i) => v + (b[i] - v) * t)); };
function terang(h) {
  const [r, g, b] = keRgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/**
 * Turunan warna khas agar tetap terbaca:
 * - teks: warna untuk teks/angka di atas kotak gelap (harga),
 * - kotak + teksKotak: kotak CTA berwarna merek dengan teks kontras,
 * - latar: gradien gelap untuk video template, aksen: teks sorotan di atas latar itu.
 */
function palet(hex) {
  if (!HEX.test(hex || '')) return null;
  const h = hex.toUpperCase();
  const L = terang(h);
  return {
    utama: h,
    teks: L < 0.18 ? campur(h, '#FFFFFF', 0.55) : L < 0.45 ? campur(h, '#FFFFFF', 0.3) : h,
    kotak: h,
    teksKotak: L > 0.4 ? '#1B1B1B' : '#FFFFFF',
    latar: [campur(h, '#000000', L > 0.4 ? 0.5 : 0.15), campur(h, '#000000', 0.7)],
    aksen: campur(h, '#FFFFFF', L > 0.4 ? 0.15 : 0.6),
  };
}

// ---------- penyimpanan ----------
function ambil(kunci) {
  const k = kunciAman(kunci);
  const row = db.get('merek', k);
  return { ...BAWAAN, ...(row || {}), id: k };
}

function validasi(body = {}, lama = BAWAAN) {
  const m = {};
  const ada = (k) => Object.prototype.hasOwnProperty.call(body, k);
  const bool = (v) => v === true || v === 'true' || v === 'on' || v === 1;
  if (ada('aktif')) m.aktif = bool(body.aktif);
  if (ada('tampil_nama')) m.tampil_nama = bool(body.tampil_nama);
  if (ada('intro')) m.intro = bool(body.intro);
  if (ada('outro')) m.outro = bool(body.outro);
  if (ada('nama_toko')) m.nama_toko = String(body.nama_toko || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
  if (ada('warna')) {
    const w = String(body.warna || '').trim();
    if (w && !HEX.test(w)) throw galat('Warna khas harus kode hex 6 digit, mis. #E76F51');
    m.warna = w.toUpperCase();
  }
  if (ada('font')) {
    if (!FONT[body.font]) throw galat('Font tidak tersedia');
    m.font = body.font;
  }
  if (ada('posisi')) {
    if (!POSISI.includes(body.posisi)) throw galat('Posisi logo tidak valid');
    m.posisi = body.posisi;
  }
  if (ada('ukuran')) {
    if (!UKURAN[body.ukuran]) throw galat('Ukuran logo tidak valid');
    m.ukuran = body.ukuran;
  }
  if (ada('opasitas')) {
    const o = Number(body.opasitas);
    if (!Number.isFinite(o)) throw galat('Opasitas tidak valid');
    m.opasitas = Math.round(Math.max(0.3, Math.min(1, o)) * 100) / 100;
  }
  return { ...lama, ...m };
}

function tulis(kunci, data) {
  const k = kunciAman(kunci);
  const { id, dibuat, diperbarui, ...isi } = data;
  if (db.get('merek', k)) db.update('merek', k, isi);
  else db.insert('merek', { ...isi, id: k });
  return ambil(k);
}

const simpan = (kunci, body) => tulis(kunci, validasi(body, ambil(kunci)));

/** Logo dinormalisasi ke PNG (transparansi dipertahankan), maks 600×600. */
async function simpanLogo(kunci, buffer) {
  let png;
  try {
    png = await sharp(buffer).rotate().resize(600, 600, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  } catch (e) {
    throw galat('Logo tidak bisa dibaca. Gunakan PNG, JPG, atau WebP.');
  }
  const dir = dirMerek(kunci);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'logo.png');
  fs.writeFileSync(file, png);
  return tulis(kunci, { ...ambil(kunci), logo: relData(file), logo_versi: Date.now() });
}

function hapusLogo(kunci) {
  const m = ambil(kunci);
  if (m.logo) fs.rmSync(absData(m.logo), { force: true });
  return tulis(kunci, { ...m, logo: null, logo_versi: null });
}

const fileLogo = (m) => (m && m.logo && fs.existsSync(absData(m.logo)) ? absData(m.logo) : null);

/** Bentuk untuk klien (tanpa jalur berkas server). */
function publik(m) {
  return {
    aktif: m.aktif, nama_toko: m.nama_toko, tampil_nama: m.tampil_nama, warna: m.warna, font: m.font, posisi: m.posisi,
    ukuran: m.ukuran, opasitas: m.opasitas, intro: m.intro !== false, outro: m.outro !== false, ada_logo: !!fileLogo(m), logo_url: fileLogo(m) ? `/api/merek/logo?v=${m.logo_versi || 0}` : null,
    palet: palet(m.warna), terisi: terisi(m),
  };
}

const terisi = (m) => !!(fileLogo(m) || (m.tampil_nama && m.nama_toko) || m.warna || (m.font && m.font !== 'poppins'));

/**
 * Bekukan merek ke folder proyek. `sumber` = pengaturan akun atau snapshot proyek lain.
 * Mengembalikan null bila merek tidak aktif/kosong (video dirender seperti biasa).
 */
function bekukan(sumber, idProyek) {
  if (!sumber || sumber.aktif === false || !terisi(sumber)) return null;
  const snap = {
    nama_toko: sumber.tampil_nama !== false ? sumber.nama_toko || '' : '', warna: sumber.warna || '', font: FONT[sumber.font] ? sumber.font : 'poppins',
    posisi: POSISI.includes(sumber.posisi) ? sumber.posisi : BAWAAN.posisi, ukuran: UKURAN[sumber.ukuran] ? sumber.ukuran : BAWAAN.ukuran,
    opasitas: Number(sumber.opasitas) || BAWAAN.opasitas, logo: null, tampil_nama: true, aktif: true, intro: sumber.intro !== false, outro: sumber.outro !== false,
  };
  const logo = fileLogo(sumber);
  if (logo) {
    const dir = path.join(DATA_DIR, 'proyek', idProyek, 'merek');
    fs.mkdirSync(dir, { recursive: true });
    const tujuan = path.join(dir, 'logo.png');
    if (path.resolve(logo) !== path.resolve(tujuan)) fs.copyFileSync(logo, tujuan);
    snap.logo = relData(tujuan);
  }
  return snap;
}

/** Bentuk siap-render untuk Arjuna Hidayat / template. */
function untukRender(snap) {
  if (!snap) return null;
  const f = FONT[snap.font] || FONT.poppins;
  return {
    nama_toko: snap.nama_toko || '', posisi: snap.posisi, lebar: UKURAN[snap.ukuran] || UKURAN.sedang, opasitas: snap.opasitas,
    logo: fileLogo(snap), palet: palet(snap.warna), font: { id: snap.font, nama: f.nama, bold: f.bold, semi: f.semi, lisensi: f.lisensi },
    // Snapshot lama (sebelum fitur intro/outro) tetap dirender tanpa intro/outro.
    intro: snap.intro === true, outro: snap.outro === true,
  };
}

const daftarFont = () => Object.entries(FONT).map(([id, f]) => ({ id, nama: f.nama, ket: f.ket, file: f.bold }));
/** Ringkasan untuk butir pemeriksaan akhir. r = hasil untukRender(). */
const ringkas = (r) => [r.logo ? `logo ${r.posisi}` : null, r.nama_toko ? `nama "${r.nama_toko}"` : null, r.palet ? `warna ${r.palet.utama}` : null, `font ${r.font.nama} (OFL)`, r.intro && r.outro ? 'intro & outro' : r.intro ? 'intro' : r.outro ? 'outro' : null].filter(Boolean).join(', ');
const fontAda = (id) => { const f = FONT[id]; return !!f && fs.existsSync(path.join(ASSETS_DIR, 'fonts', f.bold)) && fs.existsSync(path.join(ASSETS_DIR, 'fonts', f.lisensi)); };

module.exports = { FONT, POSISI, UKURAN, BAWAAN, ambil, simpan, validasi, simpanLogo, hapusLogo, fileLogo, publik, bekukan, untukRender, palet, daftarFont, fontAda, ringkas };
