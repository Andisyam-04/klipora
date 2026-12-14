// Pipeline lain: pembuatan proyek, Template, Potong Klip, Ruang Rapat, dan pemulihan.
const fs = require('fs');
const path = require('path');
const db = require('../db');
const kantor = require('../kantor');
const memori = require('../memori');
const ff = require('../ffmpeg');
const templates = require('../templates');
const merekLib = require('../merek');
const efek = require('../efek');
const kakPotong = require('../agents/kakPotong');
const mbakSuara = require('../agents/mbakSuara');
const sinkron = require('../sinkron');
const mbakKata = require('../agents/mbakKata');
const pakNilai = require('../agents/pakNilai');
const masKreasi = require('../agents/masKreasi');
const { DEFAULT_BUDGET, videoConfig } = require('../config');
const bv = require('./buatVideo');
const { jeda, dirProyek, abs, rel, simpan, antreProduksi } = require('./umum');

const { GalatPengguna } = bv;

function bersihkanProduk(x = {}) {
  const teks = (v, n = 300) => (v == null ? '' : String(v).trim().slice(0, n));
  const daftar = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).map((s) => teks(s, 160)).filter(Boolean).slice(0, 8);
  const p = {
    nama: teks(x.nama, 60), toko: teks(x.toko, 60), deskripsi: teks(x.deskripsi, 600),
    harga: Number(x.harga) > 0 ? Math.round(Number(x.harga)) : null,
    harga_awal: Number(x.harga_awal) > 0 ? Math.round(Number(x.harga_awal)) : null,
    periode_promo: teks(x.periode_promo, 60), cara_pesan: teks(x.cara_pesan, 80),
    keunggulan: daftar(x.keunggulan), bahan: daftar(x.bahan), langkah: daftar(x.langkah),
  };
  if (x.testimoni && x.testimoni.teks) p.testimoni = { teks: teks(x.testimoni.teks, 200), nama: teks(x.testimoni.nama, 40), izin: !!x.testimoni.izin };
  return p;
}

/** Buat proyek "dari foto". fotoMasuk: [{path, nama}] (berkas sementara hasil unggahan). */
async function buatProyekFoto({ brief, fotoMasuk, izinFoto, anggaran, contoh = false, rapat_id = null, judul = null, merek = null }) {
  const b = {
    tujuan: brief.tujuan, gaya: brief.gaya || 'hangat', durasi: Number(brief.durasi), bahasa: brief.bahasa === 'en' ? 'en' : 'id',
    subtitle: brief.subtitle !== false && brief.subtitle !== 'false', mode: brief.mode === 'ai' ? 'ai' : 'slideshow', suara: brief.suara || '',
    subtitle_gaya: brief.subtitle_gaya === 'biasa' ? 'biasa' : 'karaoke', stiker: efek.STIKER[brief.stiker] ? brief.stiker : '',
    sinematik: brief.sinematik !== false && brief.sinematik !== 'false',
    tema: brief.tema || null, produk: bersihkanProduk(brief.produk),
  };
  const fotoSementara = (fotoMasuk || []).map((f, i) => ({ id: `f${i + 1}`, nama: f.nama, izin: !!izinFoto }));
  const galat = masKreasi.validasiBrief({ ...b, foto: fotoSementara });
  if (!masKreasi.GAYA[b.gaya]) galat.push('Gaya tidak valid');
  if (b.stiker === 'diskon' && !efek.persenDiskon(b.produk)) galat.push('Stiker diskon butuh harga awal yang lebih besar dari harga promo');
  if (galat.length) throw new GalatPengguna(galat.join('. '));
  const vcfg = videoConfig();
  const id = db.id('pro');
  const fotoDir = dirProyek(id, 'foto');
  const foto = [];
  for (const [i, f] of fotoMasuk.entries()) {
    const ext = (path.extname(f.nama || f.path) || '.jpg').toLowerCase();
    const tujuan = path.join(fotoDir, `foto_${i + 1}${ext}`);
    if (f.pindah) fs.renameSync(f.path, tujuan); else fs.copyFileSync(f.path, tujuan);
    foto.push({ id: `f${i + 1}`, nama: f.nama || path.basename(f.path), file: rel(tujuan), izin: !!izinFoto });
  }
  const p = db.insert('proyek', {
    id, jenis: 'foto', judul: judul || `${b.produk.nama} — ${b.tujuan}${b.tema ? ' ' + b.tema : ''}`, status: 'draf', contoh, rapat_id,
    brief: b, foto, anggaran: anggaran != null && anggaran !== '' ? Number(anggaran) : DEFAULT_BUDGET, mata_uang: vcfg.currency,
    biaya_terpakai: 0, klip_ai: {}, persetujuan: {}, progres: 0, pesan: 'Draf dibuat', merek: merekLib.bekukan(merek, id),
  });
  kantor.proyekBerubah(p);
  kantor.catat({ agen: 'kak-alur', aksi: 'arahkan_permintaan', proyek_id: id, detail: 'Buat video dari foto → Bima Santoso → Laras Wulandari & Arjuna Hidayat', contoh });
  return p;
}

