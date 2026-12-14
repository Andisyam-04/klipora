// Orkestrator Mode "Buat Video dari Foto".
// Alur: draf → menyusun_storyboard → menunggu_storyboard → (menunggu_biaya) → produksi → menunggu_review → disetujui
const fs = require('fs');
const path = require('path');
const db = require('../db');
const kantor = require('../kantor');
const memori = require('../memori');
const ff = require('../ffmpeg');
const musikLib = require('../musik');
const masKreasi = require('../agents/masKreasi');
const mbakSuara = require('../agents/mbakSuara');
const kakPotong = require('../agents/kakPotong');
const mbakKata = require('../agents/mbakKata');
const pakNilai = require('../agents/pakNilai');
const { buatPenyedia } = require('../providers/video');
const { buatTts, estimasiDetik } = require('../providers/tts');
const { videoConfig, ttsConfig, RENDER_W, RENDER_H } = require('../config');
const klipAi = require('./klipAi');
const merekLib = require('../merek');
const efek = require('../efek');
const { jeda, dirProyek, abs, rel, simpan, antreProduksi, pelacak } = require('./umum');

class GalatPengguna extends Error {
  constructor(msg) { super(msg); this.status = 400; }
}

function briefLengkap(p) {
  return { ...p.brief, foto: p.foto.map((f) => ({ id: f.id, izin: f.izin, nama: f.nama })) };
}

function cekStoryboard(sb, produk) {
  const klaim = pakNilai.periksaStoryboard(sb, produk);
  const etika = sb.adegan.filter((a) => a.ai && a.prompt_klip).map((a) => ({ adegan: a.no, ...pakNilai.periksaEtikaPrompt(a.prompt_klip.prompt) })).filter((x) => !x.lolos);
  const peringatan = sb.adegan
    .filter((a) => a.narasi && estimasiDetik(a.narasi) > a.durasi - sb.T * 0.6)
    .map((a) => `Adegan ${a.no}: narasi mungkin terlalu panjang untuk ${a.durasi} detik`);
  return { lolos: klaim.lolos && etika.length === 0, klaim: klaim.perAdegan, etika, peringatan };
}

const TEMPO_MAKS = 1.4;

const normalTeks = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/**
 * Subtitle adegan tidak dibakar ke video bila teks layarnya sudah menyampaikan narasi yang sama
 * (harga, ajakan, testimoni di zona bawah, atau judul yang sama persis dengan narasi). Berkas .srt tetap lengkap.
 */
function teksMenggantikanSubtitle(a) {
  if (!a || !a.teks_layar) return false;
  return kakPotong.PERAN_BAWAH.includes(a.peran) || normalTeks(a.teks_layar) === normalTeks(a.narasi);
}
async function pasKanSuara(seg, jendela) {
  jendela = Math.max(0.6, jendela);
  if (seg.durasi <= jendela + 0.02) return { file: seg.file, durasi: seg.durasi };
  const tempo = Math.min(TEMPO_MAKS, seg.durasi / jendela);
  const durasi = Math.min(jendela, seg.durasi / tempo);
  const out = seg.file.replace(/\.wav$/, '_pas.wav');
  const af = [tempo > 1.01 ? `atempo=${tempo.toFixed(3)}` : null, `atrim=0:${durasi.toFixed(3)}`, `afade=t=out:st=${Math.max(0, durasi - 0.12).toFixed(3)}:d=0.12`].filter(Boolean).join(',');
  await ff.run(['-i', seg.file, '-af', af, '-ar', '44100', '-ac', '1', out]);
  return { file: out, durasi };
}

