// Tes sumber video dari link YouTube. Memakai yt-dlp tiruan (test/fake-ytdlp.js), jadi tidak butuh internet.
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.STUDIO_ENV_FILE = path.join(__dirname, 'tidak-ada.env');
process.env.STUDIO_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-klip-yt-'));
process.env.STUDIO_PACE = '0';
process.env.STUDIO_WAJIB_LOGIN = '0';
process.env.YTDLP_PATH = path.join(__dirname, 'fake-ytdlp.js');
process.env.FAKE_YTDLP_LOG = path.join(process.env.STUDIO_DATA_DIR, 'ytdlp-args.log');

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const yt = require('../src/youtube');
const { mulai } = require('../server');

const BATAS = 300000;
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
let server;
let B;
async function j(method, url, body) {
  const r = await fetch(B + url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, b: await r.json().catch(() => null) };
}

before(async () => {
  server = await mulai(0);
  B = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

test('link YouTube: watch, youtu.be, shorts diterima; selain itu ditolak', () => {
  const id = 'dQw4w9WgXcQ';
  const kanonik = `https://www.youtube.com/watch?v=${id}`;
  for (const u of [`https://www.youtube.com/watch?v=${id}&t=10s`, `youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=abc`, `https://m.youtube.com/watch?v=${id}`, `https://www.youtube.com/shorts/${id}`]) {
    assert.equal(yt.normalisasiUrl(u).url, kanonik, u);
  }
  for (const u of ['', 'bukan link', `https://evil.com/watch?v=${id}`, `https://youtube.com.evil.com/watch?v=${id}`, 'https://www.youtube.com/playlist?list=PL123',
    `https://www.youtube.com/watch?v=--exec=calc`, `https://www.youtube.com/watch?v=${id};rm`, `ftp://youtube.com/watch?v=${id}`, `https://user:pw@youtube.com/watch?v=${id}`]) {
    assert.throws(() => yt.normalisasiUrl(u), /tidak valid/, u);
  }
});

test('waktu: detik dan mm:ss; rentang maks 90 detik dan tidak melewati durasi video', () => {
  assert.equal(yt.uraiWaktu('75'), 75);
  assert.equal(yt.uraiWaktu('1,5'), 1.5);
  assert.equal(yt.uraiWaktu('1:15'), 75);
  assert.equal(yt.uraiWaktu('01:02:03'), 3723);
  assert.ok(Number.isNaN(yt.uraiWaktu('1:75')));
  assert.ok(Number.isNaN(yt.uraiWaktu('abc')));
  assert.deepEqual(yt.validasiRentang('1:00', '0:30', 120), { mulai: 60, durasi: 30 });
  assert.throws(() => yt.validasiRentang(0, 91, 600), /maksimal 90 detik/);
  assert.throws(() => yt.validasiRentang('1:50', 30, 120), /melewati akhir video/);
  assert.throws(() => yt.validasiRentang(130, 10, 120), /melewati akhir video/);
});

test('subtitle VTT: baris bergulir tidak diulang dan dipotong sesuai rentang', () => {
  const vtt = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nsatu<00:00:01.5><c> dua</c>\n\n00:00:02.000 --> 00:00:03.000\nsatu dua\ntiga empat\n\n00:00:09.000 --> 00:00:10.000\nlima\n';
  assert.equal(yt.potongVtt(vtt, 0, 5), 'satu dua\ntiga empat');
  assert.equal(yt.potongVtt(vtt, 8, 5), 'lima');
});

test('pesan galat yt-dlp diterjemahkan ke bahasa Indonesia', () => {
  assert.match(yt.klasifikasiGalat('ERROR: Private video').message, /private/);
  assert.match(yt.klasifikasiGalat('ERROR: Sign in to confirm your age').message, /dibatasi umur/);
  assert.match(yt.klasifikasiGalat('ERROR: not made this video available in your country').message, /dibatasi wilayah/);
  assert.match(yt.klasifikasiGalat('ERROR: Failed to establish a new connection').message, /gagal diunduh/);
});

test('API info: judul, durasi, thumbnail, channel; video private/umur ditolak dengan pesan jelas', async () => {
  const r = await j('POST', '/youtube/info', { url: 'https://youtu.be/AbCdEfGhI_1' });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  assert.equal(r.b.title, 'Video Uji Klipora');
  assert.equal(r.b.duration, 120);
  assert.equal(r.b.channel, 'Channel Uji');
  assert.match(r.b.thumbnail, /^https:\/\/i\.ytimg\.com\//);
  assert.equal((await j('POST', '/youtube/info', { url: 'https://evil.com/x' })).s, 400);
  const priv = await j('POST', '/youtube/info', { url: 'https://www.youtube.com/watch?v=PRIVATEvid1' });
  assert.equal(priv.s, 403);
  assert.match(priv.b.galat, /private/);
  assert.match((await j('POST', '/youtube/info', { url: 'https://www.youtube.com/watch?v=AGEvideo_01' })).b.galat, /dibatasi umur/);
});

test('API subtitle otomatis: dipotong sesuai rentang klip', async () => {
  const r = await j('POST', '/youtube/subtitle', { url: 'https://youtu.be/AbCdEfGhI_1', start: '0:10', duration: 5 });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  assert.equal(r.b.transkrip, 'halo semua\nini kue lapis\nenak sekali');
  assert.equal(r.b.otomatis, true);
});

test('API klip: unduh sebagian → pipeline Potong Klip → 9:16, file sementara dihapus', { timeout: BATAS }, async () => {
  const url = 'https://www.youtube.com/shorts/AbCdEfGhI_1';
  assert.match((await j('POST', '/youtube/clip', { url, start: 10, duration: 3 })).b.galat, /izin/);
  assert.match((await j('POST', '/youtube/clip', { url, start: 0, duration: 95, izin: true })).b.galat, /maksimal 90/);
  assert.match((await j('POST', '/youtube/clip', { url, start: '1:59', duration: 5, izin: true })).b.galat, /melewati akhir/);

  const r = await j('POST', '/youtube/clip', { url, start: '0:10', duration: '3', izin: true, reframe: 'kiri', transkrip: 'Halo dari YouTube', subtitle_gaya: 'karaoke' });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  let s = r.b;
  const t0 = Date.now();
  const tahap = new Set();
  while (!['selesai', 'gagal'].includes(s.tahap) && Date.now() - t0 < BATAS - 10000) {
    tahap.add(s.tahap);
    await tidur(200);
    s = (await j('GET', `/youtube/job/${r.b.id}`)).b;
  }
  assert.equal(s.tahap, 'selesai', JSON.stringify(s));
  assert.equal(s.progres, 100);
  assert.ok(tahap.has('mengunduh'));

  const p = (await j('GET', `/proyek/${s.proyek_id}`)).b;
  assert.equal(p.jenis, 'potong');
  assert.equal(p.status, 'menunggu_review');
  assert.equal(p.potong.reframe, 'kiri');
  assert.equal(p.potong.asal.jenis, 'youtube');
  assert.equal(p.hasil.lebar * 16, p.hasil.tinggi * 9);
  assert.ok(Math.abs(p.hasil.durasi - 3) < 0.25, String(p.hasil.durasi));
  assert.ok(p.hasil.cek.butir.some((x) => x.nama === 'Reframe 9:16'));
  // Pratinjau tersedia, unduhan masih terkunci sampai disetujui.
  assert.equal((await fetch(`${B}/proyek/${p.id}/pratinjau`)).status, 200);
  assert.equal((await fetch(`${B}/proyek/${p.id}/unduh/video`)).status, 403);

  const sisa = fs.readdirSync(path.join(process.env.STUDIO_DATA_DIR, '_unggah')).filter((f) => f.startsWith('yt-'));
  assert.deepEqual(sisa, []);
  const log = fs.readFileSync(process.env.FAKE_YTDLP_LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const unduh = log.find((a) => a.includes('--download-sections'));
  assert.equal(unduh[unduh.length - 2], '--');
  assert.equal(unduh[unduh.length - 1], 'https://www.youtube.com/watch?v=AbCdEfGhI_1');
  assert.equal(unduh[unduh.indexOf('--download-sections') + 1], '*10.00-13.00');
  for (const o of ['--ignore-config', '--no-playlist', '--force-keyframes-at-cuts']) assert.ok(unduh.includes(o), o);
  assert.equal((await j('GET', '/youtube/job/tidak-ada')).s, 404);
});

test('API klip: transkrip kosong → subtitle YouTube diambil otomatis (gaya estetik)', { timeout: BATAS }, async () => {
  const r = await j('POST', '/youtube/clip', { url: 'https://youtu.be/AbCdEfGhI_1', start: '0:10', duration: 3, izin: true, subtitle_gaya: 'estetik' });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  let s = r.b;
  const t0 = Date.now();
  while (!['selesai', 'gagal'].includes(s.tahap) && Date.now() - t0 < BATAS - 10000) {
    await tidur(200);
    s = (await j('GET', `/youtube/job/${r.b.id}`)).b;
  }
  assert.equal(s.tahap, 'selesai', JSON.stringify(s));
  const p = (await j('GET', `/proyek/${s.proyek_id}`)).b;
  assert.ok(p.potong.transkrip.length > 0);
  assert.equal(p.potong.subtitle_gaya, 'estetik');
  assert.ok(p.potong.kata_waktu.length > 0, 'waktu per kata YouTube disimpan');
  assert.match(p.hasil.cek.butir.find((x) => x.nama === 'Subtitle').detail, /gaya estetik, sinkron waktu kata YouTube/);
});

test('API sorotan: pilihkan otomatis beberapa opsi klip (bagian paling sering diputar lebih dulu)', { timeout: BATAS }, async () => {
  const url = 'https://www.youtube.com/watch?v=HEATvideo01';
  const info = (await j('POST', '/youtube/info', { url })).b;
  assert.equal(info.paling_diputar, true);
  assert.ok(!Object.keys(info).some((k) => k.startsWith('_')), 'data internal tidak bocor');
  assert.match((await j('POST', '/youtube/sorotan', { url, duration: 5 })).b.galat, /izin/);

  const r = await j('POST', '/youtube/sorotan', { url, duration: 5, jumlah: 3, izin: true, subtitle_gaya: 'estetik' });
  assert.equal(r.s, 200, JSON.stringify(r.b));
  let s = r.b;
  const t0 = Date.now();
  while (!['selesai', 'gagal'].includes(s.tahap) && Date.now() - t0 < BATAS - 10000) {
    await tidur(300);
    s = (await j('GET', `/youtube/sorotan/${r.b.id}`)).b;
  }
  assert.equal(s.tahap, 'selesai', JSON.stringify(s));
  assert.deepEqual(s.sumber_analisis, ['paling_diputar', 'subtitle']);
  assert.equal(s.klip.length, 3);
  assert.ok(s.klip[0].mulai >= 60 && s.klip[0].mulai + s.klip[0].durasi <= 70, `opsi 1 di puncak: ${s.klip[0].mulai}`);
  assert.ok(s.klip[0].alasan.includes('Paling sering diputar ulang penonton'));
  const urut = s.klip.map((k) => [k.mulai, k.mulai + k.durasi]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < urut.length; i++) assert.ok(urut[i][0] >= urut[i - 1][1], 'opsi tidak tumpang tindih');
  for (const k of s.klip) {
    assert.equal(k.tahap, 'selesai', JSON.stringify(k));
    const p = (await j('GET', `/proyek/${k.proyek_id}`)).b;
    assert.equal(p.status, 'menunggu_review');
    assert.equal(p.potong.asal.mulai, k.mulai);
    assert.match(p.judul || p.nama || '', new RegExp(`Opsi ${k.no}$`));
    assert.ok(Math.abs(p.hasil.durasi - 5) < 0.25, String(p.hasil.durasi));
  }
  assert.equal((await j('GET', `/youtube/job/${r.b.id}`)).s, 404);
  assert.equal((await j('GET', '/youtube/sorotan/tidak-ada')).s, 404);
  const sisa = fs.readdirSync(path.join(process.env.STUDIO_DATA_DIR, '_unggah')).filter((f) => f.startsWith('yt-'));
  assert.deepEqual(sisa, []);
});

test('reframe 16:9: geser crop kiri/tengah/kanan, blur-background, default tetap seperti semula', () => {
  const { filterReframe } = require('../src/agents/kakPotong');
  assert.match(filterReframe(16 / 9, 'kiri'), /crop=\d+:\d+:0:/);
  assert.match(filterReframe(16 / 9, 'kanan'), /crop=\d+:\d+:iw-ow:/);
  assert.match(filterReframe(16 / 9, 'tengah'), /\(iw-ow\)\/2/);
  assert.match(filterReframe(9 / 16, 'blur'), /boxblur/);
  // Tanpa pilihan reframe: perilaku lama (video lebar → blur, video tegak → crop).
  assert.match(filterReframe(16 / 9, null), /boxblur/);
  assert.doesNotMatch(filterReframe(9 / 16, null), /boxblur/);
});

test('pembatas laju menolak permintaan berlebih dengan 429', () => {
  const batas = yt.pembatasLaju({ jendelaMs: 60000, maks: 2, nama: 'uji' });
  const hasil = [];
  const res = { set() {}, status(c) { hasil.push(c); return { json() {} }; } };
  for (let i = 0; i < 3; i++) batas({ ip: '1.2.3.4' }, res, () => hasil.push(200));
  assert.deepEqual(hasil, [200, 200, 429]);
});
