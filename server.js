// Klipora — server Express (tanpa build). Jalankan: npm start
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const config = require('./src/config');
const db = require('./src/db');
const auth = require('./src/auth');
const kantor = require('./src/kantor');
const { AGEN } = require('./src/agents/definisi');
const kakAlur = require('./src/agents/kakAlur');
const masKreasi = require('./src/agents/masKreasi');
const musik = require('./src/musik');
const pengetahuan = require('./src/pengetahuan');
const templates = require('./src/templates');
const merek = require('./src/merek');
const { buatPenyedia, penyediaTersedia } = require('./src/providers/video');
const { buatTts } = require('./src/providers/tts');
const bv = require('./src/pipeline/buatVideo');
const lain = require('./src/pipeline/lain');
const klipAi = require('./src/pipeline/klipAi');
const { abs } = require('./src/pipeline/umum');
const yt = require('./src/youtube');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));
// Three.js untuk Kantor Virtual 3D (dimuat lewat importmap di index.html).
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three'), { maxAge: '7d' }));
app.use('/fonts', express.static(path.join(config.ASSETS_DIR, 'fonts'), { maxAge: '7d' }));
// Foto ilustrasi "data contoh" untuk halaman depan publik.
app.use('/contoh', express.static(path.join(config.ASSETS_DIR, 'contoh'), { maxAge: '1d' }));
app.use('/api/auth', auth.router());
app.use('/api', auth.lindungi);

