// Pembuatan klip AI generatif secara asinkron: kirim ke penyedia → polling/webhook →
// unduh → evaluasi kemiripan (Teguh Wibowo) → terima, buat ulang (maks 2×), atau kembali ke slideshow.
const fs = require('fs');
const path = require('path');
const db = require('../db');
const kantor = require('../kantor');
const { buatPenyedia } = require('../providers/video');
const pakNilai = require('../agents/pakNilai');
const { AI_CLIP_MIN, AI_CLIP_MAX, AI_MAX_REGENERATE, videoConfig } = require('../config');
const { tidur, simpan } = require('./umum');

// ---- Webhook: penunggu yang aktif, dibangunkan saat penyedia mengirim hasil ----
const penunggu = new Set();

function terimaWebhook(body) {
  const penyedia = buatPenyedia();
  const hasil = penyedia.parseWebhook(body);
  if (!hasil) return false;
  for (const w of penunggu) {
    if (hasil.cocok(w.ref)) {
      w.hasil = hasil;
      w.bangun();
      return true;
    }
  }
  return false;
}

async function tungguHasil(penyedia, ref, { onProgress, intervalMs, timeoutMs }) {
  const w = { ref, hasil: null, bangun: () => {} };
  penunggu.add(w);
  const mulai = Date.now();
  try {
    for (;;) {
      let s = w.hasil;
      if (!s) {
        try {
          s = await penyedia.cekStatus(ref);
        } catch (e) {
          s = { status: 'berjalan', progres: 0, galatSementara: e.message };
        }
      }
      if (s.status === 'berhasil' || s.status === 'gagal') return s;
      if (onProgress) onProgress(s.progres || 0, s.status);
      if (Date.now() - mulai > timeoutMs) return { status: 'gagal', galat: `Melebihi batas waktu ${Math.round(timeoutMs / 1000)} detik` };
      await new Promise((r) => {
        const t = setTimeout(r, intervalMs);
        w.bangun = () => { clearTimeout(t); r(); };
      });
    }
  } finally {
    penunggu.delete(w);
  }
}

function webhookUrl(cfg) {
  if (!cfg.webhookBaseUrl) return null;
  const rahasia = process.env.VIDEO_WEBHOOK_SECRET;
  return `${cfg.webhookBaseUrl.replace(/\/$/, '')}/api/webhook/video${rahasia ? `?secret=${encodeURIComponent(rahasia)}` : ''}`;
}

/**
 * generate_klip_ai(foto_awal, prompt, detik) untuk satu adegan, dengan kendali anggaran.
 * ctx: {anggaran, terpakai, berhenti, penyedia, proyekId, kerjaDir, tugasId}
 */
