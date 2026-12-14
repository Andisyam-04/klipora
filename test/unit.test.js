// Uji unit: storyboard, pemeriksaan klaim & etika, estimasi biaya, dan penggantian penyedia via konfigurasi.
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.STUDIO_ENV_FILE = path.join(__dirname, 'tidak-ada.env');
process.env.STUDIO_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-klip-unit-'));
process.env.STUDIO_PACE = '0';
for (const k of Object.keys(process.env)) if (/^(VIDEO_|TTS_)/.test(k)) delete process.env[k];

const test = require('node:test');
const assert = require('node:assert/strict');
const masKreasi = require('../src/agents/masKreasi');
const pakNilai = require('../src/agents/pakNilai');
const { buatPenyedia } = require('../src/providers/video');
const { buatTts, kataUcap } = require('../src/providers/tts');
const { videoConfig, ttsConfig } = require('../src/config');
const templates = require('../src/templates');

const produk = {
  nama: 'Klepon Bu Sari',
  deskripsi: 'Klepon kenyal berisi gula merah cair.',
  harga: 25000,
  keunggulan: ['Dibuat setiap pagi'],
  bahan: ['tepung ketan', 'gula merah'],
  cara_pesan: 'WA 0812-0000-0000',
};
const foto = (n) => Array.from({ length: n }, (_, i) => ({ id: `f${i + 1}`, izin: true }));
const brief = (lain = {}) => ({ tujuan: 'promo', gaya: 'hangat', bahasa: 'id', mode: 'slideshow', produk, foto: foto(4), ...lain });

test('storyboard: total durasi sesuai target (15/30/45) dan hook di awal', () => {
  for (const durasi of [15, 30, 45]) {
    const sb = masKreasi.buatStoryboard(brief(), durasi);
    const akhir = sb.adegan[sb.adegan.length - 1];
    assert.ok(Math.abs(akhir.mulai + akhir.durasi - durasi) < 0.05, `durasi ${durasi}: ${akhir.mulai + akhir.durasi}`);
    assert.equal(sb.adegan[0].peran, 'hook');
    assert.ok(sb.adegan.every((a) => a.foto >= 0 && a.foto < 4));
  }
});

test('storyboard: efek sinematik memberi transisi bervariasi; bisa dimatikan', () => {
  const sb = masKreasi.buatStoryboard(brief({ gaya: 'energik' }), 30);
  const ragam = sb.adegan.slice(1).map((a) => a.transisi);
  assert.equal(sb.adegan[0].transisi, null);
  assert.ok(new Set(ragam).size >= 3, ragam.join(','));
  assert.ok(ragam.every((t) => masKreasi.GAYA.energik.ragam.includes(t)));
  assert.equal(masKreasi.buatShotList(sb)[1].transisi_masuk, `${ragam[0]} ${sb.T}s`);
  const polos = masKreasi.buatStoryboard(brief({ gaya: 'energik', sinematik: false }), 30);
  assert.ok(polos.adegan.every((a) => !a.transisi));
  assert.ok(masKreasi.buatShotList(polos).slice(1).every((s) => s.transisi_masuk.startsWith('smoothleft ')));
  // Storyboard lama (tanpa field sinematik/transisi) tetap mendapat ragam saat dirender ulang.
  const lama = { ...sb, sinematik: undefined, adegan: sb.adegan.map(({ transisi, ...a }) => a) };
  assert.deepEqual(lama.adegan.slice(1).map((a) => masKreasi.transisiAdegan(lama, a)), ragam);
});

test('storyboard: mode slideshow tanpa klip AI; mode AI maks 3 klip berdurasi 4â€“10 detik', () => {
  assert.equal(masKreasi.buatStoryboard(brief(), 45).adegan.filter((a) => a.ai).length, 0);
  for (const [durasi, maks] of [[15, 1], [30, 2], [45, 3]]) {
    const ai = masKreasi.buatStoryboard(brief({ mode: 'ai', foto: foto(8) }), durasi).adegan.filter((a) => a.ai);
    assert.ok(ai.length >= 1 && ai.length <= maks, `durasi ${durasi}: ${ai.length} klip`);
    for (const a of ai) {
      assert.ok(a.durasi >= 4 && a.durasi <= 10, `klip ${a.no} ${a.durasi} dtk`);
      assert.ok(a.prompt_klip && a.prompt_klip.foto_awal, 'klip AI harus berawal dari foto asli');
    }
  }
});

test('storyboard: naskah yang dibuat agent lolos pemeriksaan klaim', () => {
  for (const tujuan of ['promo', 'edukasi']) {
    const sb = masKreasi.buatStoryboard(brief({ tujuan }), 30);
    assert.equal(pakNilai.periksaStoryboard(sb, produk).lolos, true, tujuan);
  }
});