const UNGGAH = path.join(config.DATA_DIR, '_unggah');
fs.mkdirSync(UNGGAH, { recursive: true });
const unggahFoto = multer({
  dest: UNGGAH,
  limits: { fileSize: 15 * 1024 * 1024, files: 10 },
  fileFilter: (req, f, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(f.mimetype)),
});
const unggahVideo = multer({
  dest: UNGGAH,
  limits: { fileSize: 500 * 1024 * 1024, files: 1 },
  fileFilter: (req, f, cb) => cb(null, /^video\//.test(f.mimetype)),
});

const bungkus = (fn) => async (req, res) => {
  try {
    const out = await fn(req, res);
    if (out !== undefined && !res.headersSent) res.json(out);
  } catch (e) {
    if (!e.status) console.error(e);
    if (!res.headersSent) res.status(e.status || 500).json({ galat: e.message });
  }
};
const galat = (status, pesan) => Object.assign(new Error(pesan), { status });

function ambilProyek(id) {
  const p = db.get('proyek', id);
  if (!p) throw galat(404, 'Proyek tidak ditemukan');
  return p;
}

function ringkas(p) {
  return {
    id: p.id, jenis: p.jenis, judul: p.judul, status: p.status, contoh: !!p.contoh, progres: p.progres || 0, pesan: p.pesan || '', galat: p.galat || null,
    dibuat: p.dibuat, diperbarui: p.diperbarui, rapat_id: p.rapat_id || null, mode: p.brief ? p.brief.mode : null, durasi: p.brief ? p.brief.durasi : p.hasil ? p.hasil.durasi : null,
    jumlah_foto: p.foto ? p.foto.length : 0, ada_hasil: !!p.hasil, label_ai: !!(p.hasil && p.hasil.label_ai), biaya_terpakai: p.biaya_terpakai || 0, anggaran: p.anggaran,
    sumber: sumberProyek(p),
  };
}

// Kunci sumber video agar daftar proyek bisa dikelompokkan per video/link YouTube yang sama.
function sumberProyek(p) {
  const c = p.potong;
  if (!c) return null;
  const a = c.asal;
  if (a && a.jenis === 'youtube') {
    let vid = null;
    try { vid = yt.normalisasiUrl(a.url).id; } catch (_) { /* url lama/tidak valid */ }
    return { jenis: 'youtube', kunci: `yt:${vid || a.url}`, id_video: vid, url: vid ? `https://www.youtube.com/watch?v=${vid}` : a.url, judul: a.judul || 'Video YouTube', channel: a.channel || null, mulai: Number.isFinite(a.mulai) ? a.mulai : c.mulai || 0, opsi: a.opsi || null };
  }
  const m = /^Potong: (.+) \(\d+–\d+ dtk\)$/u.exec(p.judul || '');
  const nama = c.nama_asli || (m && m[1]) || 'Video unggahan';
  return { jenis: 'file', kunci: `file:${nama.toLowerCase()}|${Math.round(c.durasi_sumber || 0)}`, judul: nama, mulai: c.mulai || 0, durasi_sumber: c.durasi_sumber || null };
}

// --------- Info & kantor ---------
app.get('/api/config', bungkus(() => {
  const video = buatPenyedia().info();
  const tts = buatTts().info();
  return {
    video, tts, penyedia_tersedia: penyediaTersedia(), anggaran_bawaan: config.DEFAULT_BUDGET,
    batas: { klip_min: config.AI_CLIP_MIN, klip_maks: Math.min(config.AI_CLIP_MAX, video.durasiMaksKlip || config.AI_CLIP_MAX), klip_per_video: config.AI_CLIP_MAX_PER_VIDEO, buat_ulang: config.AI_MAX_REGENERATE, foto_min: 3, foto_maks: 10 },
    mode_demo: { video: video.demo, suara: tts.demo, keterangan: 'Potong klip dan template tetap berjalan penuh hanya dengan FFmpeg.' },
    gaya: Object.keys(masKreasi.GAYA), tujuan: masKreasi.TUJUAN, durasi: [15, 30, 45],
    musik: musik.pustaka().map((m) => ({ id: m.id, judul: m.judul, suasana: m.suasana, lisensi: m.lisensi })),
  };
}));

app.get('/api/agen', (req, res) => res.json(AGEN));

app.get('/api/kantor', bungkus(() => {
  const aktif = new Set(Object.values(kantor.status).map((s) => s.proyek).filter(Boolean));
  const proyek = {};
  for (const id of aktif) {
    const p = db.get('proyek', id);
    if (p) proyek[id] = detailKantor(p);
  }
  return { agen: Object.values(kantor.status), definisi: AGEN.map(({ id, nama, jabatan, ruang, warna }) => ({ id, nama, jabatan, ruang, warna })), proyek, rapat: db.all('rapat').slice(-1)[0] || null };
}));

function detailKantor(p) {
  const sb = p.storyboard_draf || p.storyboard;
  const poster = p.hasil && p.hasil.poster ? `/api/proyek/${p.id}/poster` : null;
  const c = p.jenis === 'potong' ? p.potong : null;
  return {
    id: p.id, jenis: p.jenis, judul: p.judul, status: p.status, progres: p.progres || 0, pesan: p.pesan || '',
    foto: c ? (poster ? [poster] : []) : (p.foto || []).map((f, i) => `/api/proyek/${p.id}/foto/${i}`),
    adegan: sb ? sb.adegan.map((a) => ({ no: a.no, peran: a.peran, foto: a.foto, ai: a.ai, teks: a.teks_layar || a.narasi })) : [],
    klip: c ? {
      sumber: c.asal ? 'youtube' : 'file',
      nama_sumber: c.asal ? [c.asal.judul, c.asal.channel].filter(Boolean).join(' — ') : 'Video unggahan',
      mulai: c.asal && Number.isFinite(c.asal.mulai) ? c.asal.mulai : c.mulai,
      durasi: c.durasi,
      total: c.asal ? null : c.durasi_sumber || null,
      subtitle: c.transkrip ? c.subtitle_gaya || 'biasa' : null,
      reframe: c.reframe || null,
    } : null,
    poster,
  };
}
app.get('/api/kantor/proyek/:id', bungkus((req) => detailKantor(ambilProyek(req.params.id))));

app.get('/api/stream', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 2000\n\n');
  const kirim = (ev) => res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  const detak = setInterval(() => res.write(': detak\n\n'), 20000);
  kantor.bus.on('event', kirim);
  req.on('close', () => {
    clearInterval(detak);
    kantor.bus.off('event', kirim);
  });
});

app.post('/api/arahkan', bungkus((req) => {
  const r = kakAlur.arahkanPermintaan(req.body.teks);
  kantor.kerja('kak-alur', r.balasan.length > 60 ? r.balasan.slice(0, 57) + '...' : r.balasan, 'arahkan');
  setTimeout(() => { if (kantor.status['kak-alur'].aksi === 'arahkan') kantor.santai('kak-alur'); }, 5000);
  kantor.catat({ agen: 'kak-alur', aksi: 'arahkan_permintaan', detail: `"${String(req.body.teks || '').slice(0, 80)}" → ${r.jenis}` });
  return r;
}));

// --------- Proyek ---------
app.get('/api/proyek', bungkus(() => db.all('proyek').slice().reverse().map(ringkas)));
app.get('/api/proyek/:id', bungkus((req) => ambilProyek(req.params.id)));

async function normalisasiFoto(files) {
  const hasil = [];
  for (const f of files) {
    const out = `${f.path}.jpg`;
    try {
      await sharp(fs.readFileSync(f.path)).rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toFile(out);
    } finally {
      fs.rmSync(f.path, { force: true });
    }
    hasil.push({ path: out, nama: f.originalname, pindah: true });
  }
  return hasil;
}

