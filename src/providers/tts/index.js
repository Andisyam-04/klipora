// Penyedia text-to-speech. Hanya suara stok/sintetis milik layanan; TIDAK ada kloning
// atau peniruan suara orang nyata.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ttsConfig } = require('../../config');
const ff = require('../../ffmpeg');

const KATA_PER_DETIK = 2.3;

// Jumlah kata yang benar-benar diucapkan: angka dibaca lebih panjang
// ("Rp20.000" → "dua puluh ribu rupiah", "0812" → "nol delapan satu dua").
function kataUcap(teks) {
  let n = 0;
  for (const t of String(teks).trim().split(/\s+/).filter(Boolean)) {
    const angka = t.replace(/[^0-9]/g, '');
    if (!angka) { n += 1; continue; }
    const tanpaNolBelakang = angka.replace(/^(\d*?[1-9])0+$/, '$1');
    const ucap = /^0/.test(angka) ? angka.length : Math.ceil(tanpaNolBelakang.replace(/0/g, '').length * 1.5) + (angka.length > 3 ? 1 : 0);
    n += Math.max(1, ucap) + (/rp|%/i.test(t) ? 1 : 0);
  }
  return n;
}

function estimasiDetik(teks) {
  return Math.max(0.8, kataUcap(teks) / KATA_PER_DETIK + 0.2);
}

class TtsProvider {
  constructor(cfg) { this.cfg = cfg; }
  get nama() { return 'abstrak'; }
  get demo() { return false; }
  daftarSuara() { return []; }
  biaya(teks) { return (String(teks).length / 1000) * this.cfg.pricePer1kChars; }
  info() {
    return { penyedia: this.nama, demo: this.demo, suara: this.daftarSuara(), hargaPer1kKarakter: this.cfg.pricePer1kChars, mataUang: this.cfg.currency, alasanDemo: this.alasanDemo || null };
  }
}

// Mode demo: tidak ada suara asli. Menghasilkan jeda hening sepanjang perkiraan durasi baca
// agar waktu subtitle tetap benar. Video diberi label "data contoh".
class DemoTts extends TtsProvider {
  get nama() { return 'demo'; }
  get demo() { return true; }
  daftarSuara() {
    return [{ id: 'demo-hangat', nama: 'Demo (hening, data contoh)', bahasa: ['id', 'en'] }];
  }
  biaya() { return 0; }
  async sintesis(teks, opsi, out) {
    await ff.run(['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', estimasiDetik(teks).toFixed(2), '-c:a', 'pcm_s16le', out]);
    return out;
  }
}

class GoogleTts extends TtsProvider {
  get nama() { return 'google'; }
  daftarSuara() {
    return [
      { id: 'id-ID-Standard-A', nama: 'Indonesia – Perempuan A', bahasa: ['id'] },
      { id: 'id-ID-Standard-B', nama: 'Indonesia – Laki-laki B', bahasa: ['id'] },
      { id: 'id-ID-Standard-C', nama: 'Indonesia – Laki-laki C', bahasa: ['id'] },
      { id: 'id-ID-Standard-D', nama: 'Indonesia – Perempuan D', bahasa: ['id'] },
      { id: 'en-US-Standard-C', nama: 'English – Female C', bahasa: ['en'] },
      { id: 'en-US-Standard-D', nama: 'English – Male D', bahasa: ['en'] },
    ];
  }
  async sintesis(teks, { bahasa, suara }, out) {
    const name = suara || (bahasa === 'en' ? this.cfg.voiceIdEn || 'en-US-Standard-C' : this.cfg.voiceId || 'id-ID-Standard-A');
    const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(this.cfg.apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: { text: teks }, voice: { languageCode: name.slice(0, 5), name }, audioConfig: { audioEncoding: 'MP3' } }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error('Google TTS: ' + JSON.stringify(j.error || j).slice(0, 300));
    const mp3 = out.replace(/\.wav$/, '.mp3');
    fs.writeFileSync(mp3, Buffer.from(j.audioContent, 'base64'));
    await ff.run(['-i', mp3, '-ar', '44100', '-ac', '1', out]);
    return out;
  }
}