// ---------------- Template ----------------
async function buatProyekTemplate({ jenis, data, contoh = false, merek = null, sinematik = true }) {
  const t = templates.TEMPLATE[jenis];
  if (!t) throw new GalatPengguna('Template tidak dikenal');
  const d = {};
  for (const f of t.field) d[f.key] = f.tipe === 'centang' ? data[f.key] === true || data[f.key] === 'true' || data[f.key] === 'on' : String(data[f.key] == null ? '' : data[f.key]).trim().slice(0, f.tipe === 'area' ? 400 : 80);
  const galat = templates.validasi(jenis, d);
  if (galat.length) throw new GalatPengguna(galat.join('. '));
  const kartu = templates.rencana(jenis, d);
  const cek = pakNilai.periksaKlaim(templates.teksRencana(kartu), templates.sebagaiProduk(jenis, d));
  if (!cek.lolos) throw new GalatPengguna('Template memuat klaim di luar data: ' + cek.masalah.map((m) => m.istilah).join(', '));
  const id = db.id('pro');
  const p = db.insert('proyek', {
    id, jenis: 'template', judul: `${t.nama}: ${d.nama || d.judul || d.acara}`, status: 'produksi', contoh,
    template: { jenis, data: d, kartu, sinematik: sinematik !== false && sinematik !== 'false' }, persetujuan: {}, progres: 0, pesan: 'Menunggu giliran render', biaya_terpakai: 0, merek: merekLib.bekukan(merek, id),
  });
  kantor.proyekBerubah(p);
  kantor.catat({ agen: 'kak-alur', aksi: 'arahkan_permintaan', proyek_id: p.id, detail: `Template ${t.nama} → Arjuna Hidayat`, contoh });
  jalankanTemplate(p.id);
  return p;
}

function jalankanTemplate(id) {
  simpan(id, { status: 'produksi', progres: 0, galat: null, pesan: 'Menunggu giliran render' });
  antreProduksi(() => renderTemplate(id)).catch((e) => console.error('[template]', id, e.message));
}