app.post('/api/proyek', unggahFoto.array('foto', 10), bungkus(async (req) => {
  let brief;
  try { brief = JSON.parse(req.body.brief || '{}'); } catch (_) { throw galat(400, 'Brief tidak valid'); }
  let fotoMasuk = [];
  try {
    fotoMasuk = await normalisasiFoto(req.files || []);
  } catch (e) {
    throw galat(400, 'Ada foto yang tidak bisa dibaca: ' + e.message);
  }
  try {
    const p = await lain.buatProyekFoto({ brief, fotoMasuk, izinFoto: req.body.izin_foto === 'true', anggaran: req.body.anggaran, merek: merekPilihan(req) });
    bv.susunStoryboard(p.id).catch((e) => console.error('[storyboard]', e.message));
    return p;
  } finally {
    for (const f of fotoMasuk) fs.rmSync(f.path, { force: true });
  }
}));

app.post('/api/proyek/:id/storyboard/revisi', bungkus(async (req) => {
  const p = ambilProyek(req.params.id);
  if (!['menunggu_storyboard', 'menunggu_review', 'menunggu_biaya', 'gagal'].includes(p.status)) throw galat(400, 'Revisi hanya bisa saat menunggu persetujuan');
  if (p.status === 'menunggu_biaya') {
    for (const t of db.all('tugas').filter((x) => x.proyek_id === p.id && x.jenis === 'persetujuan_biaya' && x.status === 'menunggu')) kantor.ubahTugas(t.id, { status: 'dibatalkan', pesan: 'Storyboard direvisi' });
  }
  bv.susunStoryboard(p.id, { catatan: String(req.body.catatan || '').slice(0, 300) || 'variasi lain' }).catch((e) => console.error('[revisi]', e.message));
  return { ok: true };
}));
app.put('/api/proyek/:id/storyboard', bungkus((req) => { ambilProyek(req.params.id); return bv.ubahStoryboard(req.params.id, req.body); }));
app.post('/api/proyek/:id/storyboard/setujui', bungkus((req) => { ambilProyek(req.params.id); return bv.setujuiStoryboard(req.params.id); }));
app.get('/api/proyek/:id/estimasi', bungkus((req) => bv.estimasi(ambilProyek(req.params.id))));
app.post('/api/proyek/:id/biaya/setujui', bungkus((req) => { ambilProyek(req.params.id); return bv.setujuiBiaya(req.params.id, req.body); }));
app.post('/api/proyek/:id/biaya/tolak', bungkus((req) => { ambilProyek(req.params.id); return bv.tolakBiaya(req.params.id); }));
app.post('/api/proyek/:id/hasil/setujui', bungkus((req) => { ambilProyek(req.params.id); return bv.setujuiHasil(req.params.id); }));
app.post('/api/proyek/:id/coba-lagi', bungkus((req) => { ambilProyek(req.params.id); return lain.cobaLagi(req.params.id); }));
const sedangDiproses = (p) => ['produksi', 'menyusun_storyboard'].includes(p.status);
function hapusProyek(p) {
  db.remove('proyek', p.id);
  fs.rmSync(path.join(config.DATA_DIR, 'proyek', p.id), { recursive: true, force: true });
  kantor.emit('proyek', { id: p.id, status: 'dihapus' });
  for (const s of Object.values(kantor.status)) if (s.proyek === p.id) kantor.santai(s.agen);
}
app.delete('/api/proyek/:id', bungkus((req) => {
  const p = ambilProyek(req.params.id);
  if (sedangDiproses(p)) throw galat(400, 'Proyek sedang diproses');
  hapusProyek(p);
  return { ok: true };
}));
// Hapus beberapa proyek sekaligus (mis. semua klip dari satu video sumber); yang sedang diproses dilewati.
app.post('/api/proyek/hapus-banyak', bungkus((req) => {
  const ids = (req.body || {}).ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((x) => typeof x === 'string')) throw galat(400, 'Daftar proyek tidak valid');
  const dihapus = [];
  let dilewati = 0;
  for (const id of new Set(ids)) {
    const p = db.get('proyek', id);
    if (!p || sedangDiproses(p)) { dilewati++; continue; }
    hapusProyek(p);
    dihapus.push(p.id);
  }
  return { dihapus, dilewati };
}));

function kirimBerkas(res, file, { unduh = null, tipe = null } = {}) {
  if (!file || !fs.existsSync(file)) throw galat(404, 'Berkas tidak ditemukan');
  if (tipe) res.type(tipe);
  if (unduh) return res.download(file, unduh);
  return res.sendFile(file);
}