// ---------------- Storyboard ----------------
async function susunStoryboard(id, { catatan = null } = {}) {
  let p = db.get('proyek', id);
  const versiBaru = (p.storyboard ? p.storyboard.versi : 0) + 1;
  simpan(id, { status: 'menyusun_storyboard', pesan: 'Bima Santoso menyusun storyboard', galat: null });
  const tugas = kantor.buatTugas({ proyek_id: id, agen: 'mas-kreasi', judul: `${catatan ? 'Revisi' : 'Menyusun'} storyboard v${versiBaru} — ${p.judul}`, jenis: 'storyboard', status: 'berjalan' });
  try {
    kantor.kerja('kak-alur', 'Meneruskan brief ke Bima Santoso...', 'arahkan', { proyek: id });
    await jeda(700);
    kantor.santai('kak-alur');
    kantor.kerja('mas-kreasi', 'Membaca panduan hook & struktur video...', 'baca_panduan', { proyek: id });
    const panduan = ['struktur-video-promo', 'panduan-hook'].map((t) => memori.bacaKb(t)).filter(Boolean);
    await jeda(700);

    let brief = briefLengkap(p);
    let logRevisi = [];
    if (catatan) {
      const r = masKreasi.terapkanCatatan(brief, catatan);
      brief = r.brief;
      logRevisi = r.log;
      const { foto, ...simpanBrief } = brief;
      simpan(id, { brief: simpanBrief });
    }
    kantor.kerja('mas-kreasi', 'Menyusun storyboard...', 'tempel_storyboard', { proyek: id });
    const sb = masKreasi.buatStoryboard(brief, Number(brief.durasi), { versi: versiBaru });
    sb.revisi = logRevisi;
    sb.panduan = panduan.map((k) => k.judul);
    // Simpan bertahap supaya papan storyboard di kantor terisi kartu demi kartu.
    for (const a of sb.adegan) {
      kantor.kerja('mas-kreasi', `Mengatur adegan ${a.no}...`, a.no % 2 ? 'atur_foto' : 'tempel_storyboard', { proyek: id, adegan: a.no });
      simpan(id, { storyboard_draf: { ...sb, adegan: sb.adegan.slice(0, a.no) } });
      kantor.ubahTugas(tugas.id, { progres: Math.round((a.no / sb.adegan.length) * 80) });
      await jeda(450);
    }
    kantor.kerja('pak-nilai', 'Memeriksa klaim di naskah...', 'periksa', { proyek: id });
    const cek = cekStoryboard(sb, p.brief.produk);
    await jeda(600);
    kantor.santai('pak-nilai');
    const riwayat = (p.riwayat_storyboard || []).concat(p.storyboard ? [{ versi: p.storyboard.versi, waktu: db.now(), adegan: p.storyboard.adegan.length }] : []);
    p = simpan(id, {
      storyboard: sb,
      storyboard_draf: null,
      shot_list: masKreasi.buatShotList(sb),
      cek_storyboard: cek,
      riwayat_storyboard: riwayat,
      catatan_revisi: catatan ? (p.catatan_revisi || []).concat([{ catatan, waktu: db.now(), perubahan: logRevisi }]) : p.catatan_revisi || [],
      status: 'menunggu_storyboard',
      pesan: 'Menunggu persetujuan storyboard',
      estimasi: null,
      persetujuan: {},
      klip_ai: {},
      hasil: null,
      progres: 0,
    });
    memori.tulis('mas-kreasi', id, `Storyboard v${sb.versi}: ${sb.adegan.length} adegan, gaya ${sb.gaya}, ${sb.adegan.filter((a) => a.ai).length} klip AI.${catatan ? ' Revisi: ' + catatan : ''}`);
    kantor.catat({ agen: 'mas-kreasi', aksi: 'buat_storyboard', proyek_id: id, detail: `v${sb.versi}, ${sb.durasi} detik, ${sb.adegan.length} adegan`, contoh: !!p.contoh });
    kantor.ubahTugas(tugas.id, { status: 'selesai', progres: 100, pesan: cek.lolos ? 'Lolos cek klaim' : 'Ada klaim yang perlu diperbaiki' });
    kantor.tunggu('mas-kreasi', 'Menunggu persetujuan storyboard...', { proyek: id, aksi: 'tempel_storyboard' });
    return p;
  } catch (e) {
    kantor.ubahTugas(tugas.id, { status: 'gagal', pesan: e.message });
    simpan(id, { status: 'gagal', galat: e.message, pesan: 'Gagal menyusun storyboard' });
    kantor.santai('mas-kreasi');
    throw e;
  }
}

/** Pengguna mengedit teks/narasi/klip AI per adegan. */
function ubahStoryboard(id, perubahan) {
  const p = db.get('proyek', id);
  if (p.status !== 'menunggu_storyboard') throw new GalatPengguna('Storyboard hanya bisa diubah saat menunggu persetujuan');
  const sb = JSON.parse(JSON.stringify(p.storyboard));
  for (const u of perubahan.adegan || []) {
    const a = sb.adegan.find((x) => x.no === Number(u.no));
    if (!a) continue;
    if (typeof u.teks_layar === 'string') a.teks_layar = u.teks_layar.slice(0, 120);
    if (typeof u.narasi === 'string') a.narasi = u.narasi.slice(0, 400);
    if (typeof u.ai === 'boolean') a.ai = u.ai;
    if (u.gerakan && ['zoom-in', 'zoom-out', 'geser-kanan', 'geser-kiri'].includes(u.gerakan)) { a.gerakan = u.gerakan; if (a.prompt_klip) a.prompt_klip = null; }
  }
  if (typeof perubahan.subtitle === 'boolean') sb.subtitle = perubahan.subtitle;
  masKreasi.normalisasiAi(sb, briefLengkap(p));
  sb.diedit = true;
  const cek = cekStoryboard(sb, p.brief.produk);
  return simpan(id, { storyboard: sb, shot_list: masKreasi.buatShotList(sb), cek_storyboard: cek });
}