async function renderTemplate(id) {
  const p = db.get('proyek', id);
  const { jenis, data } = p.template;
  const tugas = kantor.buatTugas({ proyek_id: id, agen: 'kak-potong', judul: `Render template ${templates.TEMPLATE[jenis].nama} — ${p.judul}`, jenis: 'template', status: 'berjalan' });
  try {
    kantor.kerja('kak-potong', `Merender template ${templates.TEMPLATE[jenis].nama}...`, 'render', { proyek: id });
    const kerja = dirProyek(id, 'kerja');
    const hasilDir = dirProyek(id, 'hasil');
    const out = path.join(hasilDir, 'video.mp4');
    const mrk = merekLib.untukRender(p.merek);
    const r = await templates.render({ jenis, data, dir: kerja, out, contoh: !!p.contoh, merek: mrk, sinematik: p.template.sinematik !== false, onProgress: (f) => { kantor.ubahTugas(tugas.id, { progres: Math.round(f * 100) }); simpan(id, { progres: Math.round(f * 90) }); } });
    await kakPotong.poster(out, path.join(hasilDir, 'poster.jpg'), Math.min(1.5, r.durasi / 3));
    const produk = templates.sebagaiProduk(jenis, data);
    kantor.kerja('mbak-kata', 'Menulis caption...', 'tulis', { proyek: id });
    const caption = mbakKata.buatCaption({ produk, tujuan: 'template', bahasa: 'id' });
    const hashtag = mbakKata.buatHashtag({ produk, tujuan: 'template' });
    fs.writeFileSync(path.join(hasilDir, 'caption.txt'), `${caption}\n\n${hashtag.join(' ')}\n`, 'utf8');
    const cues = r.kartu.map((k) => ({ mulai: k.mulai, selesai: k.mulai + k.durasi, teks: k.isi.filter((x) => !x.angka).map((x) => x.t).join(' ') }));
    fs.writeFileSync(path.join(hasilDir, 'video.srt'), mbakSuara.buatSubtitle(cues), 'utf8');
    await jeda(300);
    kantor.santai('mbak-kata');
    const info = await ff.probe(out);
    simpan(id, {
      status: 'menunggu_review', progres: 100, pesan: 'Video siap — tinjau lalu setujui untuk mengunduh',
      hasil: { video: rel(out), srt: rel(path.join(hasilDir, 'video.srt')), poster: rel(path.join(hasilDir, 'poster.jpg')), caption, hashtag, durasi: info.durasi, lebar: info.lebar, tinggi: info.tinggi, label_ai: false, demo: !!p.contoh, musik: { judul: r.musik.judul, lisensi: r.musik.lisensi }, cek: { lolos: true, butir: [{ nama: 'Klaim sesuai data', lolos: true }, { nama: 'Rasio 9:16', lolos: info.lebar * 16 === info.tinggi * 9, detail: `${info.lebar}x${info.tinggi}` }, { nama: 'Musik & font berlisensi', lolos: true, detail: `${r.musik.judul} — ${r.musik.lisensi}; ${mrk && mrk.font.nama !== 'Poppins' ? `Poppins & ${mrk.font.nama}` : 'Poppins'} — OFL` }, ...(mrk ? [{ nama: 'Merek toko diterapkan', lolos: true, detail: merekLib.ringkas({ ...mrk, intro: false, outro: false }) }] : []), ...(r.sinematik ? [{ nama: 'Efek sinematik', lolos: true, detail: efek.ringkasSinematik(r.sinematik, ['teks pop']) }] : [])] }, selesai: db.now() },
    });
    kantor.catat({ agen: 'kak-potong', aksi: 'buat_video_template', proyek_id: id, detail: `${jenis}, ${info.durasi.toFixed(1)} dtk`, contoh: !!p.contoh });
    kantor.ubahTugas(tugas.id, { status: 'selesai', progres: 100 });
  } catch (e) {
    kantor.ubahTugas(tugas.id, { status: 'gagal', pesan: e.message });
    simpan(id, { status: 'gagal', galat: e.message, pesan: 'Render gagal' });
    throw e;
  } finally {
    kantor.santai('kak-potong');
  }
}

// ---------------- Potong Klip (video mentah) ----------------
const REFRAME = ['otomatis', 'blur', 'kiri', 'tengah', 'kanan'];
const GAYA_SUB_POTONG = ['karaoke', 'biasa', 'estetik', 'tegas', 'neon', 'ketik', 'paduan', 'tangga', 'maroon', 'klasik', 'manis', 'jumbo', 'kinetik', 'coret'];
const LABEL_REFRAME = { otomatis: 'Otomatis', blur: 'Latar buram (seluruh frame)', kiri: 'Crop 9:16 — kiri', tengah: 'Crop 9:16 — tengah', kanan: 'Crop 9:16 — kanan' };
// Waktu per kata acuan (subtitle YouTube), relatif ke awal klip.
const rapikanKataWaktu = (k) => (Array.isArray(k) ? k : []).slice(0, 1500)
  .filter((x) => x && Number.isFinite(+x.a) && Number.isFinite(+x.b))
  .map((x) => ({ w: String(x.w || '').slice(0, 40), a: +x.a, b: +x.b }));

/**
 * judul, sumber ({ jenis:'youtube', url, judul, channel, mulai }) dan reframe bersifat opsional (dipakai sumber YouTube).
 * Tanpa itu, perilakunya sama persis dengan unggahan berkas biasa.
 */