app.get('/api/proyek/:id/foto/:i', bungkus((req, res) => {
  const p = ambilProyek(req.params.id);
  const f = (p.foto || [])[Number(req.params.i)];
  kirimBerkas(res, f && abs(f.file));
}));
app.get('/api/proyek/:id/poster', bungkus((req, res) => {
  const p = ambilProyek(req.params.id);
  kirimBerkas(res, p.hasil && abs(p.hasil.poster));
}));
app.get('/api/proyek/:id/pratinjau', bungkus((req, res) => {
  const p = ambilProyek(req.params.id);
  if (!p.hasil) throw galat(404, 'Belum ada hasil');
  res.set('Content-Disposition', 'inline');
  kirimBerkas(res, abs(p.hasil.video), { tipe: 'video/mp4' });
}));
app.get('/api/proyek/:id/klip/:file', bungkus((req, res) => {
  ambilProyek(req.params.id);
  const nama = path.basename(req.params.file);
  if (!/^ai_\d+_\d+\.mp4$/.test(nama)) throw galat(400, 'Nama berkas tidak valid');
  kirimBerkas(res, path.join(config.DATA_DIR, 'proyek', req.params.id, 'kerja', nama), { tipe: 'video/mp4' });
}));

// Unduhan hanya setelah persetujuan manusia.
app.get('/api/proyek/:id/unduh/:jenis', bungkus((req, res) => {
  const p = ambilProyek(req.params.id);
  if (p.status !== 'disetujui') throw galat(403, 'Setujui hasil terlebih dahulu sebelum mengunduh');
  const nama = (p.judul || 'video').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'video';
  const hasilDir = path.join(config.DATA_DIR, 'proyek', p.id, 'hasil');
  if (req.params.jenis === 'video') return kirimBerkas(res, abs(p.hasil.video), { unduh: `${nama}.mp4` });
  if (req.params.jenis === 'srt') return kirimBerkas(res, abs(p.hasil.srt), { unduh: `${nama}.srt` });
  if (req.params.jenis === 'caption') return kirimBerkas(res, path.join(hasilDir, 'caption.txt'), { unduh: `${nama}_caption.txt` });
  throw galat(400, 'Jenis unduhan tidak dikenal');
}));

// --------- Merek toko (logo/watermark, warna khas, font) ---------
const kunciMerek = (req) => (req.pengguna ? req.pengguna.id : 'umum');
// Merek dipakai kecuali klien mengirim pakai_merek=false (form-data atau JSON).
const merekPilihan = (req) => (req.body && (req.body.pakai_merek === false || req.body.pakai_merek === 'false') ? null : merek.ambil(kunciMerek(req)));
const unggahLogo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, f, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(f.mimetype)),
});

app.get('/api/merek', bungkus((req) => ({ ...merek.publik(merek.ambil(kunciMerek(req))), font_tersedia: merek.daftarFont().filter((f) => merek.fontAda(f.id)), pilihan_posisi: merek.POSISI, pilihan_ukuran: Object.keys(merek.UKURAN) })));
app.put('/api/merek', bungkus((req) => merek.publik(merek.simpan(kunciMerek(req), req.body || {}))));
app.post('/api/merek/logo', unggahLogo.single('logo'), bungkus(async (req) => {
  if (!req.file) throw galat(400, 'Pilih berkas logo PNG, JPG, atau WebP (maks 5 MB)');
  if (req.body.izin !== 'true') throw galat(400, 'Centang pernyataan bahwa logo ini milik toko Anda');
  return merek.publik(await merek.simpanLogo(kunciMerek(req), req.file.buffer));
}));
app.delete('/api/merek/logo', bungkus((req) => merek.publik(merek.hapusLogo(kunciMerek(req)))));
app.get('/api/merek/logo', bungkus((req, res) => {
  res.set('Cache-Control', 'private, max-age=86400');
  kirimBerkas(res, merek.fileLogo(merek.ambil(kunciMerek(req))), { tipe: 'image/png' });
}));
app.get('/api/proyek/:id/merek/logo', bungkus((req, res) => kirimBerkas(res, merek.fileLogo(ambilProyek(req.params.id).merek), { tipe: 'image/png' })));

// --------- Template ---------
app.get('/api/template', (req, res) => res.json(templates.daftar()));
app.post('/api/template/pratinjau', bungkus((req) => {
  const { jenis, data = {} } = req.body;
  const g = templates.validasi(jenis, data);
  if (g.length) return { valid: false, galat: g };
  return { valid: true, kartu: templates.rencana(jenis, data) };
}));
app.post('/api/template', bungkus((req) => lain.buatProyekTemplate({ jenis: req.body.jenis, data: req.body.data || {}, sinematik: req.body.sinematik, merek: merekPilihan(req) })));