test('validasi brief: 3â€“10 foto, izin foto, dan durasi 15/30/45', () => {
  assert.deepEqual(masKreasi.validasiBrief({ ...brief(), durasi: 15 }), []);
  assert.ok(masKreasi.validasiBrief({ ...brief({ foto: foto(2) }), durasi: 15 }).some((g) => /3 sampai 10/.test(g)));
  assert.ok(masKreasi.validasiBrief({ ...brief({ foto: foto(11) }), durasi: 15 }).some((g) => /3 sampai 10/.test(g)));
  assert.ok(masKreasi.validasiBrief({ ...brief({ foto: [...foto(3), { id: 'f4', izin: false }] }), durasi: 15 }).some((g) => /izin/.test(g)));
  assert.ok(masKreasi.validasiBrief({ ...brief(), durasi: 20 }).some((g) => /Durasi/.test(g)));
});

test('klaim: istilah dan angka di luar data produk ditolak', () => {
  const r = pakNilai.periksaKlaim('Klepon organik terbaik, cuma Rp10.000!', produk);
  assert.equal(r.lolos, false);
  const istilah = r.masalah.map((m) => m.istilah);
  assert.ok(istilah.includes('organik'));
  assert.ok(istilah.includes('terbaik'));
  assert.ok(istilah.some((x) => /10\.000/.test(x)));
});

test('klaim: data pengguna dan angka turunan diskon diperbolehkan', () => {
  assert.equal(pakNilai.periksaKlaim('Klepon Bu Sari, dibuat setiap pagi. Rp25.000', produk).lolos, true);
  const sarung = { nama: 'Sarung', harga: 299000, harga_awal: 350000 };
  assert.equal(pakNilai.periksaKlaim('Diskon 15%! Hemat Rp51.000', sarung).lolos, true);
  assert.equal(pakNilai.periksaKlaim('Diskon 50%!', sarung).lolos, false);
  // Klaim yang memang ada di data pengguna boleh dipakai.
  assert.equal(pakNilai.periksaKlaim('Klepon halal', { ...produk, keunggulan: ['Bersertifikat halal'] }).lolos, true);
});

test('etika prompt: kalimat larangan boleh, permintaan orang/wajah/peniruan ditolak', () => {
  const aman = masKreasi.buatPromptKlip({ id: 'f1' }, 'zoom-in').prompt;
  assert.equal(pakNilai.periksaEtikaPrompt(aman).lolos, true);
  assert.equal(pakNilai.periksaEtikaPrompt('A smiling woman holds the product and talks to camera.').lolos, false);
  assert.equal(pakNilai.periksaEtikaPrompt('Produk dipegang artis terkenal.').lolos, false);
  assert.equal(pakNilai.periksaEtikaPrompt('Product rotates slowly, in the style of a famous actor.').lolos, false);
});

test('estimasi biaya: total detik Ã— harga per detik dan cek anggaran', () => {
  const env = { VIDEO_PROVIDER: 'demo', VIDEO_PRICE_PER_SECOND: '0.1', VIDEO_MAX_CLIP_SECONDS: '10' };
  const penyedia = buatPenyedia(videoConfig(env));
  const sb = masKreasi.buatStoryboard(brief({ mode: 'ai', foto: foto(6) }), 30);
  const detik = sb.adegan.filter((a) => a.ai).reduce((s, a) => s + Math.ceil(a.durasi), 0);
  const est = masKreasi.estimasiBiaya(sb, penyedia, 100);
  assert.equal(est.total_detik, detik);
  assert.equal(est.total, +(detik * 0.1).toFixed(4));
  assert.equal(est.dalam_anggaran, true);
  assert.ok(est.maksimum_dengan_buat_ulang >= est.total * 3 - 1e-9, 'maksimum termasuk 2Ã— buat ulang');
  assert.equal(masKreasi.estimasiBiaya(sb, penyedia, 0.01).dalam_anggaran, false);
});

test('estimasi biaya: durasi tagihan mengikuti VIDEO_ALLOWED_DURATIONS', () => {
  const p = buatPenyedia(videoConfig({ VIDEO_PROVIDER: 'demo', VIDEO_ALLOWED_DURATIONS: '5,10', VIDEO_MAX_CLIP_SECONDS: '10' }));
  assert.equal(p.durasiTagihan(4.3), 5);
  assert.equal(p.durasiTagihan(6), 10);
  assert.equal(p.durasiTagihan(12), 10);
});

test('penyedia video: diganti lewat konfigurasi tanpa mengubah kode', () => {
  const kasus = [
    [{ VIDEO_PROVIDER: 'replicate', VIDEO_API_KEY: 'x', VIDEO_MODEL: 'pemilik/model-a' }, 'replicate', 'pemilik/model-a'],
    [{ VIDEO_PROVIDER: 'fal', VIDEO_API_KEY: 'x', VIDEO_MODEL: 'fal-ai/model-b' }, 'fal', 'fal-ai/model-b'],
    [{ VIDEO_PROVIDER: 'http', VIDEO_API_URL: 'https://contoh.local/generate', VIDEO_MODEL: 'model-c' }, 'http', 'model-c'],
  ];
  for (const [env, nama, model] of kasus) {
    const info = buatPenyedia(videoConfig({ ...env, VIDEO_PRICE_PER_SECOND: '0.2', VIDEO_MAX_CLIP_SECONDS: '8' })).info();
    assert.equal(info.penyedia, nama);
    assert.equal(info.model, model);
    assert.equal(info.demo, false);
    assert.equal(info.hargaPerDetik, 0.2);
    assert.equal(info.durasiMaksKlip, 8);
  }
  assert.throws(() => buatPenyedia(videoConfig({ VIDEO_PROVIDER: 'tidak-ada' })), /tidak dikenal/);
});