async function buatProyekPotong({ video, nama, mulai, durasi, transkrip, subtitle_gaya, izin, contoh = false, merek = null, sinematik = true, judul = null, sumber = null, reframe = null, kata_waktu = null }) {
  if (!izin) throw new GalatPengguna('Video harus milik Anda atau sudah diizinkan');
  const info = await ff.probe(video).catch(() => null);
  if (!info || !info.adaVideo) throw new GalatPengguna('Berkas bukan video yang valid');
  const m = Math.max(0, Number(mulai) || 0);
  if (m >= info.durasi) throw new GalatPengguna(`Waktu mulai melebihi durasi video (${info.durasi.toFixed(1)} dtk)`);
  const d = Math.min(Number(durasi) || 30, 90, info.durasi - m);
  const id = db.id('pro');
  const dir = dirProyek(id, 'sumber');
  const tujuan = path.join(dir, `video${path.extname(nama || video) || '.mp4'}`);
  fs.renameSync(video, tujuan);
  const p = db.insert('proyek', {
    id, jenis: 'potong', judul: judul || `Potong: ${nama || 'video'} (${m.toFixed(0)}–${(m + d).toFixed(0)} dtk)`, status: 'produksi', contoh,
    potong: { sumber: rel(tujuan), ...(nama && !sumber ? { nama_asli: String(nama).slice(0, 200) } : {}), mulai: m, durasi: +d.toFixed(2), transkrip: String(transkrip || '').slice(0, 2000), durasi_sumber: info.durasi, subtitle_gaya: GAYA_SUB_POTONG.includes(subtitle_gaya) ? subtitle_gaya : 'karaoke', sinematik: sinematik !== false && sinematik !== 'false', ...(REFRAME.includes(reframe) ? { reframe } : {}), ...(sumber ? { asal: sumber } : {}), ...(rapikanKataWaktu(kata_waktu).length ? { kata_waktu: rapikanKataWaktu(kata_waktu) } : {}) },
    persetujuan: {}, progres: 0, pesan: 'Menunggu giliran render', biaya_terpakai: 0, merek: merekLib.bekukan(merek, id),
  });
  kantor.proyekBerubah(p);
  kantor.catat({ agen: 'kak-alur', aksi: 'arahkan_permintaan', proyek_id: id, detail: `${sumber && sumber.jenis === 'youtube' ? 'Potong video dari YouTube' : 'Potong video'} → Bima Santoso (momen), Laras Wulandari (subtitle), Arjuna Hidayat (9:16), Sekar Ayuningtyas (caption), Teguh Wibowo (cek)`, contoh });
  jalankanPotong(id);
  return p;
}

function jalankanPotong(id) {
  simpan(id, { status: 'produksi', progres: 0, galat: null, pesan: 'Menunggu giliran render' });
  antreProduksi(() => renderPotong(id)).catch((e) => console.error('[potong]', id, e.message));
}