// --------- Potong Klip ---------
app.post('/api/potong', unggahVideo.single('video'), bungkus(async (req) => {
  if (!req.file) throw galat(400, 'Unggah satu berkas video');
  try {
    return await lain.buatProyekPotong({ video: req.file.path, nama: req.file.originalname, mulai: req.body.mulai, durasi: req.body.durasi, transkrip: req.body.transkrip, subtitle_gaya: req.body.subtitle_gaya, sinematik: req.body.sinematik, izin: req.body.izin === 'true', merek: merekPilihan(req) });
  } finally {
    fs.rmSync(req.file.path, { force: true });
  }
}));

// --------- Potong Klip: sumber dari link YouTube ---------
// Batas laju per pengguna/IP: info & subtitle ringan, klip (unduh + render) jauh lebih berat.
const lajuInfo = yt.pembatasLaju({ jendelaMs: 60 * 1000, maks: 20, nama: 'info video' });
const lajuSubtitle = yt.pembatasLaju({ jendelaMs: 60 * 1000, maks: 10, nama: 'subtitle' });
const lajuKlip = yt.pembatasLaju({ jendelaMs: 10 * 60 * 1000, maks: 6, nama: 'klip YouTube' });
const pemilikJob = (req) => (req.pengguna ? req.pengguna.id : 'umum');

app.post('/api/youtube/info', lajuInfo, bungkus(async (req) => yt.infoPublik(await yt.info((req.body || {}).url))));

app.post('/api/youtube/subtitle', lajuSubtitle, bungkus(async (req) => {
  const b = req.body || {};
  const { kata, ...hasil } = await yt.ambilSubtitle({ url: b.url, mulai: b.start ?? b.mulai, durasi: b.duration ?? b.durasi });
  return hasil;
}));

// Subtitle YouTube (manual/otomatis) bila ada: teksnya dipakai saat transkrip kosong, waktu per katanya
// selalu dipakai untuk menyelaraskan subtitle dengan suara. Gagal = tetap lanjut (tanpa waktu acuan).
async function subtitleOtomatis(info, mulai, durasi) {
  if (!info.subtitle || !info.subtitle.tersedia) return null;
  try {
    return await yt.ambilSubtitle({ info, mulai, durasi });
  } catch (e) {
    console.warn('[youtube] subtitle otomatis dilewati:', e.message);
    return null;
  }
}

app.post('/api/youtube/clip', lajuKlip, bungkus(async (req) => {
  const b = req.body || {};
  const bool = (v, bawaan) => (v === undefined || v === null || v === '' ? bawaan : v === true || v === 'true');
  if (!bool(b.izin, false)) throw galat(400, 'Centang pernyataan bahwa video ini milik Anda atau Anda sudah mendapat izin dari pemiliknya.');
  const info = await yt.info(b.url);
  const { mulai, durasi } = yt.validasiRentang(b.start ?? b.mulai, b.duration ?? b.durasi, info.duration);
  const reframe = lain.REFRAME.includes(b.reframe) ? b.reframe : 'otomatis';
  const opsi = {
    transkrip: String(b.transkrip || '').slice(0, 2000),
    subtitle_gaya: lain.GAYA_SUB_POTONG.includes(b.subtitle_gaya) ? b.subtitle_gaya : 'karaoke',
    sinematik: bool(b.sinematik, true),
    merek: merekPilihan(req),
  };
  const rentang = `${yt.formatWaktu(mulai)}–${yt.formatWaktu(mulai + durasi)}`;
  const job = yt.buatJob({
    pemilik: pemilikJob(req), info, mulai, durasi,
    // Berkas hasil unduhan diteruskan ke pipeline Potong Klip yang sama dengan unggahan berkas.
    teruskan: async (file) => {
      const sub = await subtitleOtomatis(info, mulai, durasi);
      return lain.buatProyekPotong({
        video: file, nama: `${info.title}.mp4`, mulai: 0, durasi, izin: true, ...opsi, reframe,
        transkrip: opsi.transkrip.trim() ? opsi.transkrip : sub ? sub.transkrip : '',
        kata_waktu: sub ? sub.kata : null,
        judul: `YouTube: ${info.title.slice(0, 80)} (${rentang})`,
        sumber: { jenis: 'youtube', url: info.url, judul: info.title, channel: info.channel, mulai, durasi },
      });
    },
  });
  return statusJob(job);
}));