function estimasi(p) {
  const penyedia = buatPenyedia(videoConfig());
  const tts = buatTts(ttsConfig());
  return masKreasi.estimasiBiaya(p.storyboard, penyedia, Number(p.anggaran), tts);
}

async function setujuiStoryboard(id) {
  const p = db.get('proyek', id);
  if (p.status !== 'menunggu_storyboard') throw new GalatPengguna('Storyboard tidak sedang menunggu persetujuan');
  if (!p.cek_storyboard || !p.cek_storyboard.lolos) throw new GalatPengguna('Storyboard belum lolos pemeriksaan Teguh Wibowo (klaim/etika). Perbaiki teks yang ditandai.');
  const persetujuan = { ...(p.persetujuan || {}), storyboard: { versi: p.storyboard.versi, waktu: db.now() } };
  kantor.catat({ agen: 'kak-alur', aksi: 'persetujuan_storyboard', proyek_id: id, detail: `Pengguna menyetujui storyboard v${p.storyboard.versi}`, contoh: !!p.contoh });
  const adaAi = p.brief.mode === 'ai' && p.storyboard.adegan.some((a) => a.ai);
  if (adaAi) {
    const est = estimasi(p);
    simpan(id, { persetujuan, estimasi: est, status: 'menunggu_biaya', pesan: 'Menunggu persetujuan biaya klip AI' });
    kantor.kerja('mas-kreasi', 'Menghitung estimasi biaya...', 'estimasi_biaya', { proyek: id });
    await jeda(600);
    kantor.tunggu('mas-kreasi', 'Meminta persetujuan biaya...', { proyek: id, aksi: 'minta_persetujuan' });
    kantor.buatTugas({ proyek_id: id, agen: 'mas-kreasi', judul: `Persetujuan biaya klip AI: ${est.total} ${est.mata_uang} — ${p.judul}`, jenis: 'persetujuan_biaya', status: 'menunggu' });
    return db.get('proyek', id);
  }
  simpan(id, { persetujuan });
  return mulaiProduksi(id);
}

function tutupTugasBiaya(id, status, pesan) {
  for (const t of db.all('tugas').filter((x) => x.proyek_id === id && x.jenis === 'persetujuan_biaya' && x.status === 'menunggu')) {
    kantor.ubahTugas(t.id, { status, pesan, progres: 100 });
  }
}

function setujuiBiaya(id, { anggaran } = {}) {
  let p = db.get('proyek', id);
  if (p.status !== 'menunggu_biaya') throw new GalatPengguna('Tidak ada biaya yang menunggu persetujuan');
  if (anggaran != null && anggaran !== '') {
    const a = Number(anggaran);
    if (!(a >= 0)) throw new GalatPengguna('Anggaran tidak valid');
    p = simpan(id, { anggaran: a });
  }
  const est = estimasi(p);
  const terpakai = Number(p.biaya_terpakai) || 0;
  if (est.total + est.biaya_suara + terpakai > Number(p.anggaran) + 1e-9) {
    simpan(id, { estimasi: est });
    throw new GalatPengguna(`Estimasi ${(est.total + est.biaya_suara).toFixed(4)} ${est.mata_uang} melebihi sisa anggaran ${(p.anggaran - terpakai).toFixed(4)} ${est.mata_uang}. Naikkan anggaran atau kurangi klip AI.`);
  }
  simpan(id, { estimasi: est, persetujuan: { ...p.persetujuan, biaya: { total: est.total, mata_uang: est.mata_uang, anggaran: p.anggaran, waktu: db.now() } } });
  kantor.catat({ agen: 'mas-kreasi', aksi: 'persetujuan_biaya', proyek_id: id, detail: `Disetujui: ${est.rumus}; anggaran maks ${p.anggaran} ${est.mata_uang}`, mata_uang: est.mata_uang, contoh: !!p.contoh || est.demo });
  tutupTugasBiaya(id, 'selesai', 'Disetujui pengguna');
  return mulaiProduksi(id);
}