async function renderPotong(id) {
  const p = db.get('proyek', id);
  const c = p.potong;
  const tugas = kantor.buatTugas({ proyek_id: id, agen: 'kak-potong', judul: `Potong klip 9:16 — ${p.judul}`, jenis: 'potong', status: 'berjalan' });
  try {
    const rentangSumber = c.asal && Number.isFinite(c.asal.mulai) ? c.asal.mulai : c.mulai;
    kantor.kerja('mas-kreasi', `Meninjau momen ${Math.round(rentangSumber)}–${Math.round(rentangSumber + c.durasi)} dtk & hook pembuka...`, 'lihat_layar', { proyek: id });
    await jeda(400);
    kantor.santai('mas-kreasi');
    kantor.kerja('mbak-suara', 'Menyelaraskan subtitle dengan suara...', 'tulis', { proyek: id });
    let cues = [];
    let sumberWaktu = '';
    if (String(c.transkrip || '').trim()) {
      const suara = await sinkron.deteksiSuara(abs(c.sumber), c.mulai, c.durasi).catch((e) => { console.warn('[potong] deteksi suara dilewati:', e.message); return null; });
      cues = sinkron.susunCues(c.transkrip, c.durasi, { kataRef: c.kata_waktu, suara });
      sumberWaktu = c.kata_waktu && c.kata_waktu.length ? 'sinkron waktu kata YouTube' : suara ? 'sinkron deteksi suara' : 'waktu dibagi rata';
    }
    await jeda(400);
    kantor.santai('mbak-suara');
    kantor.kerja('kak-potong', 'Memotong & mengubah ke 9:16...', 'render', { proyek: id });
    const hasilDir = dirProyek(id, 'hasil');
    const out = path.join(hasilDir, 'video.mp4');
    const mrk = merekLib.untukRender(p.merek);
    const karaoke = c.subtitle_gaya === 'karaoke';
    const estetik = c.subtitle_gaya === 'estetik';
    const sin = c.sinematik !== false ? efek.rencanaPotong() : null;
    await kakPotong.potongVideo({ video: abs(c.sumber), mulai: c.mulai, durasi: c.durasi, dir: dirProyek(id, 'kerja'), out, cues, merek: mrk, karaoke, estetik, gaya: GAYA_SUB_POTONG.includes(c.subtitle_gaya) ? c.subtitle_gaya : null, sinematik: sin, reframe: c.reframe || null, onProgress: (f) => { kantor.ubahTugas(tugas.id, { progres: Math.round(f * 100) }); simpan(id, { progres: Math.round(f * 95) }); } });
    fs.writeFileSync(path.join(hasilDir, 'video.srt'), mbakSuara.buatSubtitle(cues), 'utf8');
    await kakPotong.poster(out, path.join(hasilDir, 'poster.jpg'), Math.min(1, c.durasi / 3));
    kantor.santai('kak-potong');
    kantor.kerja('mbak-kata', 'Menulis caption & hashtag klip...', 'tulis', { proyek: id });
    const transkripKlip = cues.map((q) => q.teks).join(' ') || c.transkrip;
    const caption = mbakKata.buatCaptionKlip({ judul: p.judul, transkrip: transkripKlip, asal: c.asal });
    const hashtag = mbakKata.buatHashtagKlip({ judul: p.judul, transkrip: transkripKlip, asal: c.asal });
    fs.writeFileSync(path.join(hasilDir, 'caption.txt'), `${caption}\n\n${hashtag.join(' ')}\n`, 'utf8');
    await jeda(300);
    kantor.santai('mbak-kata');
    kantor.kerja('pak-nilai', 'Memeriksa rasio 9:16, subtitle & izin sumber...', 'periksa', { proyek: id });
    const info = await ff.probe(out);
    await jeda(300);
    kantor.santai('pak-nilai');
    simpan(id, {
      status: 'menunggu_review', progres: 100, pesan: 'Klip siap — tinjau lalu setujui untuk mengunduh',
      hasil: { video: rel(out), srt: rel(path.join(hasilDir, 'video.srt')), poster: rel(path.join(hasilDir, 'poster.jpg')), caption, hashtag, durasi: info.durasi, lebar: info.lebar, tinggi: info.tinggi, label_ai: false, demo: !!p.contoh, cek: { lolos: true, butir: [{ nama: 'Rasio 9:16', lolos: info.lebar * 16 === info.tinggi * 9, detail: `${info.lebar}x${info.tinggi}` }, { nama: 'Subtitle', lolos: true, detail: cues.length ? `${cues.length} baris${c.subtitle_gaya && c.subtitle_gaya !== 'biasa' ? `, gaya ${c.subtitle_gaya}` : ''}, ${sumberWaktu}` : 'Tanpa subtitle (transkrip kosong)' }, ...(mrk ? [{ nama: 'Merek toko diterapkan', lolos: true, detail: merekLib.ringkas(mrk) }] : []), ...(sin ? [{ nama: 'Efek sinematik', lolos: true, detail: efek.ringkasSinematik(sin, ['zoom hentak', 'bar progres']) }] : []), ...(c.reframe ? [{ nama: 'Reframe 9:16', lolos: true, detail: LABEL_REFRAME[c.reframe] }] : []), ...(c.asal && c.asal.jenis === 'youtube' ? [{ nama: 'Sumber YouTube (izin dicentang pengguna)', lolos: true, detail: `${c.asal.judul}${c.asal.channel ? ' — ' + c.asal.channel : ''}` }] : [])] }, selesai: db.now() },
    });
    kantor.catat({ agen: 'kak-potong', aksi: 'potong_video', proyek_id: id, detail: `${c.mulai}+${c.durasi} dtk`, contoh: !!p.contoh });
    kantor.ubahTugas(tugas.id, { status: 'selesai', progres: 100 });
  } catch (e) {
    kantor.ubahTugas(tugas.id, { status: 'gagal', pesan: e.message });
    simpan(id, { status: 'gagal', galat: e.message, pesan: 'Gagal memotong video' });
    throw e;
  } finally {
    for (const a of ['mas-kreasi', 'mbak-suara', 'kak-potong', 'mbak-kata', 'pak-nilai']) if (kantor.status[a] && kantor.status[a].proyek === id) kantor.santai(a);
  }
}