// Status job untuk polling: mengunduh → memotong → efek → selesai (atau gagal).
function statusJob(job) {
  const dasar = { id: job.id, video: job.video, mulai: job.mulai, durasi: job.durasi, proyek_id: job.proyek_id };
  const unduh = Math.round(job.progres_unduh * 45);
  if (job.tahap === 'gagal') return { ...dasar, tahap: 'gagal', progres: unduh, galat: job.galat, kode: job.kode };
  if (job.tahap === 'mengunduh') return { ...dasar, tahap: 'mengunduh', progres: unduh, pesan: `Mengunduh bagian video… ${Math.round(job.progres_unduh * 100)}%` };
  const p = job.proyek_id && db.get('proyek', job.proyek_id);
  if (!p) return { ...dasar, tahap: 'memotong', progres: 45, pesan: 'Menyiapkan klip…' };
  if (p.status === 'gagal') return { ...dasar, tahap: 'gagal', progres: 50, galat: `Gagal memproses video: ${p.galat || 'kesalahan tidak diketahui'}`, kode: 'gagal_proses' };
  if (p.status === 'produksi') {
    const r = p.progres || 0;
    return r > 0
      ? { ...dasar, tahap: 'efek', progres: 50 + Math.round(r * 0.5), pesan: 'Reframe 9:16, subtitle, dan efek sinematik…' }
      : { ...dasar, tahap: 'memotong', progres: 48, pesan: p.pesan || 'Memotong klip…' };
  }
  return { ...dasar, tahap: 'selesai', progres: 100, pesan: 'Klip siap — tinjau pratinjau sebelum mengunduh', status_proyek: p.status, hasil: p.hasil ? { durasi: p.hasil.durasi, lebar: p.hasil.lebar, tinggi: p.hasil.tinggi } : null };
}

app.get('/api/youtube/job/:id', bungkus((req) => {
  const job = yt.ambilJob(req.params.id, pemilikJob(req));
  if (!job || job.jenis === 'sorotan') throw galat(404, 'Proses tidak ditemukan atau sudah kedaluwarsa');
  return statusJob(job);
}));

// --------- Potong Klip: "Pilihkan otomatis" — beberapa opsi klip terbaik dari satu video YouTube ---------
const lajuSorotan = yt.pembatasLaju({ jendelaMs: 10 * 60 * 1000, maks: 3, nama: 'opsi klip otomatis' });

app.post('/api/youtube/sorotan', lajuSorotan, bungkus(async (req) => {
  const b = req.body || {};
  const bool = (v, bawaan) => (v === undefined || v === null || v === '' ? bawaan : v === true || v === 'true');
  if (!bool(b.izin, false)) throw galat(400, 'Centang pernyataan bahwa video ini milik Anda atau Anda sudah mendapat izin dari pemiliknya.');
  const info = await yt.info(b.url);
  const angka = (v, bawaan, min, maks) => { const n = Number(v); return Number.isFinite(n) ? Math.min(maks, Math.max(min, n)) : bawaan; };
  const durasi = angka(b.duration ?? b.durasi, 30, 5, yt.BATAS.klipMaks);
  const jumlah = Math.round(angka(b.jumlah, 3, 1, 5));
  const reframe = lain.REFRAME.includes(b.reframe) ? b.reframe : 'otomatis';
  const opsi = {
    subtitle_gaya: lain.GAYA_SUB_POTONG.includes(b.subtitle_gaya) ? b.subtitle_gaya : 'karaoke',
    sinematik: bool(b.sinematik, true),
    merek: merekPilihan(req),
  };
  const job = yt.buatJobSorotan({
    pemilik: pemilikJob(req), info, durasi, jumlah,
    teruskan: (file, k, sub) => {
      const rentang = `${yt.formatWaktu(k.mulai)}–${yt.formatWaktu(k.mulai + k.durasi)}`;
      return lain.buatProyekPotong({
        video: file, nama: `${info.title}.mp4`, mulai: 0, durasi: k.durasi, izin: true, ...opsi, reframe,
        transkrip: sub.transkrip, kata_waktu: sub.kata && sub.kata.length ? sub.kata : null,
        judul: `YouTube: ${info.title.slice(0, 70)} (${rentang}) · Opsi ${k.no}`,
        sumber: { jenis: 'youtube', url: info.url, judul: info.title, channel: info.channel, mulai: k.mulai, durasi: k.durasi, opsi: k.no, alasan: k.alasan },
      });
    },
  });
  return statusSorotan(job);
}));