async function buatKlipAdegan(a, bingkai, ctx) {
  const { penyedia, proyekId } = ctx;
  const info = penyedia.info();
  const cfg = penyedia.cfg;
  const detik = penyedia.durasiTagihan(Math.min(AI_CLIP_MAX, Math.max(AI_CLIP_MIN, a.durasi)));
  const biaya = +(detik * info.hargaPerDetik).toFixed(4);
  const rekam = (fn) => {
    const p = db.get('proyek', proyekId);
    const k = (p.klip_ai = p.klip_ai || {})[a.no] || { adegan: a.no, percobaan: [], status: 'antre' };
    fn(k);
    p.klip_ai[a.no] = k;
    simpan(proyekId, { klip_ai: p.klip_ai });
  };
  const etika = pakNilai.periksaEtikaPrompt(a.prompt_klip.prompt);
  if (!etika.lolos) {
    rekam((k) => { k.status = 'slideshow'; k.alasan = etika.masalah.join('; '); });
    return { diterima: false, alasan: etika.masalah.join('; ') };
  }
  for (let ke = 1; ke <= 1 + AI_MAX_REGENERATE; ke++) {
    if (ctx.berhenti) break;
    if (ctx.terpakai + biaya > ctx.anggaran + 1e-9) {
      ctx.berhenti = true;
      kantor.catat({ agen: 'kak-potong', aksi: 'anggaran_terlampaui', proyek_id: proyekId, detail: `Adegan ${a.no}: butuh ${biaya} ${info.mataUang}, terpakai ${ctx.terpakai.toFixed(4)} dari anggaran ${ctx.anggaran}. Pembuatan klip AI dihentikan otomatis.`, mata_uang: info.mataUang, contoh: penyedia.demo });
      kantor.kerja('mas-kreasi', 'Anggaran tercapai, beralih ke slideshow...', 'lihat_layar', { proyek: proyekId });
      break;
    }
    ctx.terpakai = +(ctx.terpakai + biaya).toFixed(4);
    kantor.kerja('kak-potong', `Mengirim klip AI adegan ${a.no} (percobaan ${ke})...`, 'klip_ai', { proyek: proyekId, adegan: a.no });
    kantor.ubahTugas(ctx.tugasId, { status: 'berjalan', pesan: `Adegan ${a.no}: percobaan ${ke}` });
    let ref;
    try {
      ({ ref } = await penyedia.kirim({ gambarPath: bingkai, prompt: a.prompt_klip.prompt, negatif: a.prompt_klip.negatif, detik, webhookUrl: webhookUrl(cfg) }));
    } catch (e) {
      // Pengiriman gagal = tidak ditagih.
      ctx.terpakai = +(ctx.terpakai - biaya).toFixed(4);
      rekam((k) => { k.percobaan.push({ ke, status: 'gagal', galat: e.message, biaya: 0 }); });
      continue;
    }
    kantor.catat({ agen: 'kak-potong', aksi: 'generate_klip_ai', proyek_id: proyekId, detail: `Adegan ${a.no}, percobaan ${ke}, ${info.penyedia}/${info.model}`, biaya, mata_uang: info.mataUang, satuan: 'detik', jumlah: detik, contoh: penyedia.demo });
    simpan(proyekId, { biaya_terpakai: ctx.terpakai });
    rekam((k) => { k.status = 'berjalan'; k.percobaan.push({ ke, ref, status: 'berjalan', biaya, detik }); });

    const intervalMs = penyedia.demo ? Math.min(cfg.pollIntervalMs, 700) : cfg.pollIntervalMs;
    const s = await tungguHasil(penyedia, ref, {
      intervalMs,
      timeoutMs: cfg.timeoutMs,
      onProgress: (pr) => {
        ctx.progres(a.no, pr * 0.85);
        kantor.kerja('kak-potong', `Klip AI adegan ${a.no}: ${Math.round(pr * 100)}%...`, 'klip_ai', { proyek: proyekId, adegan: a.no });
      },
    });
    if (s.status !== 'berhasil') {
      rekam((k) => { const c = k.percobaan[k.percobaan.length - 1]; c.status = 'gagal'; c.galat = s.galat; });
      continue;
    }
    const file = path.join(ctx.kerjaDir, `ai_${a.no}_${ke}.mp4`);
    await penyedia.unduh(s.urlHasil, file);
    kantor.kerja('pak-nilai', `Memeriksa klip AI adegan ${a.no}...`, 'periksa', { proyek: proyekId, adegan: a.no });
    const ev = await pakNilai.periksaKemiripanKlip(bingkai, file);
    kantor.catat({ agen: 'pak-nilai', aksi: 'periksa_kemiripan_klip', proyek_id: proyekId, detail: `Adegan ${a.no} percobaan ${ke}: ${ev.lolos ? 'LOLOS' : 'DITOLAK — ' + ev.alasan.join('; ')}`, contoh: penyedia.demo });
    rekam((k) => {
      const c = k.percobaan[k.percobaan.length - 1];
      c.status = ev.lolos ? 'diterima' : 'ditolak';
      c.skor = ev.skor;
      c.alasan = ev.alasan;
      c.file = path.basename(file);
      if (ev.lolos) { k.status = 'diterima'; k.file = path.basename(file); k.demo = penyedia.demo; }
    });
    ctx.progres(a.no, 1);
    if (ev.lolos) return { diterima: true, file, demo: penyedia.demo };
    kantor.kerja('pak-nilai', `Klip adegan ${a.no} mengubah produk, minta buat ulang`, 'periksa', { proyek: proyekId });
  }
  const alasan = ctx.berhenti ? 'Anggaran proyek tercapai — dihentikan otomatis' : `Tidak ada klip yang lolos setelah ${1 + AI_MAX_REGENERATE} percobaan`;
  rekam((k) => { k.status = 'slideshow'; k.alasan = alasan; });
  ctx.progres(a.no, 1);
  return { diterima: false, alasan };
}

/** Buat semua klip AI pada storyboard; klip yang sudah diterima sebelumnya dipakai ulang (tidak ditagih lagi). */
async function buatSemua({ proyek, adeganAi, bingkai, kerjaDir, tugasId, onProgress }) {
  const penyedia = buatPenyedia(videoConfig());
  const ctx = {
    penyedia,
    proyekId: proyek.id,
    kerjaDir,
    tugasId,
    anggaran: Number(proyek.anggaran) || 0,
    terpakai: Number(proyek.biaya_terpakai) || 0,
    berhenti: false,
    prog: {},
    progres(no, f) {
      this.prog[no] = f;
      const vals = adeganAi.map((a) => this.prog[a.no] || 0);
      onProgress(vals.reduce((x, y) => x + y, 0) / Math.max(1, vals.length));
    },
  };
  const hasil = {};
  await Promise.all(adeganAi.map(async (a) => {
    const lama = (proyek.klip_ai || {})[a.no];
    if (lama && lama.status === 'diterima' && lama.file && fs.existsSync(path.join(kerjaDir, lama.file))) {
      hasil[a.no] = { diterima: true, file: path.join(kerjaDir, lama.file), demo: lama.demo, dipakaiUlang: true };
      ctx.progres(a.no, 1);
      return;
    }
    hasil[a.no] = await buatKlipAdegan(a, bingkai[a.foto], ctx);
  }));
  return { hasil, terpakai: ctx.terpakai, berhenti: ctx.berhenti, penyedia: penyedia.info() };
}

module.exports = { buatSemua, buatKlipAdegan, terimaWebhook, tungguHasil };