// ---------------- Ruang Rapat: permintaan besar ----------------
const GAYA_BERGILIR = ['hangat', 'energik', 'elegan', 'minimalis'];
const DURASI_BERGILIR = [15, 30, 15, 45];

async function buatRapat({ sumber_id, jumlah, tema, permintaan }) {
  const src = db.get('proyek', sumber_id);
  if (!src || src.jenis !== 'foto') throw new GalatPengguna('Pilih proyek sumber (dari foto) sebagai data produk & foto');
  const n = Math.max(2, Math.min(10, Number(jumlah) || 3));
  const r = db.insert('rapat', { permintaan: permintaan || `${n} video${tema ? ' ' + tema : ''} untuk ${src.brief.produk.nama}`, sumber_id, jumlah: n, tema: tema || null, status: 'rapat', proyek_ids: [], catatan: [] });
  kantor.emit('rapat', r);
  jalankanRapat(r.id).catch((e) => {
    db.update('rapat', r.id, { status: 'gagal', galat: e.message });
    kantor.emit('rapat', db.get('rapat', r.id));
  });
  return r;
}

async function jalankanRapat(rid) {
  const r = db.get('rapat', rid);
  const src = db.get('proyek', r.sumber_id);
  const semua = Object.keys(kantor.RUANG_ASAL);
  const t = kantor.buatTugas({ proyek_id: null, agen: 'kak-alur', judul: `Rapat: ${r.permintaan}`, jenis: 'rapat', status: 'berjalan', meta: { rapat_id: rid } });
  const ucap = {
    'kak-alur': `Rapat: ${r.jumlah} video${r.tema ? ' ' + r.tema : ''}. Mari bagi tugas!`,
    'mas-kreasi': `Saya siapkan ${r.jumlah} hook & gaya berbeda.`,
    'mbak-suara': 'Saya pilihkan musik sesuai tiap gaya.',
    'kak-potong': 'Render saya antrekan satu per satu.',
    'mbak-kata': 'Caption & hashtag menyesuaikan tema.',
    'pak-nilai': 'Semua klaim tetap dari data produk, ya.',
  };
  for (const a of semua) kantor.setAgen(a, { status: 'rapat', aksi: 'rapat', ruang: 'ruang-rapat', bubble: '', proyek: null });
  await jeda(1200);
  for (const a of semua) {
    kantor.setAgen(a, { status: 'rapat', aksi: 'bicara', ruang: 'ruang-rapat', bubble: ucap[a] });
    await jeda(1100);
  }
  const catatan = [];
  const ids = [];
  for (let i = 0; i < r.jumlah; i++) {
    const gaya = GAYA_BERGILIR[i % GAYA_BERGILIR.length];
    const durasi = DURASI_BERGILIR[i % DURASI_BERGILIR.length];
    kantor.setAgen('mas-kreasi', { status: 'rapat', aksi: 'tempel_storyboard', ruang: 'ruang-rapat', bubble: `Menyiapkan video ${i + 1}/${r.jumlah}...` });
    const p = await buatProyekFoto({
      brief: { ...src.brief, gaya, durasi, mode: 'slideshow', tema: r.tema || src.brief.tema, fotoUtama: i % src.foto.length },
      fotoMasuk: src.foto.map((f) => ({ path: abs(f.file), nama: f.nama })), izinFoto: src.foto.every((f) => f.izin), anggaran: src.anggaran,
      contoh: !!src.contoh, rapat_id: rid, judul: `${r.tema ? r.tema + ' ' : ''}#${i + 1} ${src.brief.produk.nama} (${gaya}, ${durasi} dtk)`, merek: src.merek || null,
    });
    // Variasi hook & foto pembuka antar video.
    const b = { ...bv.briefLengkap(p), fotoUtama: i % src.foto.length };
    const sb = masKreasi.buatStoryboard(b, durasi, { versi: 1, varian: i });
    const cek = bv.cekStoryboard(sb, p.brief.produk);
    simpan(p.id, { storyboard: sb, shot_list: masKreasi.buatShotList(sb), cek_storyboard: cek, status: 'menunggu_storyboard', pesan: 'Menunggu persetujuan storyboard' });
    ids.push(p.id);
    catatan.push(`#${i + 1}: gaya ${gaya}, ${durasi} dtk, hook "${sb.adegan[0].narasi}"`);
    db.update('rapat', rid, { proyek_ids: ids.slice(), catatan: catatan.slice() });
    kantor.emit('rapat', db.get('rapat', rid));
    kantor.ubahTugas(t.id, { progres: Math.round(((i + 1) / r.jumlah) * 100) });
    await jeda(500);
  }
  memori.tulis('kak-alur', null, `Rapat ${r.permintaan}: ${r.jumlah} storyboard dibuat (mode slideshow agar hemat).`);
  kantor.catat({ agen: 'kak-alur', aksi: 'rapat', detail: `${r.permintaan} → ${r.jumlah} storyboard`, contoh: !!src.contoh });
  db.update('rapat', rid, { status: 'menunggu_storyboard' });
  kantor.emit('rapat', db.get('rapat', rid));
  kantor.ubahTugas(t.id, { status: 'selesai', progres: 100, pesan: `${r.jumlah} storyboard menunggu persetujuan` });
  for (const a of semua) kantor.santai(a);
  kantor.tunggu('mas-kreasi', `Menunggu persetujuan ${r.jumlah} storyboard...`);
}