// Status job sorotan: menganalisis → mengunduh (per opsi) → tiap opsi memotong/efek/selesai.
function statusSorotan(job) {
  const klip = job.klip.map((k) => {
    const dasar = { no: k.no, mulai: k.mulai, durasi: k.durasi, alasan: k.alasan, cuplikan: k.cuplikan };
    if (k.tahap === 'antre') return { ...dasar, tahap: 'antre', progres: 0, pesan: 'Menunggu giliran unduh…' };
    if (k.tahap === 'gagal') return { ...dasar, tahap: 'gagal', progres: 0, galat: k.galat };
    const { id, video, ...s } = statusJob({ ...k, id: k.no, video: null });
    return { ...dasar, ...s };
  });
  const n = Math.max(1, job.jumlah);
  const progres = job.tahap === 'menganalisis' ? 3 : Math.round(5 + (klip.reduce((t, k) => t + (k.tahap === 'gagal' ? 100 : k.progres), 0) / Math.max(n, klip.length)) * 0.95);
  const semuaBeres = klip.length && klip.every((k) => ['selesai', 'gagal'].includes(k.tahap));
  const tahap = job.tahap === 'gagal' ? 'gagal' : job.tahap === 'menganalisis' ? 'menganalisis' : semuaBeres ? 'selesai' : 'memproses';
  const pesan = tahap === 'menganalisis' ? 'Menganalisis video untuk mencari bagian terbaik…'
    : tahap === 'selesai' ? `${klip.filter((k) => k.tahap === 'selesai').length} opsi klip siap — pilih yang paling Anda suka`
      : tahap === 'gagal' ? job.galat : `Memproses ${klip.length} opsi klip…`;
  return { id: job.id, jenis: 'sorotan', video: job.video, durasi: job.durasi, jumlah: job.jumlah, sumber_analisis: job.sumber_analisis, tahap, progres: tahap === 'selesai' ? 100 : progres, pesan, galat: job.galat, kode: job.kode, klip };
}

app.get('/api/youtube/sorotan/:id', bungkus((req) => {
  const job = yt.ambilJob(req.params.id, pemilikJob(req));
  if (!job || job.jenis !== 'sorotan') throw galat(404, 'Proses tidak ditemukan atau sudah kedaluwarsa');
  return statusSorotan(job);
}));

// --------- Ruang Rapat ---------
app.get('/api/rapat', (req, res) => res.json(db.all('rapat').slice().reverse()));
app.post('/api/rapat', bungkus((req) => lain.buatRapat(req.body)));
app.post('/api/rapat/:id/setujui-semua', bungkus((req) => lain.setujuiSemuaRapat(req.params.id)));

// --------- Papan Tugas, Laporan, Pengetahuan ---------
app.get('/api/tugas', (req, res) => res.json(db.all('tugas').slice(-300).reverse()));