test('mode demo: API belum diisi â†’ penyedia demo dengan alasan', () => {
  const tanpaKunci = buatPenyedia(videoConfig({ VIDEO_PROVIDER: 'replicate', VIDEO_MODEL: 'a/b' })).info();
  assert.equal(tanpaKunci.demo, true);
  assert.match(tanpaKunci.alasanDemo, /VIDEO_API_KEY/);
  assert.equal(buatPenyedia(videoConfig({})).info().demo, true);
  const tts = buatTts(ttsConfig({ TTS_PROVIDER: 'google' })).info();
  assert.equal(tts.demo, true);
});

test('template: teks bawaan template tidak menambah klaim di luar data pengguna', () => {
  const daftar = templates.daftar();
  assert.ok(daftar.length >= 5);
  for (const t of daftar) {
    const data = {};
    for (const f of t.field) data[f.key] = f.tipe === 'centang' ? true : f.contoh;
    assert.deepEqual(templates.validasi(t.id, data), [], t.id);
    const kartu = templates.rencana(t.id, data);
    const cek = pakNilai.periksaKlaim(templates.teksRencana(kartu), templates.sebagaiProduk(t.id, data));
    assert.equal(cek.lolos, true, `${t.id}: ${JSON.stringify(cek.masalah)}`);
  }
});

test('suara: angka dihitung sesuai cara diucapkan dan edge memilih suara sesuai bahasa', () => {
  assert.equal(kataUcap('Ini dia Klepon Bu Sari.'), 5);
  assert.equal(kataUcap('Rp20.000'), 4, 'dua puluh ribu rupiah');
  assert.equal(kataUcap('0812'), 4, 'nol delapan satu dua');
  const edge = buatTts(ttsConfig({ TTS_PROVIDER: 'edge' }));
  assert.equal(edge.demo, false, 'edge tidak butuh kunci API');
  assert.equal(edge.pilihSuara('en', 'id-ID-ArdiNeural'), 'en-US-AriaNeural', 'suara Indonesia tidak dipakai untuk naskah Inggris');
  assert.equal(edge.pilihSuara('id', 'id-ID-ArdiNeural'), 'id-ID-ArdiNeural');
});

test('suara Gemini: PCM dari API diubah ke WAV; galat billing diberi saran', async () => {
  assert.equal(buatTts(ttsConfig({ TTS_PROVIDER: 'gemini' })).demo, true, 'tanpa kunci → demo');
  const g = buatTts(ttsConfig({ TTS_PROVIDER: 'gemini', TTS_API_KEY: 'uji', TTS_VOICE_ID: 'Puck' }));
  assert.equal(g.pilihSuara('id', 'tidak-ada'), 'Puck');
  const pcm = Buffer.alloc(24000 * 2); // 1 detik hening, 24 kHz s16le
  const asli = global.fetch;
  const out = path.join(process.env.STUDIO_DATA_DIR, 'gemini.wav');
  try {
    let kiriman;
    global.fetch = async (url, o) => { kiriman = { url, o }; return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] } }] }) }; };
    await g.sintesis('Halo', { bahasa: 'id' }, out);
    assert.match(kiriman.url, /gemini-3\.8-flash-tts:generateContent$/);
    assert.equal(kiriman.o.headers['x-goog-api-key'], 'uji');
    assert.equal(JSON.parse(kiriman.o.body).generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Puck');
    const info = await require('../src/ffmpeg').probe(out);
    assert.ok(Math.abs(info.durasi - 1) < 0.05, String(info.durasi));
    global.fetch = async () => ({ ok: false, status: 403, json: async () => ({ error: { message: 'The Gemini API free tier is not available for this project.' } }) });
    await assert.rejects(g.sintesis('Halo', { bahasa: 'id' }, out), /aistudio\.google\.com\/billing/);
  } finally {
    global.fetch = asli;
  }
});