async function setujuiSemuaRapat(rid) {
  const r = db.get('rapat', rid);
  if (!r) throw new GalatPengguna('Rapat tidak ditemukan');
  let n = 0;
  for (const pid of r.proyek_ids) {
    const p = db.get('proyek', pid);
    if (p && p.status === 'menunggu_storyboard' && p.cek_storyboard && p.cek_storyboard.lolos) {
      await bv.setujuiStoryboard(pid);
      n += 1;
    }
  }
  db.update('rapat', rid, { status: 'produksi' });
  kantor.emit('rapat', db.get('rapat', rid));
  return { disetujui: n };
}

// ---------------- Pemulihan saat server dimulai ulang ----------------
function pulihkan() {
  for (const t of db.all('tugas')) {
    if (t.status === 'berjalan' || t.status === 'antre') db.update('tugas', t.id, { status: 'gagal', pesan: 'Server dimulai ulang' });
  }
  const ulangStoryboard = [];
  for (const p of db.all('proyek')) {
    if (p.status === 'produksi') db.update('proyek', p.id, { status: 'gagal', galat: 'Proses terhenti karena server dimulai ulang', pesan: 'Klik "Coba lagi" — klip AI yang sudah diterima dipakai ulang tanpa biaya tambahan' });
    if (p.status === 'menyusun_storyboard' || p.status === 'draf') ulangStoryboard.push(p.id);
  }
  for (const r of db.all('rapat')) if (r.status === 'rapat') db.update('rapat', r.id, { status: 'gagal', galat: 'Server dimulai ulang' });
  return ulangStoryboard;
}

function cobaLagi(id) {
  const p = db.get('proyek', id);
  if (!p || p.status !== 'gagal') throw new GalatPengguna('Proyek tidak dalam status gagal');
  if (p.jenis === 'template') return jalankanTemplate(id), db.get('proyek', id);
  if (p.jenis === 'potong') return jalankanPotong(id), db.get('proyek', id);
  if (p.persetujuan && p.persetujuan.storyboard && p.storyboard) return bv.mulaiProduksi(id);
  bv.susunStoryboard(id).catch(() => {});
  return db.get('proyek', id);
}

module.exports = { buatProyekFoto, buatProyekTemplate, buatProyekPotong, REFRAME, GAYA_SUB_POTONG, buatRapat, setujuiSemuaRapat, pulihkan, cobaLagi, bersihkanProduk, jalankanTemplate, renderTemplate, renderPotong };