app.get('/api/laporan', bungkus(() => {
  const log = db.all('log');
  const proyek = db.all('proyek');
  const pemakaian = log.filter((l) => l.biaya > 0 || ['generate_klip_ai', 'buat_voiceover', 'anggaran_terlampaui'].includes(l.aksi));
  const jumlahkan = (rows) => rows.reduce((s, l) => s + (l.biaya || 0), 0);
  const perProyek = proyek.map((p) => {
    const rows = pemakaian.filter((l) => l.proyek_id === p.id);
    const klip = Object.values(p.klip_ai || {});
    const percobaan = klip.flatMap((k) => k.percobaan || []);
    return {
      id: p.id, judul: p.judul, status: p.status, contoh: !!p.contoh, anggaran: p.anggaran ?? null, terpakai: +jumlahkan(rows).toFixed(4),
      klip_diterima: percobaan.filter((c) => c.status === 'diterima').length, klip_ditolak: percobaan.filter((c) => c.status === 'ditolak').length,
      kembali_slideshow: klip.filter((k) => k.status === 'slideshow').length, dihentikan_anggaran: rows.some((l) => l.aksi === 'anggaran_terlampaui'),
    };
  }).filter((x) => x.terpakai > 0 || x.klip_diterima || x.klip_ditolak || x.anggaran != null);
  const agen = {};
  for (const l of log) agen[l.agen] = (agen[l.agen] || 0) + 1;
  const status = {};
  for (const p of proyek) status[p.status] = (status[p.status] || 0) + 1;

  // Deret harian (zona waktu server) untuk grafik tren; 60 hari agar periode 30 hari bisa dibandingkan dengan periode sebelumnya.
  const kunciHari = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const awalHari = new Date(); awalHari.setHours(0, 0, 0, 0);
  const tren = []; const posisi = {};
  for (let i = 59; i >= 0; i--) {
    const d = new Date(awalHari); d.setDate(d.getDate() - i);
    posisi[kunciHari(d)] = tren.length;
    tren.push({ tanggal: kunciHari(d), aksi: 0, biaya: 0, biaya_nyata: 0, biaya_contoh: 0, karakter: 0, detik_ai: 0, render: 0, proyek_baru: 0, per_agen: {} });
  }
  for (const l of log) {
    const h = tren[posisi[kunciHari(l.dibuat)]];
    if (!h) continue;
    h.aksi++;
    h.biaya += l.biaya || 0;
    h[l.contoh ? 'biaya_contoh' : 'biaya_nyata'] += l.biaya || 0;
    if (l.aksi === 'buat_voiceover') h.karakter += l.jumlah || 0;
    if (l.aksi === 'generate_klip_ai') h.detik_ai += l.jumlah || 0;
    if (l.aksi === 'render_video') h.render++;
    h.per_agen[l.agen] = (h.per_agen[l.agen] || 0) + 1;
  }
  for (const p of proyek) { const h = tren[posisi[kunciHari(p.dibuat)]]; if (h) h.proyek_baru++; }
  for (const h of tren) for (const k of ['biaya', 'biaya_nyata', 'biaya_contoh']) h[k] = +h[k].toFixed(4);

  return {
    ringkasan: {
      biaya_nyata: +jumlahkan(pemakaian.filter((l) => !l.contoh)).toFixed(4),
      biaya_contoh: +jumlahkan(pemakaian.filter((l) => l.contoh)).toFixed(4),
      mata_uang: config.videoConfig().currency,
      detik_klip_ai: pemakaian.filter((l) => l.aksi === 'generate_klip_ai').reduce((s, l) => s + (l.jumlah || 0), 0),
      karakter_suara: pemakaian.filter((l) => l.aksi === 'buat_voiceover').reduce((s, l) => s + (l.jumlah || 0), 0),
      video_selesai: proyek.filter((p) => p.status === 'disetujui' || p.status === 'menunggu_review').length,
      video_dengan_ai: proyek.filter((p) => p.hasil && p.hasil.label_ai).length,
    },
    status_proyek: status, aksi_agen: agen, per_proyek: perProyek, tren,
    pemakaian: pemakaian.slice(-200).reverse(), log: log.slice(-150).reverse(),
  };
}));

app.get('/api/kb', (req, res) => res.json({ panduan: pengetahuan.PANDUAN, gaya: pengetahuan.GAYA, resep: pengetahuan.RESEP, kb: db.all('kb'), storyboard_contoh: db.all('storyboard_contoh'), template: db.all('template'), musik: musik.pustaka().map(({ id, judul, suasana, lisensi, sumber }) => ({ id, judul, suasana, lisensi, sumber })) }));
app.get('/api/memori/:proyek', (req, res) => res.json(db.all('memori').filter((m) => m.proyek_id === req.params.proyek)));

app.get('/api/musik/:id/contoh', bungkus(async (req, res) => {
  const lagu = musik.pustaka().find((m) => m.id === req.params.id);
  if (!lagu) throw galat(404, 'Musik tidak ditemukan');
  kirimBerkas(res, await musik.render(lagu, 15), { tipe: 'audio/mp4' });
}));

// --------- Webhook penyedia video ---------
app.post('/api/webhook/video', bungkus((req) => {
  const rahasia = process.env.VIDEO_WEBHOOK_SECRET;
  if (rahasia && req.query.secret !== rahasia) throw galat(401, 'Rahasia webhook salah');
  return { diterima: klipAi.terimaWebhook(req.body) };
}));

app.use('/api', (req, res) => res.status(404).json({ galat: 'Endpoint tidak ditemukan' }));
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ galat: `Unggahan ditolak: ${err.message}` });
  return next(err);
});

function mulai(port = config.PORT) {
  if (!db.all('kb').length) {
    console.log('Basis data kosong — mengisi data awal (seed)...');
    require('./src/seed').isiData({ tanpaMusik: true });
  }
  const ulang = lain.pulihkan();
  yt.bersihkanSisa();
  for (const id of ulang) bv.susunStoryboard(id).catch(() => {});
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      const v = buatPenyedia().info();
      const t = buatTts().info();
      console.log(`Klipora berjalan di http://localhost:${server.address().port}`);
      console.log(`Penyedia video: ${v.penyedia}${v.demo ? ' (MODE DEMO — ' + (v.alasanDemo || 'data contoh') + ')' : ' / ' + v.model}`);
      console.log(`Penyedia suara: ${t.penyedia}${t.demo ? ' (MODE DEMO — ' + (t.alasanDemo || 'suara hening') + ')' : ''}`);
      resolve(server);
    });
  });
}

if (require.main === module) mulai();

module.exports = { app, mulai };