function tolakBiaya(id) {
  const p = db.get('proyek', id);
  if (p.status !== 'menunggu_biaya') throw new GalatPengguna('Tidak ada biaya yang menunggu persetujuan');
  const sb = JSON.parse(JSON.stringify(p.storyboard));
  sb.adegan.forEach((a) => { a.ai = false; a.prompt_klip = null; });
  sb.catatan = (sb.catatan || []).concat(['Biaya klip AI ditolak pengguna: semua adegan memakai slideshow.']);
  simpan(id, { storyboard: sb, shot_list: masKreasi.buatShotList(sb), brief: { ...p.brief, mode: 'slideshow' }, estimasi: null });
  kantor.catat({ agen: 'mas-kreasi', aksi: 'tolak_biaya', proyek_id: id, detail: 'Pengguna memilih slideshow saja (tanpa biaya klip AI)', contoh: !!p.contoh });
  tutupTugasBiaya(id, 'dibatalkan', 'Ditolak — beralih ke slideshow');
  return mulaiProduksi(id);
}

// ---------------- Produksi ----------------
function mulaiProduksi(id) {
  const p = simpan(id, { status: 'produksi', progres: 0, pesan: 'Menunggu giliran render', galat: null, hasil: null });
  kantor.tunggu('mas-kreasi', 'Menyerahkan storyboard ke tim produksi...', { proyek: id });
  antreProduksi(() => produksi(id)).catch((e) => console.error('[produksi]', id, e.message));
  return p;
}