// Gemini API (key dari Google AI Studio). Model TTS mengembalikan PCM 16-bit mono (biasanya 24 kHz).
// Hanya suara stok (prebuilt) milik Google; multibahasa, bahasa dikenali dari teks.
const SUARA_GEMINI = [
  ['Kore', 'perempuan, tegas'], ['Aoede', 'perempuan, ringan'], ['Leda', 'perempuan, muda'], ['Zephyr', 'perempuan, cerah'],
  ['Puck', 'laki-laki, ceria'], ['Charon', 'laki-laki, informatif'], ['Fenrir', 'laki-laki, bersemangat'], ['Orus', 'laki-laki, mantap'],
].map(([id, ket]) => ({ id, nama: `Gemini – ${id} (${ket})`, bahasa: ['id', 'en'] }));

class GeminiTts extends TtsProvider {
  get nama() { return 'gemini'; }
  daftarSuara() { return SUARA_GEMINI; }
  pilihSuara(bahasa, suara) {
    const ada = (v) => v && SUARA_GEMINI.some((s) => s.id === v);
    if (ada(suara)) return suara;
    const cfg = bahasa === 'en' ? this.cfg.voiceIdEn || this.cfg.voiceId : this.cfg.voiceId;
    return ada(cfg) ? cfg : 'Kore';
  }
  async sintesis(teks, { bahasa, suara }, out) {
    const model = this.cfg.model || 'gemini-3.8-flash-tts';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.cfg.apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: teks }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.pilihSuara(bahasa, suara) } } } },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const pesan = (j.error && j.error.message) || `HTTP ${r.status}`;
      const saran = /billing|free tier/i.test(pesan) ? ' Aktifkan billing di https://aistudio.google.com/billing atau pakai TTS_PROVIDER=edge.' : '';
      throw new Error(`Gemini TTS (${model}): ${pesan.slice(0, 200)}${saran}`);
    }
    const data = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.inlineData).find(Boolean);
    if (!data || !data.data) throw new Error('Gemini TTS: respons tidak berisi audio.');
    const rate = Number((/rate=(\d+)/.exec(data.mimeType || '') || [])[1]) || 24000;
    const pcm = out.replace(/\.wav$/, '.pcm');
    fs.writeFileSync(pcm, Buffer.from(data.data, 'base64'));
    try {
      await ff.run(['-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', pcm, '-ar', '44100', '-ac', '1', out]);
    } finally {
      try { fs.unlinkSync(pcm); } catch (_) { /* abaikan */ }
    }
    return out;
  }
}

// Kompatibel dengan endpoint /v1/audio/speech (OpenAI atau layanan yang meniru formatnya).
class OpenAiTts extends TtsProvider {
  get nama() { return 'openai'; }
  daftarSuara() {
    return ['alloy', 'nova', 'echo', 'shimmer'].map((v) => ({ id: v, nama: `Suara stok "${v}" (multibahasa)`, bahasa: ['id', 'en'] }));
  }
  async sintesis(teks, { suara }, out) {
    const r = await fetch(this.cfg.apiUrl || 'https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.cfg.apiKey}` },
      body: JSON.stringify({ model: this.cfg.model || 'tts-1', voice: suara || this.cfg.voiceId || 'alloy', input: teks, response_format: 'mp3' }),
    });
    if (!r.ok) throw new Error(`TTS HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const mp3 = out.replace(/\.wav$/, '.mp3');
    fs.writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
    await ff.run(['-i', mp3, '-ar', '44100', '-ac', '1', out]);
    return out;
  }
}

// Suara lokal Windows (System.Speech). Gratis; kualitas bergantung pada paket suara yang terpasang
// (untuk bahasa Indonesia pasang paket bahasa "Indonesia" dengan fitur Speech).
class SapiTts extends TtsProvider {
  get nama() { return 'sapi'; }
  biaya() { return 0; }
  daftarSuara() {
    return [{ id: 'otomatis', nama: 'Suara Windows sesuai bahasa', bahasa: ['id', 'en'] }];
  }
  sintesis(teks, { bahasa }, out) {
    const txt = path.join(os.tmpdir(), `sapi_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`);
    fs.writeFileSync(txt, teks, 'utf8');
    const culture = bahasa === 'en' ? 'en-' : 'id-';
    const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;` +
      `$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like '${culture}*' } | Select-Object -First 1;` +
      `if ($v) { $s.SelectVoice($v.VoiceInfo.Name) } elseif ('${culture}' -eq 'id-') { Write-Error 'Suara Indonesia belum terpasang di Windows'; exit 3 };` +
      `$s.SetOutputToWaveFile('${out.replace(/'/g, "''")}'); $s.Speak([IO.File]::ReadAllText('${txt.replace(/'/g, "''")}')); $s.Dispose()`;
    return new Promise((resolve, reject) => {
      const p = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true });
      let err = '';
      p.stderr.on('data', (d) => { err += d; });
      p.on('close', (c) => {
        try { fs.unlinkSync(txt); } catch (_) { /* abaikan */ }
        c === 0 ? resolve(out) : reject(new Error('SAPI: ' + err.slice(0, 300)));
      });
    });
  }
}