test('tata letak: subtitle seimbang tanpa kata yatim; judul dibungkus rapi dan muat di layar', () => {
  const { pecahSubtitle } = require('../src/agents/mbakSuara');
  const kp = require('../src/agents/kakPotong');
  const efek = require('../src/efek');
  const cues = pecahSubtitle('Pinisi adalah kapal layar tradisional dari Sulawesi Selatan.', 0, 4);
  for (const c of cues) {
    assert.ok(c.teks.split('\n').length <= 2);
    for (const l of c.teks.split('\n')) assert.ok(l.split(/\s+/).length >= 2, `baris yatim: "${l}"`);
  }
  const maksLebar = 600;
  const r = kp.susunBaris('Miniatur Pinisi Kayu Jati Panjang 40 cm Buatan Tangan', { font: kp.FONT_BOLD, size: 48, maksLebar, maksBaris: 2 });
  assert.ok(r.baris.length <= 2);
  for (const l of r.baris) {
    assert.ok(l.split(/\s+/).length >= 2, `baris yatim: "${l}"`);
    assert.ok(efek.ukurTeks(l, kp.FONT_BOLD, Math.round(r.size)) <= maksLebar + 1);
  }
  const letak = kp.tataLetak({ zonaAtas: 1100, zoom: 0.12 });
  assert.ok(letak.judul[1] < letak.foto.atas && letak.foto.bawah < letak.bawah[0] && letak.bawah[1] <= 1100);
  const reel = efek.pecahReel(pecahSubtitle('Miniatur ini memakai tujuh layar dan panjangnya 40 cm seperti kapal aslinya.', 0, 6), { font: kp.FONT_BOLD });
  for (const p of reel) assert.ok(p.kata.length >= 1 && p.kata.length <= 4, p.kata.join(' '));
  assert.ok(!reel.some((p) => p.kata[p.kata.length - 1] === '40'), 'angka tidak dipisah dari satuannya');
});

test('subtitle estetik: huruf kecil tanpa tanda baca, kata terakhir jadi kata besar', () => {
  const efek = require('../src/efek');
  const p = efek.pecahEstetik([{ mulai: 0, selesai: 4, teks: 'Emang bener, SEBERAPA jauh kamu pergi ya.' }]);
  assert.ok(p.length >= 2);
  assert.equal(p[0].mulai, 0);
  assert.equal(p[p.length - 1].selesai, 4);
  assert.deepEqual(p.flatMap((c) => [...c.atas, ...c.besar.split(' ')]), ['emang', 'bener', 'seberapa', 'jauh', 'kamu', 'pergi', 'ya']);
  for (const c of p) assert.ok(c.besar && c.atas.length + c.besar.split(' ').length <= 3, JSON.stringify(c));
  assert.ok(p.some((c) => c.besar === 'pergi ya'), 'kata pendek di akhir ikut membawa kata sebelumnya');
});

test('subtitle estetik: variasi tata letak bergantian & kata besar berwarna', () => {
  const efek = require('../src/efek');
  const cues = [{ mulai: 0, selesai: 12, teks: 'Awalnya saya enggak terlalu tertarik ya, tapi lama-lama kok ini makin pengin saya punya karena di rumah pisang adalah kewajiban.' }];
  const rencana = efek.rencanaEstetik(efek.pecahEstetik(cues));
  assert.deepEqual(rencana, efek.rencanaEstetik(efek.pecahEstetik(cues)), 'hasil deterministik');
  for (let i = 1; i < rencana.length; i++) assert.notEqual(rencana[i].variasi, rencana[i - 1].variasi, 'variasi tidak berulang berturut-turut');
  assert.ok(new Set(rencana.map((c) => c.variasi)).size >= 2);
  assert.ok(rencana.some((c) => c.warna !== '#FFFFFF'), 'ada kata besar berwarna');
  assert.equal(efek.rencanaEstetik(efek.pecahEstetik(cues), { aksen: '#00E5FF' })[0].warna, '#00E5FF', 'warna merek yang terang dipakai');
  assert.notEqual(efek.rencanaEstetik(efek.pecahEstetik(cues), { aksen: '#101820' })[0].warna, '#101820', 'warna merek gelap diabaikan');
});

