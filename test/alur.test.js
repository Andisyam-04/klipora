// Uji integrasi lewat HTTP: dari foto → storyboard → persetujuan → render 9:16 → persetujuan hasil → unduh,
// klip AI (estimasi, persetujuan & batas biaya, evaluasi kemiripan), template, dan data awal.
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.STUDIO_ENV_FILE = path.join(__dirname, 'tidak-ada.env');
process.env.STUDIO_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-klip-alur-'));
process.env.STUDIO_PACE = '0';
process.env.STUDIO_WAJIB_LOGIN = '0';
for (const k of Object.keys(process.env)) if (/^(VIDEO_|TTS_|DEMO_)/.test(k)) delete process.env[k];
process.env.DEMO_VIDEO_DELAY_MS = '200';
process.env.VIDEO_POLL_INTERVAL_MS = '200';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { mulai } = require('../server');

const BATAS = 300000;
const ASET = path.join(__dirname, '..', 'assets', 'contoh');
let server;
let B;

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
async function j(method, url, body) {
  const r = await fetch(B + url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, b: await r.json().catch(() => null) };
}
async function tunggu(id, status, maks = BATAS - 10000) {
  const t0 = Date.now();
  let p;
  while (Date.now() - t0 < maks) {
    p = (await j('GET', `/proyek/${id}`)).b;
    if (status.includes(p.status)) return p;
    if (p.status === 'gagal') throw new Error(`proyek gagal: ${p.galat}`);
    await tidur(300);
  }
  throw new Error(`timeout menunggu ${status}: ${p && p.status} ${p && p.pesan}`);
}
async function buatDariFoto(jenis, brief, { anggaran = 2, izin = true } = {}) {
  const fd = new FormData();
  const dir = path.join(ASET, jenis);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jpg'))) fd.append('foto', new Blob([fs.readFileSync(path.join(dir, f))], { type: 'image/jpeg' }), f);
  fd.append('brief', JSON.stringify(brief));
  fd.append('izin_foto', String(izin));
  fd.append('anggaran', String(anggaran));
  const r = await fetch(`${B}/proyek`, { method: 'POST', body: fd });
  return { s: r.status, b: await r.json() };
}
const briefSarung = { tujuan: 'diskon', gaya: 'elegan', durasi: 15, bahasa: 'id', mode: 'ai', produk: { nama: 'Sarung Uji', harga: 299000, harga_awal: 350000, deskripsi: 'Sarung tenun motif kotak.', cara_pesan: 'DM IG' } };