// Suara neural Microsoft Edge "Read Aloud" — gratis tanpa kunci API, butuh internet.
// Hanya suara stok milik layanan. Bila gagal tersambung, segmen diganti hening dan video
// diberi label demo agar penjual tahu suaranya tidak terbuat.
const SUARA_EDGE = [
  { id: 'id-ID-GadisNeural', nama: 'Indonesia – Gadis (perempuan)', bahasa: ['id'] },
  { id: 'id-ID-ArdiNeural', nama: 'Indonesia – Ardi (laki-laki)', bahasa: ['id'] },
  { id: 'en-US-AriaNeural', nama: 'English – Aria (female)', bahasa: ['en'] },
  { id: 'en-US-GuyNeural', nama: 'English – Guy (male)', bahasa: ['en'] },
];

class EdgeTts extends TtsProvider {
  get nama() { return 'edge'; }
  get demo() { return !!this.cadangan; }
  biaya() { return 0; }
  daftarSuara() { return SUARA_EDGE; }
  pilihSuara(bahasa, suara) {
    const cocok = (id) => id && id.toLowerCase().startsWith(bahasa === 'en' ? 'en-' : 'id-');
    if (cocok(suara)) return suara;
    const cfg = bahasa === 'en' ? this.cfg.voiceIdEn : this.cfg.voiceId;
    if (cocok(cfg)) return cfg;
    return bahasa === 'en' ? 'en-US-AriaNeural' : 'id-ID-GadisNeural';
  }
  async unduh(teks, voice, mp3) {
    const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(teks, { rate: this.cfg.rate || '+12%' });
      const potong = [];
      await new Promise((resolve, reject) => {
        const batas = setTimeout(() => reject(new Error('waktu habis')), 30000);
        audioStream.on('data', (d) => potong.push(d));
        audioStream.on('end', () => { clearTimeout(batas); resolve(); });
        audioStream.on('error', (e) => { clearTimeout(batas); reject(e); });
      });
      const buf = Buffer.concat(potong);
      if (buf.length < 1000) throw new Error('audio kosong');
      fs.writeFileSync(mp3, buf);
    } finally {
      try { tts.close(); } catch (_) { /* abaikan */ }
    }
  }
  async sintesis(teks, { bahasa, suara }, out) {
    const mp3 = out.replace(/\.wav$/, '.mp3');
    let galat;
    for (let i = 0; i < 3; i++) {
      try {
        await this.unduh(teks, this.pilihSuara(bahasa, suara), mp3);
        await ff.run(['-i', mp3, '-ar', '44100', '-ac', '1', out]);
        return out;
      } catch (e) {
        galat = e;
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
    this.cadangan = true;
    this.alasanDemo = `Suara Edge gagal (${String(galat && galat.message).slice(0, 120)}); periksa koneksi internet`;
    console.warn('[tts] ' + this.alasanDemo);
    return DemoTts.prototype.sintesis.call(this, teks, {}, out);
  }
}

const KELAS = { demo: DemoTts, edge: EdgeTts, google: GoogleTts, gemini: GeminiTts, openai: OpenAiTts, sapi: SapiTts };

function buatTts(cfg = ttsConfig()) {
  const K = KELAS[cfg.provider];
  if (!K) throw new Error(`Penyedia suara "${cfg.provider}" tidak dikenal. Pilihan: ${Object.keys(KELAS).join(', ')}`);
  const butuhKunci = ['google', 'gemini', 'openai'].includes(cfg.provider);
  if (butuhKunci && !cfg.apiKey) {
    const d = new DemoTts(cfg);
    d.alasanDemo = 'TTS_API_KEY belum diisi; memakai mode demo';
    return d;
  }
  if (cfg.provider === 'sapi' && process.platform !== 'win32') {
    const d = new DemoTts(cfg);
    d.alasanDemo = 'SAPI hanya tersedia di Windows; memakai mode demo';
    return d;
  }
  const p = new K(cfg);
  if (cfg.provider === 'demo') p.alasanDemo = 'TTS_PROVIDER=demo';
  return p;
}

module.exports = { buatTts, estimasiDetik, kataUcap, KATA_PER_DETIK };