test('subtitle tegas, neon & ketik: susunan kata, warna, dan kata tidak tampil sebelum diucapkan', () => {
  const efek = require('../src/efek');
  const { pembuatTeks } = require('../src/agents/kakPotong');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klipora-sub-'));
  const cues = [{ mulai: 0, selesai: 3, teks: 'Ternyata cara ini, ampuh banget.', kata: [{ a: 0 }, { a: 0.6 }, { a: 1.1 }, { a: 1.7 }, { a: 2.2 }] }];
  const isi = (tx) => tx.filter.map((f) => ({ teks: fs.readFileSync(path.join(dir, /textfile=([^:]+)/.exec(f)[1]), 'utf8'), f }));

  const tegas = pembuatTeks(dir);
  efek.subtitleTegas(tegas, cues);
  const t = isi(tegas);
  assert.ok(t.every((x) => x.teks === x.teks.toUpperCase() && !/[.,]$/.test(x.teks)), 'kapital tanpa koma/titik');
  assert.ok(t.some((x) => /fontcolor=0xFFE14D/.test(x.f)), 'kata utama kuning');
  assert.ok(t.every((x) => /Anton-Regular/.test(x.f)));

  const neon = pembuatTeks(dir);
  efek.subtitleNeon(neon, cues, { aksen: '#38E8FF' });
  assert.equal(neon.filter.length % 3, 0, 'tiga lapis per potongan (pendar + inti)');
  assert.match(neon.filter[0], /bordercolor=0x38E8FF@/, 'warna merek terang dipakai');

  const ketik = pembuatTeks(dir);
  efek.subtitleKetik(ketik, cues);
  const k = isi(ketik).filter((x) => !/fontcolor=0x[0-9A-F]{6}@0:/.test(x.f));
  for (const [kata, a] of [['cara', 0.6], ['ampuh', 1.7], ['banget.', 2.2]]) {
    const mulai = Math.min(...k.filter((x) => x.teks === kata).map((x) => +/between\(t,([\d.]+)/.exec(x.f)[1]));
    assert.ok(mulai >= a - 0.005, `${kata} tampil di ${mulai} sebelum diucapkan (${a})`);
  }
});

test('subtitle tangga: kata naik dari kiri ke kanan saat diucapkan, lalu kembali ke tingkat awal', () => {
  const { subtitleTangga } = require('../src/efek');
  const hasil = [];
  subtitleTangga({ baris: (kata, opsi) => hasil.push({ kata, ...opsi }) }, [
    { mulai: 0, selesai: 2, teks: 'naik satu tingkat', kata: [{ a: 0.1 }, { a: 0.5 }, { a: 1.4 }] },
    { mulai: 3, selesai: 4, teks: 'lagi' },
  ]);
  assert.deepEqual(hasil.map(({ kata, a, b }) => [kata, a, b]), [['naik', 0.1, 2], ['satu', 0.5, 2], ['tingkat', 1.4, 2], ['lagi', 3, 4]]);
  const [a, b, c, d] = hasil;
  assert.ok(+a.x < +b.x && +b.x < +c.x && a.y > b.y && b.y > c.y);
  assert.equal(d.y, a.y);
});

test('subtitle paduan: baris kuas di atas, baris ramping berpita di bawah, kata tidak tampil sebelum diucapkan', () => {
  const efek = require('../src/efek');
  const { pembuatTeks } = require('../src/agents/kakPotong');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klipora-sub-'));
  const cues = [{ mulai: 0, selesai: 3, teks: 'Ternyata cara ini, ampuh.', kata: [{ a: 0 }, { a: 0.6 }, { a: 1.1 }, { a: 1.7 }] }];
  const tx = pembuatTeks(dir);
  efek.subtitlePaduan(tx, cues, { y: 900 });
  const r = tx.filter.map((f) => ({ teks: fs.readFileSync(path.join(dir, /textfile=([^:]+)/.exec(f)[1]), 'utf8'), f }));
  const kuas = r.filter((x) => /MrDafoe-Regular/.test(x.f));
  const ramping = r.filter((x) => /LeagueGothic-Regular/.test(x.f));
  assert.deepEqual(kuas.map((x) => x.teks), ['ternyata', 'cara'], 'separuh pertama huruf kecil di baris kuas');
  assert.ok(ramping.every((x) => /^[A-Z ]+$/.test(x.teks)) && ramping.some((x) => x.teks === 'INI AMPUH'), 'separuh kedua kapital tanpa tanda baca');
  assert.ok(ramping.some((x) => /box=1/.test(x.f) && /boxcolor=0x141414/.test(x.f)), 'pita gelap');
  assert.ok(r.findIndex((x) => /box=1/.test(x.f)) < r.findIndex((x) => /MrDafoe/.test(x.f)), 'tulisan kuas digambar di atas pita');
  const mulai = (daftar, kata) => Math.min(...daftar.filter((x) => x.teks === kata).map((x) => +/between\(t,([\d.]+)/.exec(x.f)[1]));
  const terang = [...kuas, ...ramping.filter((x) => !/box=1/.test(x.f))];
  for (const [kata, a] of [['cara', 0.6], ['INI', 1.1], ['AMPUH', 1.7]]) assert.ok(mulai(terang, kata) >= a - 0.005, `${kata} tampil sebelum diucapkan`);
});

test('subtitle maroon, klasik & manis: warna, font, dan kata tidak tampil sebelum diucapkan', () => {
  const efek = require('../src/efek');
  const { pembuatTeks } = require('../src/agents/kakPotong');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klipora-sub-'));
  const cues = [{ mulai: 0, selesai: 3, teks: 'Ternyata cara ini, ampuh banget.', kata: [{ a: 0 }, { a: 0.6 }, { a: 1.1 }, { a: 1.7 }, { a: 2.2 }] }];
  const isi = (tx) => tx.filter.map((f) => ({ teks: fs.readFileSync(path.join(dir, /textfile=([^:]+)/.exec(f)[1]), 'utf8'), f }));
  const mulai = (daftar, kata) => Math.min(...daftar.filter((x) => x.teks === kata).map((x) => +/between\(t,([\d.]+)/.exec(x.f)[1]));

  const maroon = pembuatTeks(dir);
  efek.subtitleMaroon(maroon, cues);
  const m = isi(maroon);
  const warnaDipakai = new Set(m.flatMap((x) => [...x.f.matchAll(/(?:fontcolor|boxcolor)=0x([0-9A-F]{6})@(?!0:)/g)].map((r) => r[1])));
  assert.deepEqual([...warnaDipakai].sort(), ['7A1F2B', 'FFFFFF'], 'hanya putih dan maroon');
  assert.ok(m.some((x) => /fontcolor=0x7A1F2B/.test(x.f) && /boxcolor=0xFFFFFF/.test(x.f)), 'kata aktif dibalik: kotak putih huruf maroon');
  const terang = m.filter((x) => !/@0:/.test(x.f) && !/alpha='0\.4'/.test(x.f));
  for (const [kata, a] of [['CARA', 0.6], ['AMPUH', 1.7], ['BANGET', 2.2]]) assert.ok(mulai(terang, kata) >= a - 0.005, `${kata} menyala sebelum diucapkan`);

  const klasik = pembuatTeks(dir);
  efek.subtitleKlasik(klasik, cues);
  const k = isi(klasik);
  assert.ok(k.every((x) => /DMSerifDisplay-Regular/.test(x.f) && /fontcolor=0xFFFFFF/.test(x.f)));
  for (const [kata, a] of [['cara', 0.6], ['ampuh', 1.7]]) assert.ok(mulai(k, kata) >= a - 0.005, `${kata} tampil sebelum diucapkan`);

  const manis = pembuatTeks(dir);
  efek.subtitleManis(manis, cues);
  const s = isi(manis);
  assert.ok(s.every((x) => /Pacifico-Regular/.test(x.f) && x.teks === x.teks.toLowerCase() && !/[.,]$/.test(x.teks)), 'huruf kecil tanpa tanda baca akhir');
  assert.ok(new Set(s.map((x) => /bordercolor=0x([0-9A-F]{6})/.exec(x.f)[1])).size >= 2, 'warna garis bergantian');
});

test('subtitle jumbo: satu kata kecil kuning per tampilan tepat saat diucapkan, kata panjang dikecilkan', () => {
  const { subtitleJumbo, JUMBO } = require('../src/efek');
  const hasil = [];
  subtitleJumbo({ baris: (kata, opsi) => hasil.push({ kata, ...opsi }) }, [
    { mulai: 0, selesai: 2, teks: 'Ini, Paradise! luarbiasapanjangsekaliiii', kata: [{ a: 0.1 }, { a: 0.5 }, { a: 1.2 }] },
  ]);
  assert.deepEqual(hasil.map(({ kata, a, b }) => [kata, a, b]), [['ini', 0.1, 0.5], ['paradise', 0.5, 1.2], ['luarbiasapanjangsekaliiii', 1.2, 2]]);
  assert.ok(hasil.every((h) => h.color === JUMBO.warna && !h.box && !h.garis));
  assert.ok(hasil[2].size < hasil[1].size, 'kata panjang dikecilkan');
});

test('subtitle kinetik: baris atas, kata besar, kata merah & baris bawah tersusun bertumpuk dan tidak tampil sebelum diucapkan', () => {
  const { subtitleKinetik, KINETIK } = require('../src/efek');
  const hasil = [];
  subtitleKinetik({ baris: (kata, opsi) => hasil.push({ kata, ...opsi }) }, [
    { mulai: 0, selesai: 2.5, teks: 'Have you ever asked yourself,', kata: [{ a: 0 }, { a: 0.3 }, { a: 0.7 }, { a: 1.2 }, { a: 1.7 }] },
  ], { y: 1000 });
  const [have, you, ever, asked, yourself] = hasil;
  assert.deepEqual(hasil.map((h) => [h.kata, h.a]), [['Have', 0], ['you', 0.3], ['ever', 0.7], ['asked', 1.2], ['yourself,', 1.7]]);
  assert.ok(ever.size > have.size * 3 && have.size === yourself.size, 'kata besar jauh lebih besar dari baris kecil');
  assert.equal(asked.font, KINETIK.kuas);
  assert.equal(asked.color, KINETIK.merahWarna);
  assert.ok(hasil.filter((h) => h !== asked).every((h) => h.color === '#FFFFFF' && h.font === KINETIK.tebal));
  assert.ok(have.y < ever.y && ever.y < asked.y && asked.y < yourself.y, 'bertumpuk dari atas ke bawah');
  assert.equal(have.x, ever.x, 'baris atas rata kiri dengan kata besar');
  assert.ok(+you.x > +have.x && +yourself.x > +ever.x, 'baris bawah rata kanan');
});

test('subtitle coret: spidol ungu muda, huruf campur ala poster, dua baris & kata tidak tampil sebelum diucapkan', () => {
  const { subtitleCoret, CORET } = require('../src/efek');
  const hasil = [];
  subtitleCoret({ baris: (kata, opsi) => hasil.push({ kata, ...opsi }) }, [
    { mulai: 0, selesai: 1.5, teks: 'Nothing ever does.', kata: [{ a: 0 }, { a: 0.4 }, { a: 0.8 }] },
  ], { y: 1000 });
  assert.deepEqual(hasil.map((h) => [h.kata, h.a]), [['NoTHING', 0], ['ever', 0.4], ['DoeS', 0.8]]);
  assert.ok(hasil.every((h) => h.font === CORET.font && h.color === CORET.warna && h.box === null));
  assert.ok(hasil[0].y < hasil[1].y && hasil[1].y === hasil[2].y && hasil[2].y === 1000, 'kata pertama di baris atas, sisanya di baris bawah');
  assert.ok(+hasil[1].x < +hasil[2].x, 'kata di baris bawah berurutan kiri ke kanan');
});

test('youtube: subtitle bahasa Indonesia diutamakan, termasuk terjemahan otomatis bila aslinya bahasa Inggris', () => {
  const { pilihSubtitle } = require('../src/youtube');
  const tr = (subtitles, automatic_captions) => pilihSubtitle({ subtitles, automatic_captions });
  assert.deepEqual(tr({}, { 'en-orig': [], en: [], id: [], 'id-orig': [] }), { bahasa: 'id-orig', otomatis: true });
  assert.deepEqual(tr({}, { 'en-orig': [], en: [], id: [] }), { bahasa: 'id', otomatis: true });
  assert.deepEqual(tr({ en: [] }, { 'en-orig': [], id: [] }), { bahasa: 'id', otomatis: true });
  assert.deepEqual(tr({ en: [], id: [] }, { 'id-orig': [] }), { bahasa: 'id', otomatis: false });
  assert.deepEqual(tr({ en: [] }, {}), { bahasa: 'en', otomatis: false });
});

test('sinkron: penanda pergantian pembicara ">>" dari subtitle otomatis tidak dijadikan subtitle', () => {
  const yt = require('../src/youtube');
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n&gt;&gt; Iya, bener.\n\n00:00:02.000 --> 00:00:04.000\n>> Gila ini alami\n';
  assert.equal(yt.potongVtt(vtt, 0, 4), 'Iya, bener.\nGila ini alami');
  assert.ok(!yt.kataVtt(vtt, 0, 4).some((k) => k.w.includes('>')));
});

test('sinkron: penanda suara [tertawa]/[mendengus] dari subtitle otomatis tidak dijadikan subtitle', () => {
  const yt = require('../src/youtube');
  const sk = require('../src/sinkron');
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n[tertawa]\n\n00:00:02.000 --> 00:00:04.000\naku suka [mendengus] olahraga\n';
  assert.equal(yt.potongVtt(vtt, 0, 4), 'aku suka olahraga');
  assert.deepEqual(yt.kataVtt(vtt, 0, 4).map((k) => k.w), ['aku', 'suka', 'olahraga']);
  const cues = sk.susunCues('Benar.\n[mendengus]\nAku suka [tertawa] olahraga.\n[tertawa]', 6);
  const teks = cues.map((c) => c.teks).join(' ');
  assert.ok(!/[[\]]|tertawa|mendengus/.test(teks), teks);
  assert.deepEqual(cues.flatMap((c) => c.kata.map((k) => k.w)), ['Benar.', 'Aku', 'suka', 'olahraga.']);
});

test('sinkron: tawa (hahaha, wkwk, ha ha ha, (tertawa), *ketawa*, ♪) tidak dijadikan subtitle', () => {
  const yt = require('../src/youtube');
  const sk = require('../src/sinkron');
  const cues = sk.susunCues('Hahaha!\nOke deh, wkwkwk.\n(tertawa) Ha ha ha, serius ya?\n*ketawa*\n♪ Ha? Itu (Pak Budi) hehehe', 8);
  const teks = cues.map((c) => c.teks).join(' ');
  assert.ok(!/ha ?ha|wk|he ?he|tertawa|ketawa|♪/i.test(teks), teks);
  assert.deepEqual(cues.flatMap((c) => c.kata.map((k) => k.w)), ['Oke', 'deh.', 'serius', 'ya?', 'Ha?', 'Itu', '(Pak', 'Budi)']);
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nhahaha (tertawa)\n\n00:00:02.000 --> 00:00:04.000\nmantap wkwk\n';
  assert.equal(yt.potongVtt(vtt, 0, 4), 'mantap');
});

test('sinkron: waktu kata dari VTT YouTube, subtitle tidak pernah mendahului suara', () => {
  const yt = require('../src/youtube');
  const sk = require('../src/sinkron');
  const efek = require('../src/efek');
  const vtt = 'WEBVTT\n\n00:00:09.000 --> 00:00:10.500\nhalo<00:00:09.500><c> semua</c>\n\n00:00:10.500 --> 00:00:10.510\nhalo semua\n\n00:00:10.510 --> 00:00:12.000\nhalo semua\nini<00:00:11.000><c> kue</c><c> lapis</c>\n\n00:00:12.000 --> 00:00:14.000\nini kue lapis\nenak sekali\n';
  const ref = yt.kataVtt(vtt, 10, 5);
  assert.deepEqual(ref.map((k) => k.w), ['ini', 'kue', 'lapis', 'enak', 'sekali'], 'baris bergulir tidak diulang, kata sebelum klip dibuang');
  assert.deepEqual(ref.slice(0, 4).map((k) => k.a), [0.51, 1, 1.4, 2]);

  const suara = [{ a: 0.5, b: 1.9 }, { a: 2.1, b: 3.2 }];
  const cues = sk.susunCues('Halo semua, ini kue lapis. Enak sekali!', 3.5, { kataRef: ref, suara });
  const kata = cues.flatMap((c) => c.kata);
  assert.deepEqual(kata.map((k) => k.w), ['ini', 'kue', 'lapis.', 'Enak', 'sekali!'], 'kata yang diucapkan sebelum klip tidak ditampilkan');
  for (const k of kata) {
    const r = ref.find((x) => sk.normal(x.w) === sk.normal(k.w));
    assert.ok(k.a >= r.a, `${k.w} tampil sebelum diucapkan`);
    assert.ok(suara.some((s) => k.a >= s.a && k.a < s.b), `${k.w} mulai di bagian hening`);
  }
  assert.equal(kata.find((k) => k.w === 'Enak').a, 2.1, 'kata di jeda hening digeser ke awal suara');
  for (const c of cues) assert.equal(c.mulai, c.kata[0].a);
  const pot = efek.pecahEstetik(cues);
  assert.equal(pot[0].mulai, 0.51);
  assert.deepEqual(pot[0].waktu, [0.51, 1, 1.4], 'kata besar memakai waktu ucapannya sendiri');

  // Tanpa acuan waktu (unggahan berkas): kata hanya disebar di bagian bersuara.
  const db = [...Array(25).fill(-60), ...Array(40).fill(-18), ...Array(15).fill(-60), ...Array(40).fill(-20), ...Array(20).fill(-60)];
  const seg = sk.segmenSuara(db);
  assert.deepEqual(seg, [{ a: 0.5, b: 1.3 }, { a: 1.6, b: 2.4 }]);
  for (const k of sk.susunCues('satu dua tiga empat lima enam', 2.8, { suara: seg }).flatMap((c) => c.kata)) assert.ok(seg.some((s) => k.a >= s.a && k.a < s.b), JSON.stringify(k));
});

test('sorotan: pilih beberapa bagian terbaik tanpa tumpang tindih, hindari intro/outro', () => {
  const { pilihSorotan } = require('../src/sorotan');
  // Video 10 menit: ucapan biasa tiap 0,5 dtk; di 4:00 ada pembuka memancing + penekanan.
  const kata = [];
  for (let t = 0; t < 600; t += 0.5) kata.push({ w: 'kata', a: t });
  kata[0].w = 'halo';
  kata[1].w = 'guys';
  for (let t = 595; t < 600; t += 0.5) kata.find((k) => k.a === t).w = 'subscribe';
  const i240 = kata.findIndex((k) => k.a === 240);
  kata[i240 - 1].w = 'tadi.';
  Object.assign(kata[i240], { w: 'Ternyata' });
  kata[i240 + 3].w = 'banget!';
  kata[i240 + 8].w = 'paling';
  kata[i240 + 15].w = 'gila';
  kata[i240 + 57].w = 'murah.';
  const r = pilihSorotan({ durasiVideo: 600, durasi: 30, jumlah: 4, kata });
  assert.equal(r.length, 4);
  assert.ok(Math.abs(r[0].mulai - 239.75) < 0.01, `opsi terbaik di pembuka memancing: ${r[0].mulai}`);
  assert.ok(r[0].alasan.includes('Pembuka memancing rasa penasaran'));
  assert.match(r[0].cuplikan, /^Ternyata/);
  const urut = [...r].sort((a, b) => a.mulai - b.mulai);
  for (let i = 0; i < urut.length; i++) {
    assert.equal(urut[i].durasi, 30);
    assert.ok(urut[i].mulai >= 8 && urut[i].mulai + 30 <= 585, `intro/outro dihindari: ${urut[i].mulai}`);
    if (i) assert.ok(urut[i].mulai >= urut[i - 1].mulai + 30, 'tidak tumpang tindih');
  }
  // Grafik "paling sering diputar ulang" mengalahkan isi ucapan yang biasa.
  const heat = Array.from({ length: 100 }, (_, i) => ({ a: i * 6, b: i * 6 + 6, v: i >= 70 && i < 75 ? 1 : 0.1 }));
  assert.ok(pilihSorotan({ durasiVideo: 600, kata, heat, jumlah: 3 })[0].mulai >= 418, 'puncak penonton dipilih');
  // Tanpa data apa pun: dibagi merata, tetap tidak di intro/outro.
  const rata = pilihSorotan({ durasiVideo: 300, jumlah: 3 });
  assert.deepEqual(rata.map((x) => x.mulai), [30, 135, 240]);
  // Video lebih pendek dari durasi klip: satu opsi utuh.
  assert.deepEqual(pilihSorotan({ durasiVideo: 20, jumlah: 3 }).map((x) => [x.mulai, x.durasi]), [[0, 20]]);
});