before(async () => {
  server = await mulai(0);
  B = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

test('data awal: 5 basis pengetahuan, 5 contoh storyboard, ≥5 template, tanpa proyek contoh foto', async () => {
  const kb = (await j('GET', '/kb')).b;
  assert.equal(kb.kb.length, 5);
  assert.equal(kb.storyboard_contoh.length, 5);
  assert.ok(kb.template.length >= 5);
  const contoh = (await j('GET', '/proyek')).b.filter((p) => p.contoh && p.jenis === 'foto');
  assert.equal(contoh.length, 0);
  const cfg = (await j('GET', '/config')).b;
  assert.equal(cfg.mode_demo.video, true, 'tanpa API video → mode demo');
  assert.equal(cfg.mode_demo.suara, true, 'tanpa API suara → mode demo');
});

test('foto → video 9:16 15 dtk dengan teks, voice-over, subtitle, musik; persetujuan manusia wajib', { timeout: BATAS }, async () => {
  const tanpaIzin = await buatDariFoto('kue', { tujuan: 'promo', durasi: 15, produk: { nama: 'X' } }, { izin: false });
  assert.equal(tanpaIzin.s, 400, 'foto tanpa izin ditolak');

  const r = await buatDariFoto('kue', { tujuan: 'promo', gaya: 'energik', durasi: 15, bahasa: 'id', mode: 'slideshow', produk: { nama: 'Klepon Uji', harga: 20000, deskripsi: 'Klepon isi gula merah.', keunggulan: ['Dibuat setiap pagi'], cara_pesan: 'WA 0812' } });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  const id = r.b.id;
  let p = await tunggu(id, ['menunggu_storyboard']);
  assert.equal(p.cek_storyboard.lolos, true);
  const teksAsli = p.storyboard.adegan[0].teks_layar;

  // Klaim yang tidak ada di data ditolak; storyboard tidak bisa disetujui.
  p = (await j('PUT', `/proyek/${id}/storyboard`, { adegan: [{ no: 1, teks_layar: 'Klepon organik terbaik' }] })).b;
  assert.equal(p.cek_storyboard.lolos, false);
  assert.equal((await j('POST', `/proyek/${id}/storyboard/setujui`)).s, 400);
  p = (await j('PUT', `/proyek/${id}/storyboard`, { adegan: [{ no: 1, teks_layar: teksAsli }] })).b;
  assert.equal(p.cek_storyboard.lolos, true);

  assert.equal((await fetch(`${B}/proyek/${id}/unduh/video`)).status, 403, 'belum ada unduhan sebelum disetujui');
  assert.equal((await j('POST', `/proyek/${id}/storyboard/setujui`)).b.status, 'produksi', 'mode slideshow langsung produksi tanpa biaya');
  p = await tunggu(id, ['menunggu_review']);
  const h = p.hasil;
  assert.equal(h.lebar, 720);
  assert.equal(h.tinggi, 1280);
  assert.ok(Math.abs(h.durasi - 15) < 0.5, `durasi ${h.durasi}`);
  assert.equal(h.label_ai, false);
  assert.ok(h.musik && h.musik.lisensi, 'musik berlisensi');
  assert.equal(h.cek.lolos, true, JSON.stringify(h.cek.butir.filter((b) => !b.lolos)));
  assert.ok(h.hashtag.length > 0 && h.caption.includes('Klepon Uji'));

  assert.equal((await fetch(`${B}/proyek/${id}/unduh/video`)).status, 403, 'hasil harus disetujui dulu');
  assert.equal((await j('POST', `/proyek/${id}/hasil/setujui`)).b.status, 'disetujui');
  const video = await fetch(`${B}/proyek/${id}/unduh/video`);
  assert.equal(video.status, 200);
  assert.ok((await video.arrayBuffer()).byteLength > 50000);
  const srt = await (await fetch(`${B}/proyek/${id}/unduh/srt`)).text();
  assert.match(srt, /00:00:0\d,\d{3} --> /);
});

test('klip AI: estimasi biaya, tolak bila melebihi anggaran, lalu digabung dengan label AI', { timeout: BATAS }, async () => {
  const r = await buatDariFoto('sarung', briefSarung);
  const id = r.b.id;
  let p = await tunggu(id, ['menunggu_storyboard']);
  assert.ok(p.storyboard.adegan.some((a) => a.ai));
  p = (await j('POST', `/proyek/${id}/storyboard/setujui`)).b;
  assert.equal(p.status, 'menunggu_biaya', 'klip AI tidak dibuat sebelum biaya disetujui');
  assert.equal(Object.keys(p.klip_ai || {}).length, 0);
  const est = (await j('GET', `/proyek/${id}/estimasi`)).b;
  assert.ok(est.total > 0);
  assert.equal(est.total, +(est.total_detik * est.harga_per_detik).toFixed(4));

  const kecil = await j('POST', `/proyek/${id}/biaya/setujui`, { anggaran: est.total / 10 });
  assert.equal(kecil.s, 400);
  assert.match(kecil.b.galat, /melebihi/);
  assert.equal((await j('POST', `/proyek/${id}/biaya/setujui`, { anggaran: 5 })).b.status, 'produksi');
  p = await tunggu(id, ['menunggu_review']);
  assert.ok(p.hasil.klip_ai_dipakai >= 1);
  assert.equal(p.hasil.label_ai, true, 'label "Dibuat dengan bantuan AI"');
  assert.ok(p.biaya_terpakai > 0 && p.biaya_terpakai <= 5);
  assert.equal(p.hasil.lebar * 16, p.hasil.tinggi * 9);
});

test('klip AI yang mengubah produk ditolak, dibuat ulang maks 2×, lalu kembali ke slideshow', { timeout: BATAS }, async () => {
  process.env.DEMO_VIDEO_DRIFT = '1';
  try {
    const id = (await buatDariFoto('sarung', briefSarung)).b.id;
    await tunggu(id, ['menunggu_storyboard']);
    await j('POST', `/proyek/${id}/storyboard/setujui`);
    await j('POST', `/proyek/${id}/biaya/setujui`, { anggaran: 5 });
    const p = await tunggu(id, ['menunggu_review']);
    const klip = Object.values(p.klip_ai);
    assert.ok(klip.length >= 1);
    for (const k of klip) {
      assert.equal(k.status, 'slideshow');
      assert.equal(k.percobaan.length, 3);
      assert.ok(k.percobaan.every((x) => x.status === 'ditolak' && x.alasan.length > 0));
    }
    assert.equal(p.hasil.klip_ai_dipakai, 0);
    assert.equal(p.hasil.label_ai, false);
  } finally {
    delete process.env.DEMO_VIDEO_DRIFT;
  }
});

test('anggaran tercapai saat produksi → klip AI dihentikan otomatis', { timeout: BATAS }, async () => {
  process.env.DEMO_VIDEO_DRIFT = '1';
  try {
    const id = (await buatDariFoto('sarung', briefSarung)).b.id;
    await tunggu(id, ['menunggu_storyboard']);
    await j('POST', `/proyek/${id}/storyboard/setujui`);
    const est = (await j('GET', `/proyek/${id}/estimasi`)).b;
    assert.equal((await j('POST', `/proyek/${id}/biaya/setujui`, { anggaran: est.total })).s, 200);
    const p = await tunggu(id, ['menunggu_review']);
    assert.ok(p.biaya_terpakai <= est.total + 1e-9, `${p.biaya_terpakai} > ${est.total}`);
    const k = Object.values(p.klip_ai)[0];
    assert.equal(k.percobaan.length, 1, 'tidak ada buat ulang di luar anggaran');
    assert.match(k.alasan, /Anggaran/);
  } finally {
    delete process.env.DEMO_VIDEO_DRIFT;
  }
});

test('template diskon diisi data lalu dirender 9:16', { timeout: BATAS }, async () => {
  const kurang = await j('POST', '/template', { jenis: 'promo', data: { nama: 'Kopi' } });
  assert.equal(kurang.s, 400, 'field wajib');
  const r = await j('POST', '/template', { jenis: 'diskon', data: { nama: 'Kopi Uji', harga_awal: '50000', harga: '40000', periode_promo: '1–7 Mei', cara_pesan: 'WA 0812' } });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  const p = await tunggu(r.b.id, ['menunggu_review']);
  assert.equal(p.hasil.lebar * 16, p.hasil.tinggi * 9);
  assert.ok(p.hasil.durasi > 5);
  const sin = p.hasil.cek.butir.find((b) => b.nama === 'Efek sinematik');
  assert.ok(sin && /kilau cahaya/.test(sin.detail) && /teks pop/.test(sin.detail), JSON.stringify(p.hasil.cek.butir));
  const polos = await j('POST', '/template', { jenis: 'promo', data: { nama: 'Kopi Polos', cara_pesan: 'WA 0812' }, sinematik: false });
  assert.equal(polos.b.template.sinematik, false);
  const p2 = await tunggu(polos.b.id, ['menunggu_review']);
  assert.ok(!p2.hasil.cek.butir.some((b) => b.nama === 'Efek sinematik'), 'sinematik:false → tanpa efek');
});

test('hapus banyak: proyek selesai dihapus beserta berkasnya, yang sedang diproses/tidak ada dilewati', { timeout: BATAS }, async () => {
  assert.equal((await j('POST', '/proyek/hapus-banyak', { ids: [] })).s, 400);
  assert.equal((await j('POST', '/proyek/hapus-banyak', { ids: 'abc' })).s, 400);
  const a = (await j('POST', '/template', { jenis: 'promo', data: { nama: 'Hapus A', cara_pesan: 'WA 0812' }, sinematik: false })).b;
  const b = (await j('POST', '/template', { jenis: 'promo', data: { nama: 'Hapus B', cara_pesan: 'WA 0812' }, sinematik: false })).b;
  await tunggu(a.id, ['menunggu_review']);
  await j('POST', `/proyek/${a.id}/hasil/setujui`);
  await tunggu(b.id, ['menunggu_review']);
  const folder = path.join(process.env.STUDIO_DATA_DIR, 'proyek', a.id);
  assert.ok(fs.existsSync(folder));
  const r = await j('POST', '/proyek/hapus-banyak', { ids: [a.id, b.id, a.id, 'tidak-ada'] });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  assert.deepEqual(r.b.dihapus.sort(), [a.id, b.id].sort());
  assert.equal(r.b.dilewati, 1);
  assert.equal((await j('GET', `/proyek/${a.id}`)).s, 404);
  assert.equal((await j('GET', `/proyek/${b.id}`)).s, 404);
  assert.ok(!fs.existsSync(folder), 'berkas proyek ikut dihapus');
});

test('merek toko: logo, warna khas, dan font diterapkan ke video; data tidak valid ditolak', { timeout: BATAS }, async () => {
  assert.equal((await j('PUT', '/merek', { warna: 'merah' })).s, 400, 'warna harus hex');
  assert.equal((await j('PUT', '/merek', { font: 'comic-sans' })).s, 400, 'font di luar daftar OFL ditolak');

  const sharp = require('sharp');
  const png = await sharp({ create: { width: 200, height: 100, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer();
  const unggah = async (izin) => {
    const fd = new FormData();
    fd.append('logo', new Blob([png], { type: 'image/png' }), 'logo.png');
    fd.append('izin', String(izin));
    const r = await fetch(`${B}/merek/logo`, { method: 'POST', body: fd });
    return { s: r.status, b: await r.json() };
  };
  assert.equal((await unggah(false)).s, 400, 'logo wajib dinyatakan milik toko');
  assert.equal((await unggah(true)).b.ada_logo, true);
  const m = (await j('PUT', '/merek', { aktif: true, nama_toko: 'Toko Uji', warna: '#1D3557', font: 'anton', posisi: 'kanan-bawah', ukuran: 'sedang', opasitas: 1 })).b;
  assert.equal(m.font, 'anton');
  assert.ok(m.palet && m.palet.latar.length === 2);

  const data = { nama: 'Kopi Merek', harga_awal: '50000', harga: '40000' };
  const tanpa = await j('POST', '/template', { jenis: 'diskon', data, pakai_merek: false });
  assert.equal(tanpa.b.merek, null, 'pakai_merek=false → tanpa merek');
  const r = await j('POST', '/template', { jenis: 'diskon', data });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  assert.equal(r.b.merek.font, 'anton');
  // Mengubah merek setelah proyek dibuat tidak mengubah snapshot proyek.
  await j('PUT', '/merek', { font: 'poppins' });
  const p = await tunggu(r.b.id, ['menunggu_review']);
  assert.equal(p.hasil.lebar * 16, p.hasil.tinggi * 9);
  const butir = p.hasil.cek.butir.find((b) => b.nama === 'Merek toko diterapkan');
  assert.ok(butir && /Anton/.test(butir.detail), JSON.stringify(p.hasil.cek.butir));

  // Logo merah 116×58 di kanan-bawah (720×1280, margin 64): pusatnya ±(598, 1145) → poster ½ ukuran.
  const poster = Buffer.from(await (await fetch(`${B}/proyek/${p.id}/poster`)).arrayBuffer());
  const { data: px, info } = await sharp(poster).raw().toBuffer({ resolveWithObject: true });
  const warna = (x, y) => { const i = (y * info.width + x) * info.channels; return [px[i], px[i + 1], px[i + 2]]; };
  const [rr, gg, bb] = warna(299, 572);
  assert.ok(rr > 180 && gg < 90 && bb < 90, `piksel logo ${rr},${gg},${bb}`);
  const [r2, g2, b2] = warna(60, 572);
  assert.ok(!(r2 > 180 && g2 < 90 && b2 < 90), 'logo tidak di kiri');
});

test('potong klip: video mentah → 9:16 dengan efek sinematik', { timeout: BATAS }, async () => {
  const ff = require('../src/ffmpeg');
  const src = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'potong-')), 'src.mp4');
  await ff.run(['-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=4', '-f', 'lavfi', '-i', 'sine=d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', src]);
  const fd = new FormData();
  fd.append('video', new Blob([fs.readFileSync(src)], { type: 'video/mp4' }), 'src.mp4');
  for (const [k, v] of Object.entries({ mulai: '0', durasi: '3', transkrip: 'Halo uji potong', izin: 'true', subtitle_gaya: 'karaoke' })) fd.append(k, v);
  const r = await fetch(`${B}/potong`, { method: 'POST', body: fd });
  const b = await r.json();
  assert.equal(r.status, 200, JSON.stringify(b));
  assert.equal(b.potong.sinematik, true);
  const p = await tunggu(b.id, ['menunggu_review']);
  assert.equal(p.hasil.lebar * 16, p.hasil.tinggi * 9);
  assert.ok(Math.abs(p.hasil.durasi - 3) < 0.2, String(p.hasil.durasi));
  const sin = p.hasil.cek.butir.find((x) => x.nama === 'Efek sinematik');
  assert.ok(sin && /zoom hentak/.test(sin.detail), JSON.stringify(p.hasil.cek.butir));
});

test('efek: stiker diskon dihitung dari harga dan ditolak tanpa diskon', async () => {
  const efek = require('../src/efek');
  assert.equal(efek.persenDiskon({ harga: 299000, harga_awal: 350000 }), 14, 'dibulatkan ke bawah');
  assert.equal(efek.persenDiskon({ harga: 20000 }), null);
  assert.equal(efek.persenDiskon({ harga: 50000, harga_awal: 40000 }), null);
  assert.deepEqual(efek.teksStiker('diskon', { harga: 299000, harga_awal: 350000 }, 'en'), ['SAVE', '14%']);
  assert.equal(efek.teksStiker('diskon', { harga: 20000 }, 'id'), null);
  const r = await buatDariFoto('kue', { tujuan: 'promo', durasi: 15, stiker: 'diskon', produk: { nama: 'Klepon', harga: 20000 } });
  assert.equal(r.s, 400);
  assert.match(r.b.galat, /Stiker diskon/);
});

test('video foto bermerek: intro/outro, subtitle karaoke, dan stiker tidak mengubah durasi', { timeout: BATAS }, async () => {
  const m = (await j('PUT', '/merek', { aktif: true, intro: true, outro: true })).b;
  assert.equal(m.intro, true);
  assert.equal(m.outro, true);
  const r = await buatDariFoto('sarung', { ...briefSarung, mode: 'slideshow', stiker: 'diskon' });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  let p = await tunggu(r.b.id, ['menunggu_storyboard']);
  assert.equal(p.brief.subtitle_gaya, 'karaoke', 'karaoke jadi bawaan');
  assert.equal(p.brief.stiker, 'diskon');
  assert.equal(p.merek.intro, true);
  await j('POST', `/proyek/${p.id}/storyboard/setujui`);
  p = await tunggu(p.id, ['menunggu_review']);
  assert.ok(Math.abs(p.hasil.durasi - 15) < 0.5, `durasi ${p.hasil.durasi}`);
  const stiker = p.hasil.cek.butir.find((b) => b.nama === 'Stiker promo sesuai data');
  assert.ok(stiker && stiker.lolos && /14%/.test(stiker.detail), JSON.stringify(p.hasil.cek.butir));
  const sin = p.hasil.cek.butir.find((b) => b.nama === 'Efek sinematik');
  assert.ok(sin && /kilap produk/.test(sin.detail), 'efek sinematik aktif bawaan');
});