async function produksi(id) {
  let p = db.get('proyek', id);
  const sb = p.storyboard;
  const kerjaDir = dirProyek(id, 'kerja');
  const hasilDir = dirProyek(id, 'hasil');
  const adeganAi = p.brief.mode === 'ai' && p.persetujuan && p.persetujuan.biaya ? sb.adegan.filter((a) => a.ai) : [];
  const T = (agen, judul, jenis) => kantor.buatTugas({ proyek_id: id, agen, judul: `${judul} — ${p.judul}`, jenis, status: 'antre' });
  const tg = {
    cek: T('pak-nilai', 'Cek hak cipta & etika', 'cek'),
    bingkai: T('kak-potong', 'Menyiapkan bingkai 9:16', 'bingkai'),
    vo: T('mbak-suara', 'Voice-over', 'voiceover'),
    musik: sb.musik_suasana ? T('mbak-suara', 'Musik bebas royalti', 'musik') : null,
    ai: adeganAi.length ? T('kak-potong', `Klip AI (${adeganAi.length} adegan)`, 'klip_ai') : null,
    slide: T('kak-potong', 'Susun slideshow', 'slideshow'),
    gabung: T('kak-potong', 'Gabung klip & komposisi akhir', 'render'),
    kata: T('mbak-kata', 'Caption & hashtag', 'caption'),
    akhir: T('pak-nilai', 'Pemeriksaan akhir', 'cek'),
  };
  const lacak = pelacak(id, { cek: 2, bingkai: 5, vo: 8, musik: 8, ai: adeganAi.length ? 30 : 0, slide: 22, gabung: 20, kata: 2, akhir: 3 });
  const jalan = (t, pesan) => t && kantor.ubahTugas(t.id, { status: 'berjalan', pesan: pesan || '' });
  const selesai = (t, pesan) => t && kantor.ubahTugas(t.id, { status: 'selesai', progres: 100, pesan: pesan || '' });
  const prog = (t, f) => t && kantor.ubahTugas(t.id, { progres: Math.round(f * 100) });
  let tugasAktif = null;
  try {
    // 1. Teguh Wibowo: hak cipta, etika, klaim
    tugasAktif = tg.cek;
    jalan(tg.cek);
    kantor.kerja('pak-nilai', 'Memeriksa hak cipta foto & musik...', 'periksa', { proyek: id });
    const lagu = sb.musik_suasana ? mbakSuara.pilihMusikBebasRoyalti(sb.musik_suasana, sb.gaya) : null;
    const mrk = merekLib.untukRender(p.merek);
    const hak = pakNilai.periksaHakCipta({ foto: p.foto, musik: lagu, font: mrk && mrk.font });
    const cek = cekStoryboard(sb, p.brief.produk);
    await jeda(500);
    if (!hak.lolos) throw new GalatPengguna('Pemeriksaan hak cipta gagal: ' + hak.catatan.join('; '));
    if (!cek.lolos) throw new GalatPengguna('Storyboard memuat klaim/prompt yang tidak diizinkan');
    selesai(tg.cek, hak.catatan.join(' • '));
    lacak('cek', 1, 'Pemeriksaan awal lolos');
    kantor.santai('pak-nilai');

    // 2. Bingkai 9:16 dari foto asli (juga bingkai awal klip AI)
    tugasAktif = tg.bingkai;
    jalan(tg.bingkai);
    kantor.kerja('mas-kreasi', 'Mengatur foto di meja...', 'atur_foto', { proyek: id });
    const zm = await kakPotong.zonaMerek(mrk);
    const letak = kakPotong.tataLetak({ zonaAtas: zm && zm.atas, zoom: masKreasi.GAYA[sb.gaya].zoom });
    const dipakai = [...new Set(sb.adegan.map((a) => a.foto))];
    const bingkai = {};
    for (const [i, idx] of dipakai.entries()) {
      kantor.kerja('kak-potong', `Menyiapkan bingkai foto ${idx + 1}...`, 'render', { proyek: id });
      const out = path.join(kerjaDir, `bingkai_${idx}_${letak.kunci}.png`);
      if (!fs.existsSync(out)) await kakPotong.siapkanBingkai(abs(p.foto[idx].file), out, letak);
      bingkai[idx] = out;
      prog(tg.bingkai, (i + 1) / dipakai.length);
      lacak('bingkai', (i + 1) / dipakai.length);
    }
    selesai(tg.bingkai);

    // 3. Laras Wulandari: voice-over
    tugasAktif = tg.vo;
    jalan(tg.vo);
    kantor.kerja('mbak-suara', 'Merekam voice-over...', 'rekam', { proyek: id });
    const vo = await mbakSuara.buatVoiceover(sb.adegan.map((a) => ({ no: a.no, narasi: a.narasi })), { bahasa: sb.bahasa, suara: p.brief.suara }, path.join(kerjaDir, 'suara'));
    kantor.catat({ agen: 'mbak-suara', aksi: 'buat_voiceover', proyek_id: id, detail: `${vo.segmen.length} segmen, ${vo.karakter} karakter, penyedia ${vo.penyedia}${vo.demo ? ' (demo: hening)' : ''}`, biaya: vo.biaya, mata_uang: vo.mataUang, satuan: 'karakter', jumlah: vo.karakter, contoh: vo.demo || !!p.contoh });
    p = simpan(id, { biaya_terpakai: +((Number(p.biaya_terpakai) || 0) + vo.biaya).toFixed(4) });
    selesai(tg.vo, vo.demo ? 'Mode demo: suara hening (data contoh)' : `Penyedia ${vo.penyedia}`);
    lacak('vo', 1, 'Voice-over selesai');

    // 4. Musik
    let fileMusik = null;
    if (tg.musik) {
      tugasAktif = tg.musik;
      jalan(tg.musik);
      kantor.kerja('mbak-suara', `Memilih musik "${lagu.judul}"...`, 'musik', { proyek: id });
      fileMusik = await musikLib.render(lagu, sb.durasi);
      kantor.catat({ agen: 'mbak-suara', aksi: 'pilih_musik_bebas_royalti', proyek_id: id, detail: `${lagu.judul} — ${lagu.lisensi}`, contoh: !!p.contoh });
      selesai(tg.musik, `${lagu.judul} (${lagu.lisensi.split(' —')[0]})`);
    }
    lacak('musik', 1);
    kantor.santai('mbak-suara');

    // 5 & 6. Klip AI (asinkron) berjalan bersamaan dengan render slideshow adegan lain.
    const nonAi = sb.adegan.filter((a) => !adeganAi.includes(a));
    tugasAktif = tg.slide;
    jalan(tg.slide);
    if (tg.ai) jalan(tg.ai);
    const janjiAi = adeganAi.length
      ? klipAi.buatSemua({ proyek: p, adeganAi, bingkai, kerjaDir, tugasId: tg.ai.id, onProgress: (f) => { prog(tg.ai, f); lacak('ai', f); } })
      : Promise.resolve({ hasil: {}, berhenti: false });
    kantor.kerja('mas-kreasi', 'Mengawasi produksi di layar pratinjau...', 'lihat_layar', { proyek: id });
    const klipSlide = {};
    let n = 0;
    const totalSlide = sb.adegan.length;
    const sinematik = p.brief.sinematik !== false;
    const opsiAdegan = (a) => ({ hentak: sinematik && a.no === 1 });
    for (const a of nonAi) {
      kantor.kerja('kak-potong', `Merender adegan ${a.no} (${a.gerakan})...`, 'render', { proyek: id, adegan: a.no });
      klipSlide[a.no] = await kakPotong.renderAdeganFoto(bingkai[a.foto], a.durasi, a.gerakan, masKreasi.GAYA[sb.gaya].zoom, path.join(kerjaDir, `adegan_${a.no}.mp4`), opsiAdegan(a));
      n += 1;
      prog(tg.slide, n / totalSlide);
      lacak('slide', n / totalSlide);
    }
    const ai = await janjiAi;
    let aiDipakai = 0;
    let aiDemo = false;
    for (const a of adeganAi) {
      const h = ai.hasil[a.no];
      if (h && h.diterima) {
        klipSlide[a.no] = await kakPotong.normalisasiKlip(h.file, a.durasi, path.join(kerjaDir, `adegan_${a.no}_ai.mp4`));
        aiDipakai += 1;
        aiDemo = aiDemo || !!h.demo;
      } else {
        kantor.kerja('kak-potong', `Adegan ${a.no} memakai slideshow...`, 'render', { proyek: id });
        klipSlide[a.no] = await kakPotong.renderAdeganFoto(bingkai[a.foto], a.durasi, a.gerakan, masKreasi.GAYA[sb.gaya].zoom, path.join(kerjaDir, `adegan_${a.no}.mp4`), opsiAdegan(a));
      }
      n += 1;
      prog(tg.slide, n / totalSlide);
      lacak('slide', n / totalSlide);
    }
    if (tg.ai) {
      const ditolak = adeganAi.length - aiDipakai;
      selesai(tg.ai, `${aiDipakai} klip diterima${ditolak ? `, ${ditolak} adegan kembali ke slideshow` : ''}${ai.berhenti ? ' (anggaran tercapai)' : ''}`);
    }
    lacak('ai', 1);
    selesai(tg.slide, `${sb.adegan.length} adegan`);

    // 7. Gabung + komposisi
    tugasAktif = tg.gabung;
    jalan(tg.gabung);
    kantor.kerja('kak-potong', 'Menggabungkan klip dengan transisi...', 'render', { proyek: id });
    const sbEfek = { ...sb, sinematik: sinematik && sb.sinematik !== false };
    const transisiDari = (a) => masKreasi.transisiAdegan(sbEfek, a);
    const gabung = await kakPotong.gabungKlip(sb.adegan.map((a) => ({ ...klipSlide[a.no], transisi: transisiDari(a) })), {
      transisi: sb.transisi, T: sb.T, out: path.join(kerjaDir, 'gabung.mp4'),
      onProgress: (f) => { prog(tg.gabung, f * 0.4); lacak('gabung', f * 0.4); },
    });
    const shot = masKreasi.buatShotList(sb);
    const voice = [];
    const cues = [];
    const cuesLayar = [];
    const voShot = shot.filter((s) => s.voice_over && vo.segmen.some((x) => x.no === s.adegan));
    for (const [i, s] of voShot.entries()) {
      const seg = vo.segmen.find((x) => x.no === s.adegan);
      // Suara asli bisa lebih panjang dari perkiraan storyboard: pas-kan ke jendelanya
      // (sampai suara berikutnya / akhir video) agar tidak bertumpuk atau terpotong.
      const ujung = i + 1 < voShot.length ? voShot[i + 1].voice_over.mulai - 0.12 : sb.durasi - 0.35;
      const pas = await pasKanSuara(seg, ujung - s.voice_over.mulai);
      voice.push({ file: pas.file, mulai: s.voice_over.mulai });
      const potong = mbakSuara.pecahSubtitle(s.voice_over.naskah, s.voice_over.mulai, pas.durasi);
      cues.push(...potong);
      if (!teksMenggantikanSubtitle(sb.adegan.find((a) => a.no === s.adegan))) cuesLayar.push(...potong);
    }
    const overlay = sb.adegan.map((a) => ({ teks: a.teks_layar, peran: a.peran, mulai: a.mulai + (a.no === 1 ? 0.1 : sb.T * 0.6), selesai: a.mulai + a.durasi - sb.T * 0.5 }));
    const labelAi = aiDipakai > 0;
    const demo = !!p.contoh || vo.demo || aiDemo;
    const labelDemo = demo ? (p.contoh ? 'DATA CONTOH' : 'DATA CONTOH • mode demo') : false;
    kantor.kerja('kak-potong', 'Menambahkan teks, subtitle, suara & musik...', 'render', { proyek: id });
    const videoOut = path.join(hasilDir, 'video.mp4');
    const stikerTeks = p.brief.stiker ? efek.teksStiker(p.brief.stiker, p.brief.produk, sb.bahasa) : null;
    const rencanaSin = sbEfek.sinematik ? efek.rencanaSinematik(sb, transisiDari) : null;
    await kakPotong.komposisi({
      dir: kerjaDir, video: gabung.file, durasi: sb.durasi, overlay, cues: sb.subtitle ? cuesLayar : [], label: { demo: labelDemo, ai: labelAi }, voice,
      musik: fileMusik, aksen: sb.aksen, merek: mrk, karaoke: p.brief.subtitle_gaya === 'karaoke', stiker: stikerTeks, sinematik: rencanaSin, letak, out: videoOut,
      onProgress: (f) => { prog(tg.gabung, 0.4 + f * 0.6); lacak('gabung', 0.4 + f * 0.6); },
    });
    const srt = mbakSuara.buatSubtitle(cues);
    fs.writeFileSync(path.join(hasilDir, 'video.srt'), srt, 'utf8');
    await kakPotong.poster(videoOut, path.join(hasilDir, 'poster.jpg'), Math.min(1.5, sb.durasi / 3));
    selesai(tg.gabung);
    kantor.kerja('mas-kreasi', 'Melihat hasil di layar pratinjau...', 'lihat_layar', { proyek: id });

    // 8. Sekar Ayuningtyas: caption & hashtag
    tugasAktif = tg.kata;
    jalan(tg.kata);
    kantor.kerja('mbak-kata', 'Menulis caption & hashtag...', 'tulis', { proyek: id });
    const caption = mbakKata.buatCaption({ produk: p.brief.produk, tujuan: p.brief.tujuan, bahasa: sb.bahasa, labelAi });
    const hashtag = mbakKata.buatHashtag({ produk: p.brief.produk, tujuan: p.brief.tujuan, bahasa: sb.bahasa });
    fs.writeFileSync(path.join(hasilDir, 'caption.txt'), `${caption}\n\n${hashtag.join(' ')}\n`, 'utf8');
    await jeda(400);
    selesai(tg.kata);
    kantor.santai('mbak-kata');
    lacak('kata', 1);

    // 9. Teguh Wibowo: pemeriksaan akhir
    tugasAktif = tg.akhir;
    jalan(tg.akhir);
    kantor.kerja('pak-nilai', 'Pemeriksaan akhir video...', 'periksa', { proyek: id });
    const info = await ff.probe(videoOut);
    const klaimCaption = pakNilai.periksaKlaim(caption, p.brief.produk);
    const butir = [
      { nama: 'Rasio 9:16', lolos: info.lebar * 16 === info.tinggi * 9, detail: `${info.lebar}x${info.tinggi}` },
      { nama: 'Durasi sesuai', lolos: Math.abs(info.durasi - sb.durasi) < 0.5, detail: `${info.durasi.toFixed(2)} dari ${sb.durasi} detik` },
      { nama: 'Ada audio', lolos: info.adaAudio },
      { nama: 'Klaim sesuai data (naskah & caption)', lolos: klaimCaption.lolos && cekStoryboard(sb, p.brief.produk).lolos, detail: klaimCaption.masalah.map((m) => m.pesan).join('; ') },
      { nama: 'Label "Dibuat dengan bantuan AI"', lolos: true, detail: labelAi ? 'Ditampilkan (video memuat klip generatif)' : 'Tidak perlu (tanpa klip generatif)' },
      { nama: 'Musik & font berlisensi', lolos: hak.lolos, detail: hak.catatan.join('; ') },
      { nama: 'Tanpa wajah/suara orang nyata', lolos: true, detail: 'Prompt klip melarang orang/wajah; voice-over memakai suara stok TTS' },
    ];
    if (adeganAi.length) {
      butir.push({ nama: 'Klip AI sesuai produk asli', lolos: true, detail: adeganAi.map((a) => `Adegan ${a.no}: ${ai.hasil[a.no] && ai.hasil[a.no].diterima ? 'klip AI lolos' : 'slideshow (' + ((ai.hasil[a.no] || {}).alasan || '-') + ')'}`).join('; ') });
    }
    if (mrk) butir.push({ nama: 'Merek toko diterapkan', lolos: true, detail: merekLib.ringkas(mrk) });
    if (rencanaSin) {
      const ragam = [...new Set(sb.adegan.slice(1).map(transisiDari))];
      butir.push({ nama: 'Efek sinematik', lolos: true, detail: `Grading "${sb.gaya}", ${ragam.length} jenis transisi (${ragam.join(', ')}), ${rencanaSin.kilau.length} kilau cahaya, ${rencanaSin.kilap.length} kilap produk, teks pop, zoom hentak, bar progres` });
    }
    if (p.brief.stiker) {
      const pr = efek.persenDiskon(p.brief.produk);
      butir.push(p.brief.stiker === 'diskon'
        ? { nama: 'Stiker promo sesuai data', lolos: !!stikerTeks, detail: pr ? `"${stikerTeks.join(' ')}" dihitung dari harga ${masKreasi.rupiah(p.brief.produk.harga_awal)} → ${masKreasi.rupiah(p.brief.produk.harga)}` : 'Harga tidak menunjukkan diskon' }
        : { nama: 'Stiker promo sesuai data', lolos: true, detail: `"${stikerTeks.join(' ')}" dipilih penjual — pastikan benar` });
    }
    await jeda(500);
    const lolos = butir.every((b) => b.lolos);
    selesai(tg.akhir, lolos ? 'Semua butir lolos' : 'Ada butir yang perlu diperhatikan');
    kantor.santai('pak-nilai');
    lacak('akhir', 1);

    p = db.get('proyek', id);
    simpan(id, {
      status: 'menunggu_review',
      progres: 100,
      pesan: 'Video siap — tinjau lalu setujui untuk mengunduh',
      hasil: {
        video: rel(videoOut), srt: rel(path.join(hasilDir, 'video.srt')), poster: rel(path.join(hasilDir, 'poster.jpg')), caption, hashtag,
        durasi: info.durasi, lebar: info.lebar, tinggi: info.tinggi, label_ai: labelAi, demo, klip_ai_dipakai: aiDipakai,
        musik: lagu ? { judul: lagu.judul, lisensi: lagu.lisensi } : null, suara: { penyedia: vo.penyedia, demo: vo.demo },
        cek: { lolos, butir }, selesai: db.now(),
      },
    });
    kantor.catat({ agen: 'kak-potong', aksi: 'render_video', proyek_id: id, detail: `${info.lebar}x${info.tinggi}, ${info.durasi.toFixed(1)} dtk, ${aiDipakai} klip AI`, contoh: demo });
    memori.tulis('kak-potong', id, `Video selesai (${sb.durasi} dtk, gaya ${sb.gaya}, ${aiDipakai} klip AI).`);
    kantor.tunggu('mas-kreasi', 'Menunggu persetujuan hasil...', { proyek: id, aksi: 'lihat_layar' });
    kantor.santai('kak-potong');
    return db.get('proyek', id);
  } catch (e) {
    for (const t of Object.values(tg)) {
      if (!t) continue;
      const cur = db.get('tugas', t.id);
      if (cur && (cur.status === 'berjalan' || cur.status === 'antre')) kantor.ubahTugas(t.id, { status: cur.id === (tugasAktif && tugasAktif.id) ? 'gagal' : 'dibatalkan', pesan: cur.id === (tugasAktif && tugasAktif.id) ? e.message : '' });
    }
    simpan(id, { status: 'gagal', galat: e.message, pesan: 'Produksi gagal — klik "Coba lagi"' });
    kantor.catat({ agen: 'kak-alur', aksi: 'gagal', proyek_id: id, detail: e.message });
    for (const a of Object.keys(kantor.RUANG_ASAL)) if (kantor.status[a].proyek === id) kantor.santai(a);
    throw e;
  }
}

function setujuiHasil(id) {
  const p = db.get('proyek', id);
  if (p.status !== 'menunggu_review') throw new GalatPengguna('Hasil belum siap ditinjau');
  simpan(id, { status: 'disetujui', pesan: 'Disetujui — siap diunduh (tidak ada posting otomatis)', persetujuan: { ...(p.persetujuan || {}), hasil: { waktu: db.now() } } });
  kantor.catat({ agen: 'kak-alur', aksi: 'persetujuan_hasil', proyek_id: id, detail: 'Pengguna menyetujui hasil; unduhan dibuka', contoh: !!p.contoh });
  if (kantor.status['mas-kreasi'].proyek === id) kantor.santai('mas-kreasi');
  return db.get('proyek', id);
}

module.exports = { susunStoryboard, ubahStoryboard, setujuiStoryboard, setujuiBiaya, tolakBiaya, mulaiProduksi, produksi, setujuiHasil, estimasi, cekStoryboard, GalatPengguna, briefLengkap };
