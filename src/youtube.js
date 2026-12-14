// Sumber video dari link YouTube: validasi link, info video, unduh sebagian (yt-dlp), subtitle otomatis,
// job latar belakang, dan pembatas laju. yt-dlp SELALU dijalankan lewat spawn dengan argumen array
// (tanpa shell) dan pemisah "--" sebelum URL, jadi isi URL tidak pernah ditafsirkan sebagai perintah/opsi.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { DATA_DIR } = require('./config');
const { ffmpegPath } = require('./ffmpeg');
const sorotan = require('./sorotan');
const { bersihkanBaris } = require('./penandaSuara');

const num = (v, d) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);
const BATAS = {
  klipMaks: 90,
  videoMaks: () => num(process.env.YOUTUBE_MAX_VIDEO_SECONDS, 4 * 3600),
  ukuranMaks: () => num(process.env.YOUTUBE_MAX_FILE_MB, 300) * 1024 * 1024,
  waktuInfo: () => num(process.env.YOUTUBE_INFO_TIMEOUT_MS, 60000),
  waktuUnduh: () => num(process.env.YOUTUBE_DOWNLOAD_TIMEOUT_MS, 5 * 60000),
  unduhSerentak: () => Math.max(1, num(process.env.YOUTUBE_MAX_CONCURRENT, 2)),
};
const DIR_SEMENTARA = () => path.join(DATA_DIR, '_unggah');
// Maks. 1080p; fallback terakhir "w" (kualitas terendah) agar tetap ≤1080p.
const FORMAT = 'bv*[height<=1080]+ba/b[height<=1080]/wv*+ba/w';

class GalatYoutube extends Error {
  constructor(pesan, status = 400, kode = 'galat') {
    super(pesan);
    this.status = status;
    this.kode = kode;
  }
}

// ---------- Validasi & sanitasi input ----------
const HOST_YT = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
const RE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Ubah link YouTube (watch, youtu.be, shorts) menjadi URL kanonik. Selain itu → galat. */
function normalisasiUrl(masukan) {
  let s = String(masukan == null ? '' : masukan).trim();
  if (!s || s.length > 500) throw new GalatYoutube('Link YouTube tidak valid. Tempel link seperti https://www.youtube.com/watch?v=… atau https://youtu.be/…', 400, 'link_tidak_valid');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch (_) { u = null; }
  const tidakValid = () => new GalatYoutube('Link YouTube tidak valid. Gunakan link youtube.com/watch, youtu.be, atau youtube.com/shorts.', 400, 'link_tidak_valid');
  if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) throw tidakValid();
  const host = u.hostname.toLowerCase();
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (HOST_YT.has(host)) {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = /^\/shorts\/([^/]+)\/?$/.exec(u.pathname);
      if (m) id = m[1];
    }
  }
  if (!id || !RE_ID.test(id)) throw tidakValid();
  return { id, url: `https://www.youtube.com/watch?v=${id}` };
}

/** "90", "90.5", "1,5", "1:30", "01:02:03" → detik. Kosong/salah → NaN. */
function uraiWaktu(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const s = String(v == null ? '' : v).trim().replace(',', '.');
  if (!s) return NaN;
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s);
  if (!m) return NaN;
  const [jam, menit, detik] = [Number(m[1] || 0), Number(m[2]), parseFloat(m[3])];
  if (detik >= 60 || (m[1] && menit >= 60)) return NaN;
  return jam * 3600 + menit * 60 + detik;
}

const formatWaktu = (d) => {
  const t = Math.max(0, Math.round(Number(d) || 0));
  const j = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, '0');
  return j ? `${j}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

/** Validasi rentang klip terhadap durasi video. Mengembalikan { mulai, durasi } dalam detik. */
function validasiRentang(mulaiMentah, durasiMentah, durasiVideo) {
  const mulai = uraiWaktu(mulaiMentah === '' || mulaiMentah == null ? 0 : mulaiMentah);
  const durasi = uraiWaktu(durasiMentah);
  if (!Number.isFinite(mulai) || mulai < 0) throw new GalatYoutube('Format "Mulai dari" salah. Gunakan detik (mis. 75) atau mm:ss (mis. 1:15).');
  if (!Number.isFinite(durasi) || durasi <= 0) throw new GalatYoutube('Format "Durasi klip" salah. Gunakan detik (mis. 30) atau mm:ss (mis. 0:30).');
  if (durasi < 1) throw new GalatYoutube('Durasi klip minimal 1 detik.');
  if (durasi > BATAS.klipMaks) throw new GalatYoutube(`Durasi klip terlalu panjang: maksimal ${BATAS.klipMaks} detik.`, 400, 'terlalu_panjang');
  if (durasiVideo) {
    if (mulai >= durasiVideo) throw new GalatYoutube(`"Mulai dari" melewati akhir video (durasi video ${formatWaktu(durasiVideo)}).`);
    if (mulai + durasi > durasiVideo + 0.5) throw new GalatYoutube(`Klip melewati akhir video. Dari ${formatWaktu(mulai)}, durasi maksimal ${Math.floor(durasiVideo - mulai)} detik.`);
  }
  return { mulai: +mulai.toFixed(2), durasi: +Math.min(durasi, durasiVideo ? durasiVideo - mulai : durasi).toFixed(2) };
}

// ---------- Pesan galat yt-dlp → bahasa Indonesia ----------
const KONEKSI_GAGAL = 'Server tidak bisa terhubung ke YouTube. Jaringan ini kemungkinan memblokir YouTube. Coba jaringan lain (mis. hotspot HP) atau VPN, lalu ulangi.';

function klasifikasiGalat(teks) {
  const s = String(teks || '');
  const cek = [
    [/private video|video is private/i, 'Video ini private. Hanya video publik atau unlisted yang bisa diambil.', 403, 'private'],
    [/sign in to confirm your age|age[- ]restrict|inappropriate for some users/i, 'Video ini dibatasi umur sehingga tidak bisa diambil tanpa login.', 403, 'dibatasi_umur'],
    [/not (made this video )?available in your country|geo.?restrict|blocked it in your country|not available from your location/i, 'Video ini dibatasi wilayah dan tidak tersedia dari lokasi server.', 403, 'dibatasi_wilayah'],
    [/members[- ]only|join this channel/i, 'Video ini khusus anggota channel sehingga tidak bisa diambil.', 403, 'khusus_anggota'],
    [/sign in to confirm you.?re not a bot|HTTP Error 429|too many requests/i, 'YouTube sementara menolak permintaan dari server ini. Coba lagi beberapa menit lagi.', 503, 'ditolak_youtube'],
    [/is live|live event|premieres in|this live/i, 'Siaran langsung atau premiere belum bisa diambil. Tunggu sampai videonya selesai.', 400, 'siaran_langsung'],
    [/larger than max-filesize|file is larger/i, 'Ukuran berkas melebihi batas. Pilih durasi klip yang lebih pendek.', 413, 'terlalu_besar'],
    [/WinError 10061|10060|connection refused|actively refused|network is unreachable|no route to host|getaddrinfo failed|name resolution/i, KONEKSI_GAGAL, 502, 'koneksi_gagal'],
    [/incomplete youtube id|is not a valid url|unsupported url|invalid url/i, 'Link YouTube tidak valid.', 400, 'link_tidak_valid'],
    [/video unavailable|has been removed|no longer available|does not exist|account associated with this video has been terminated/i, 'Video tidak tersedia (mungkin sudah dihapus atau link salah).', 404, 'tidak_tersedia'],
    [/unable to download|requested format is not available|ffmpeg.*(error|failed)|connection|timed out|getaddrinfo|network/i, 'Video gagal diunduh. Periksa koneksi internet server lalu coba lagi.', 502, 'gagal_unduh'],
  ];
  for (const [re, pesan, status, kode] of cek) if (re.test(s)) return new GalatYoutube(pesan, status, kode);
  return new GalatYoutube('Video gagal diunduh dari YouTube. Coba lagi atau gunakan video lain.', 502, 'gagal_unduh');
}

// ---------- Menjalankan yt-dlp ----------
let perintahCache = null; // { cmd, awal: [], jsRuntime: bool } atau { gagal: waktu }

function jalankanMentah(cmd, args, { timeoutMs = 30000 } = {}) {
  return new Promise((resolve) => {
    let out = '';
    let p;
    try { p = spawn(cmd, args, { windowsHide: true }); } catch (e) { return resolve({ code: -1, out: '', err: e.message }); }
    const t = setTimeout(() => hentikan(p), timeoutMs);
    p.stdout.on('data', (d) => { out = (out + d).slice(-200000); });
    p.stderr.on('data', () => {});
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, out, err: e.message }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out }); });
  });
}

/** Cari cara menjalankan yt-dlp: YTDLP_PATH, "yt-dlp" di PATH, atau modul Python. Hasil disimpan sementara. */
async function cariYtdlp() {
  if (perintahCache && !perintahCache.gagal) return perintahCache;
  if (perintahCache && perintahCache.gagal && Date.now() - perintahCache.gagal < 30000) return null;
  const env = process.env.YTDLP_PATH;
  const calon = [];
  if (env) {
    if (/\.js$/i.test(env)) calon.push([process.execPath, [env]]);
    else if (/\.py$/i.test(env)) calon.push(['python', [env]]);
    else calon.push([env, []]);
  } else {
    calon.push(['yt-dlp', []], ['python', ['-m', 'yt_dlp']], ['python3', ['-m', 'yt_dlp']], ['py', ['-m', 'yt_dlp']]);
  }
  for (const [cmd, awal] of calon) {
    const r = await jalankanMentah(cmd, [...awal, '--version'], { timeoutMs: 20000 });
    if (r.code === 0 && r.out.trim()) {
      const bantu = await jalankanMentah(cmd, [...awal, '--help'], { timeoutMs: 20000 });
      perintahCache = { cmd, awal, versi: r.out.trim().split(/\s+/)[0], jsRuntime: /--js-runtimes/.test(bantu.out) };
      return perintahCache;
    }
  }
  perintahCache = { gagal: Date.now() };
  return null;
}

// Hentikan proses beserta anak-anaknya (yt-dlp memanggil ffmpeg).
function hentikan(p) {
  if (!p || p.exitCode != null) return;
  if (process.platform === 'win32' && p.pid) spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }).on('error', () => p.kill());
  else p.kill('SIGKILL');
}

/** Opsi dasar yang selalu dipakai: abaikan berkas config pengguna (mencegah --exec dsb.), tanpa playlist. */
function argDasar(y) {
  // Peringatan tidak dimatikan agar alasan gagal tersambung (mis. WinError 10061) ikut tertangkap.
  const a = ['--ignore-config', '--no-playlist', '--no-color', '--socket-timeout', '20', '--retries', '2', '--extractor-retries', '1'];
  if (y.jsRuntime && process.env.YTDLP_JS_RUNTIME !== '') a.push('--js-runtimes', process.env.YTDLP_JS_RUNTIME || `node:${process.execPath}`);
  return a;
}

/**
 * Jalankan yt-dlp. url selalu argumen terakhir setelah "--".
 * onBaris dipanggil untuk tiap baris stdout/stderr (untuk progres).
 */
async function ytdlp(opsi, url, { timeoutMs, onBaris, onProses } = {}) {
  const y = await cariYtdlp();
  if (!y) throw new GalatYoutube('yt-dlp belum terpasang di server. Pasang dulu (lihat README bagian "Sumber video dari YouTube").', 503, 'ytdlp_tidak_ada');
  const args = [...y.awal, ...argDasar(y), ...opsi, '--', url];
  return new Promise((resolve, reject) => {
    const p = spawn(y.cmd, args, { windowsHide: true });
    if (onProses) onProses(p);
    let out = '';
    let err = '';
    let habis = false;
    const t = setTimeout(() => { habis = true; hentikan(p); }, timeoutMs || BATAS.waktuInfo());
    const baris = (buf, sisa) => {
      const potongan = (sisa + buf).split(/\r|\n/);
      const akhir = potongan.pop();
      if (onBaris) for (const b of potongan) if (b.trim()) onBaris(b);
      return akhir;
    };
    let sisaOut = '';
    let sisaErr = '';
    p.stdout.on('data', (d) => { const s = d.toString(); out += s; if (out.length > 20e6) hentikan(p); sisaOut = baris(s, sisaOut); });
    let ditolak = 0;
    p.stderr.on('data', (d) => {
      const s = d.toString();
      err = (err + s).slice(-20000);
      sisaErr = baris(s, sisaErr);
      // Koneksi ditolak berulang = jaringan memblokir YouTube; tidak perlu menunggu timeout.
      ditolak += (s.match(/WinError 1006[01]|actively refused|Connection refused|Network is unreachable/gi) || []).length;
      if (ditolak >= 2 && !p.dihentikan) { p.dihentikan = new GalatYoutube(KONEKSI_GAGAL, 502, 'koneksi_gagal'); hentikan(p); }
    });
    p.on('error', (e) => { clearTimeout(t); perintahCache = null; reject(new GalatYoutube(`yt-dlp tidak bisa dijalankan: ${e.message}`, 503, 'ytdlp_tidak_ada')); });
    p.on('close', (code) => {
      clearTimeout(t);
      if (habis) {
        // Bila yt-dlp sempat mencatat gagal tersambung, masalahnya jaringan, bukan panjang klip.
        if (/10061|10060|refused|unreachable|timed out|getaddrinfo|connection/i.test(err)) return reject(new GalatYoutube(KONEKSI_GAGAL, 504, 'waktu_habis'));
        return reject(new GalatYoutube('Waktu habis saat menghubungi YouTube. Coba lagi atau pilih durasi klip yang lebih pendek.', 504, 'waktu_habis'));
      }
      if (p.dihentikan) return reject(p.dihentikan);
      if (code === 0) return resolve({ out, err });
      const barisGalat = err.split('\n').filter((l) => /ERROR/i.test(l)).join('\n');
      const g = klasifikasiGalat((barisGalat || err) + '\n' + out);
      g.detail = err.split('\n').filter((l) => /ERROR/i.test(l)).slice(-2).join(' | ').slice(0, 400);
      return reject(g);
    });
  });
}

// ---------- Info video (tanpa mengunduh) ----------
const cacheInfo = new Map(); // id → { waktu, data }
const UMUR_CACHE = 10 * 60 * 1000;

function pilihThumbnail(j, id) {
  const t = String(j.thumbnail || '');
  try {
    const u = new URL(t);
    if (u.protocol === 'https:' && /(^|\.)(ytimg\.com|ggpht\.com|googleusercontent\.com)$/.test(u.hostname)) return t;
  } catch (_) { /* pakai bawaan */ }
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

// Subtitle selalu diutamakan berbahasa Indonesia: manual id → otomatis id asli → terjemahan otomatis YouTube ke id.
// Bahasa lain hanya dipakai bila YouTube sama sekali tidak menyediakan versi Indonesia.
function pilihSubtitle(j) {
  const manual = Object.keys(j.subtitles || {}).filter((k) => k !== 'live_chat');
  const auto = Object.keys(j.automatic_captions || {});
  const awalan = (daftar, kode) => daftar.find((k) => k === kode) || daftar.find((k) => k.startsWith(kode + '-') && !k.endsWith('-orig'));
  const m = awalan(manual, 'id');
  if (m) return { bahasa: m, otomatis: false };
  const a = auto.find((k) => k === 'id-orig') || awalan(auto, 'id');
  if (a) return { bahasa: a, otomatis: true };
  const mLain = awalan(manual, 'en') || manual[0];
  if (mLain) return { bahasa: mLain, otomatis: false };
  const aLain = auto.find((k) => k.endsWith('-orig')) || awalan(auto, 'en');
  return aLain ? { bahasa: aLain, otomatis: true } : null;
}

async function info(urlMentah) {
  const { id, url } = normalisasiUrl(urlMentah);
  const c = cacheInfo.get(id);
  if (c && Date.now() - c.waktu < UMUR_CACHE) return c.data;
  const { out } = await ytdlp(['-f', FORMAT, '--dump-json', '--skip-download'], url, { timeoutMs: BATAS.waktuInfo() });
  let j;
  try { j = JSON.parse(out.trim().split('\n').pop()); } catch (_) { throw new GalatYoutube('Info video dari YouTube tidak bisa dibaca. Coba lagi.', 502, 'gagal_unduh'); }
  if (j.is_live || j.live_status === 'is_live' || j.live_status === 'is_upcoming') throw new GalatYoutube('Siaran langsung atau premiere belum bisa diambil. Tunggu sampai videonya selesai.', 400, 'siaran_langsung');
  const durasi = Number(j.duration) || 0;
  if (!durasi) throw new GalatYoutube('Durasi video tidak diketahui sehingga tidak bisa dipotong.', 400, 'tidak_tersedia');
  if (durasi > BATAS.videoMaks()) throw new GalatYoutube(`Video terlalu panjang (${formatWaktu(durasi)}). Maksimal ${formatWaktu(BATAS.videoMaks())}.`, 400, 'terlalu_panjang');
  const sub = pilihSubtitle(j);
  // Grafik "paling sering diputar ulang" (tidak semua video punya); nilai 0..1 per potongan waktu.
  const heat = (Array.isArray(j.heatmap) ? j.heatmap : [])
    .map((h) => ({ a: +h.start_time, b: +h.end_time, v: +h.value }))
    .filter((h) => Number.isFinite(h.a) && Number.isFinite(h.b) && Number.isFinite(h.v) && h.b > h.a);
  const data = {
    id, url,
    title: String(j.title || 'Video YouTube').slice(0, 200),
    duration: durasi,
    thumbnail: pilihThumbnail(j, id),
    channel: String(j.channel || j.uploader || '').slice(0, 120),
    lebar: Number(j.width) || null, tinggi: Number(j.height) || null,
    subtitle: sub ? { tersedia: true, otomatis: sub.otomatis, bahasa: sub.bahasa } : { tersedia: false },
    paling_diputar: heat.length > 0,
    _aliran: Array.isArray(j.requested_formats) ? j.requested_formats.length : 1,
    _heatmap: heat.slice(0, 500),
  };
  if (cacheInfo.size > 200) cacheInfo.delete(cacheInfo.keys().next().value);
  cacheInfo.set(id, { waktu: Date.now(), data });
  return data;
}

const infoPublik = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('_')));

// ---------- Direktori sementara ----------
function dirSementara() {
  const d = path.join(DIR_SEMENTARA(), `yt-${crypto.randomBytes(8).toString('hex')}`);
  fs.mkdirSync(d, { recursive: true });
  return d;
}
const hapusDir = (d) => { if (d) fs.rmSync(d, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); };
function ukuranDir(d) {
  try { return fs.readdirSync(d).reduce((s, f) => s + (fs.statSync(path.join(d, f)).size || 0), 0); } catch (_) { return 0; }
}
/** Hapus sisa folder sementara YouTube (mis. server mati saat mengunduh). */
function bersihkanSisa() {
  try {
    for (const f of fs.readdirSync(DIR_SEMENTARA())) if (/^yt-[0-9a-f]{16}$/.test(f)) hapusDir(path.join(DIR_SEMENTARA(), f));
  } catch (_) { /* folder belum ada */ }
}

// ---------- Unduh sebagian video ----------
/**
 * Unduh HANYA rentang [mulai, mulai+durasi] (maks. 1080p, mp4) ke folder `dir`.
 * onProgres(0..1). Mengembalikan path berkas mp4.
 */
async function unduhBagian({ info: inf, mulai, durasi, dir, onProgres, onProses }) {
  const akhir = mulai + durasi;
  const aliran = Math.max(1, inf._aliran || 1);
  const batasUkuran = BATAS.ukuranMaks();
  let tahap = 0;
  let waktuTerakhir = 0;
  let terbaik = 0;
  let proses = null;
  const lapor = (f) => { const v = Math.max(terbaik, Math.min(0.99, f)); terbaik = v; if (onProgres) onProgres(v); };
  // Pantau ukuran folder: --max-filesize tidak berlaku untuk unduhan per-bagian (lewat ffmpeg).
  const pantau = setInterval(() => {
    if (ukuranDir(dir) > batasUkuran && proses) {
      proses.dihentikan = new GalatYoutube(`Ukuran unduhan melebihi batas ${Math.round(batasUkuran / 1048576)} MB. Pilih durasi klip yang lebih pendek.`, 413, 'terlalu_besar');
      hentikan(proses);
    }
  }, 1500);
  try {
    await ytdlp([
      '-f', FORMAT, '-S', 'vcodec:h264,res:1080,acodec:m4a',
      '--download-sections', `*${mulai.toFixed(2)}-${akhir.toFixed(2)}`, '--force-keyframes-at-cuts',
      '--merge-output-format', 'mp4', '--remux-video', 'mp4',
      '--max-filesize', `${Math.round(batasUkuran / 1048576)}M`,
      '--ffmpeg-location', process.env.YTDLP_FFMPEG || ffmpegPath,
      '--no-part', '--no-mtime', '--no-cache-dir', '--newline', '--progress',
      '-P', dir, '-o', 'klip.%(ext)s',
    ], inf.url, {
      timeoutMs: BATAS.waktuUnduh(),
      onProses: (p) => { proses = p; if (onProses) onProses(p); },
      onBaris: (b) => {
        // Progres ffmpeg (unduh per-bagian): time=HH:MM:SS.xx; tiap aliran (video/audio) diunduh bergantian.
        const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(b);
        if (m) {
          const t = +m[1] * 3600 + +m[2] * 60 + +m[3];
          if (t + 1 < waktuTerakhir) tahap = Math.min(aliran - 1, tahap + 1);
          waktuTerakhir = t;
          lapor((tahap + Math.min(1, t / durasi)) / aliran);
          return;
        }
        const p = /\[download\]\s+(\d+(?:\.\d+)?)%/.exec(b);
        if (p) lapor(+p[1] / 100);
      },
    });
  } finally {
    clearInterval(pantau);
  }
  const berkas = fs.readdirSync(dir).filter((f) => /\.(mp4|mkv|webm|mov)$/i.test(f)).map((f) => path.join(dir, f));
  if (!berkas.length) throw new GalatYoutube('Video gagal diunduh: berkas hasil tidak ditemukan.', 502, 'gagal_unduh');
  const hasil = berkas.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
  if (fs.statSync(hasil).size > batasUkuran) throw new GalatYoutube('Ukuran unduhan melebihi batas. Pilih durasi klip yang lebih pendek.', 413, 'terlalu_besar');
  if (onProgres) onProgres(1);
  return hasil;
}

// ---------- Subtitle otomatis ----------
const detikVtt = (s) => {
  const b = s.trim().replace(',', '.').split(':').map(Number);
  return b.length === 3 ? b[0] * 3600 + b[1] * 60 + b[2] : b[0] * 60 + b[1];
};
const bersihTeks = (s) => bersihkanBaris(s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()).trim();

/**
 * Ambil baris teks dari WebVTT dalam rentang [mulai, mulai+durasi].
 * Subtitle otomatis YouTube bergulir (baris sebelumnya diulang di cue berikutnya), jadi baris yang sama tidak diulang.
 */
function potongVtt(vtt, mulai, durasi) {
  const akhir = mulai + durasi;
  const hasil = [];
  const terakhir = new Set();
  for (const blok of String(vtt || '').replace(/\r/g, '').split(/\n\n+/)) {
    const baris = blok.split('\n');
    const i = baris.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = baris[i].split('-->').map((x) => detikVtt(x.trim().split(/\s+/)[0]));
    if (!(b > mulai && a < akhir)) continue;
    const sekarang = new Set();
    for (const l of baris.slice(i + 1)) {
      const t = bersihTeks(l);
      if (!t) continue;
      sekarang.add(t);
      if (!terakhir.has(t) && hasil[hasil.length - 1] !== t) hasil.push(t);
    }
    terakhir.clear();
    for (const t of sekarang) terakhir.add(t);
  }
  return hasil.join('\n').slice(0, 2000);
}

/**
 * Waktu per kata dari WebVTT: [{w, a, b}] relatif ke `mulai`, hanya kata yang mulai di dalam rentang klip.
 * Subtitle otomatis YouTube menandai awal tiap kata (`kata<00:00:01.234><c> berikut</c>`); baris tanpa tanda waktu
 * (subtitle manual) disebar sebanding panjang kata di rentang cue-nya.
 */
function kataVtt(vtt, mulai, durasi, maks = 1500) {
  const akhir = mulai + durasi;
  const kata = [];
  const terakhir = new Set();
  let barisAkhir = null;
  const tambah = (teks, a, b) => {
    const k = bersihTeks(teks).split(' ').filter(Boolean);
    const total = k.reduce((s, x) => s + x.length + 1, 0);
    let t = a;
    for (const w of k) { kata.push({ w, a: t }); t += ((b - a) * (w.length + 1)) / total; }
  };
  for (const blok of String(vtt || '').replace(/\r/g, '').split(/\n\n+/)) {
    const baris = blok.split('\n');
    const i = baris.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = baris[i].split('-->').map((x) => detikVtt(x.trim().split(/\s+/)[0]));
    const sekarang = new Set();
    for (const l of baris.slice(i + 1)) {
      const t = bersihTeks(l);
      if (!t) continue;
      sekarang.add(t);
      if (/<\d{2}:\d{2}:\d{2}[.,]\d{3}>/.test(l)) {
        const bagian = l.split(/<(\d{2}:\d{2}:\d{2}[.,]\d{3})>/);
        const mulaiBagian = [a, ...bagian.filter((_, j) => j % 2).map(detikVtt)];
        bagian.filter((_, j) => j % 2 === 0).forEach((tk, j) => tambah(tk, mulaiBagian[j], j + 1 < mulaiBagian.length ? mulaiBagian[j + 1] : b));
      } else if (!terakhir.has(t) && barisAkhir !== t) tambah(t, a, b);
      barisAkhir = t;
    }
    terakhir.clear();
    for (const t of sekarang) terakhir.add(t);
  }
  kata.sort((x, y) => x.a - y.a);
  return kata.map((k, i) => ({ ...k, b: Math.min(i + 1 < kata.length ? kata[i + 1].a : k.a + 0.8, k.a + 1.2) }))
    .filter((k) => k.a >= mulai - 0.05 && k.a < akhir)
    .map((k) => ({ w: k.w, a: +Math.max(0, k.a - mulai).toFixed(3), b: +Math.min(durasi, k.b - mulai).toFixed(3) }))
    .slice(0, maks);
}

/** Unduh berkas subtitle WebVTT lengkap (manual/otomatis). Mengembalikan isinya. */
async function unduhVtt(inf) {
  const sub = inf.subtitle;
  if (!sub || !sub.tersedia) throw new GalatYoutube('Video ini tidak punya subtitle (manual maupun otomatis) di YouTube.', 404, 'tanpa_subtitle');
  const dir = dirSementara();
  try {
    await ytdlp(['--skip-download', sub.otomatis ? '--write-auto-subs' : '--write-subs', '--sub-langs', sub.bahasa, '--sub-format', 'vtt', '--no-cache-dir', '-P', dir, '-o', 'sub'], inf.url, { timeoutMs: BATAS.waktuInfo() });
    const f = fs.readdirSync(dir).find((x) => x.endsWith('.vtt'));
    if (!f) throw new GalatYoutube('Subtitle gagal diambil dari YouTube.', 502, 'gagal_unduh');
    return fs.readFileSync(path.join(dir, f), 'utf8');
  } finally {
    hapusDir(dir);
  }
}

/** Transkrip + waktu per kata untuk rentang klip dari isi VTT. null bila rentang itu tanpa ucapan. */
function subtitleRentang(vtt, mulai, durasi) {
  const teks = potongVtt(vtt, mulai, durasi);
  return teks ? { transkrip: teks, kata: kataVtt(vtt, mulai, durasi) } : null;
}

async function ambilSubtitle({ url, mulai, durasi, info: infoAda = null }) {
  const inf = infoAda || await info(url);
  const r = validasiRentang(mulai, durasi, inf.duration);
  const sub = inf.subtitle;
  const hasil = subtitleRentang(await unduhVtt(inf), r.mulai, r.durasi);
  if (!hasil) throw new GalatYoutube('Tidak ada ucapan bersubtitle pada rentang klip ini.', 404, 'tanpa_subtitle');
  return { transkrip: hasil.transkrip, bahasa: sub.bahasa.replace(/-orig$/, ''), otomatis: sub.otomatis, kata: hasil.kata };
}

// ---------- Job latar belakang ----------
const jobs = new Map();
let unduhAktif = 0;
const UMUR_JOB = 2 * 3600 * 1000;

function rapikanJob() {
  const kini = Date.now();
  for (const [id, j] of jobs) if (kini - j.dibuat > UMUR_JOB) jobs.delete(id);
}

const SIBUK = ['antre', 'menganalisis', 'mengunduh'];

/**
 * Buat job: unduh bagian video lalu serahkan ke `teruskan(file)` (pipeline Potong Klip yang sudah ada),
 * yang harus mengembalikan proyek. File sementara selalu dihapus setelah selesai/gagal.
 */
function buatJob({ pemilik, info: inf, mulai, durasi, teruskan }) {
  rapikanJob();
  if ([...jobs.values()].some((j) => j.pemilik === pemilik && SIBUK.includes(j.tahap))) {
    throw new GalatYoutube('Masih ada video YouTube yang sedang diunduh. Tunggu sampai selesai.', 429, 'sibuk');
  }
  if (unduhAktif >= BATAS.unduhSerentak()) throw new GalatYoutube('Server sedang sibuk mengunduh video lain. Coba lagi sebentar lagi.', 429, 'sibuk');
  const job = { id: crypto.randomBytes(9).toString('base64url'), pemilik, tahap: 'mengunduh', progres_unduh: 0, galat: null, kode: null, proyek_id: null, dibuat: Date.now(), video: infoPublik(inf), mulai, durasi };
  jobs.set(job.id, job);
  unduhAktif += 1;
  (async () => {
    const dir = dirSementara();
    let dilepas = false;
    const lepas = () => { if (!dilepas) { dilepas = true; unduhAktif -= 1; } };
    try {
      const file = await unduhBagian({ info: inf, mulai, durasi, dir, onProgres: (f) => { job.progres_unduh = f; } });
      lepas();
      job.tahap = 'memotong';
      const p = await teruskan(file);
      job.proyek_id = p.id;
    } catch (e) {
      job.tahap = 'gagal';
      job.galat = e.message;
      job.kode = e.kode || 'gagal';
      if (!(e instanceof GalatYoutube) && !e.status) console.error('[youtube]', e);
    } finally {
      lepas();
      hapusDir(dir);
    }
  })();
  return job;
}

/**
 * Job "Pilihkan otomatis": analisis subtitle + grafik paling sering diputar ulang untuk memilih `jumlah` bagian
 * terbaik berdurasi `durasi`, lalu unduh tiap bagian berurutan dan serahkan ke
 * `teruskan(file, klip, {transkrip, kata})` yang mengembalikan proyek.
 */
function buatJobSorotan({ pemilik, info: inf, durasi, jumlah, teruskan }) {
  rapikanJob();
  if ([...jobs.values()].some((j) => j.pemilik === pemilik && SIBUK.includes(j.tahap))) {
    throw new GalatYoutube('Masih ada video YouTube yang sedang diproses. Tunggu sampai selesai.', 429, 'sibuk');
  }
  if (unduhAktif >= BATAS.unduhSerentak()) throw new GalatYoutube('Server sedang sibuk mengunduh video lain. Coba lagi sebentar lagi.', 429, 'sibuk');
  const job = { id: crypto.randomBytes(9).toString('base64url'), jenis: 'sorotan', pemilik, tahap: 'menganalisis', galat: null, kode: null, dibuat: Date.now(), video: infoPublik(inf), durasi, jumlah, sumber_analisis: [], klip: [] };
  jobs.set(job.id, job);
  unduhAktif += 1;
  (async () => {
    try {
      let vtt = null;
      if (inf.subtitle && inf.subtitle.tersedia) {
        try { vtt = await unduhVtt(inf); } catch (e) { if (!(e instanceof GalatYoutube)) throw e; }
      }
      const kata = vtt ? kataVtt(vtt, 0, inf.duration + 1, 100000) : null;
      const heat = inf._heatmap && inf._heatmap.length ? inf._heatmap : null;
      if (heat) job.sumber_analisis.push('paling_diputar');
      if (kata && kata.length >= sorotan.MIN_KATA) job.sumber_analisis.push('subtitle');
      const pilihan = sorotan.pilihSorotan({ durasiVideo: inf.duration, durasi, jumlah, kata, heat });
      job.klip = pilihan.map((p, i) => ({ no: i + 1, mulai: p.mulai, durasi: p.durasi, skor: p.skor, alasan: p.alasan, cuplikan: p.cuplikan, tahap: 'antre', progres_unduh: 0, proyek_id: null, galat: null }));
      job.tahap = 'mengunduh';
      for (const k of job.klip) {
        const dir = dirSementara();
        try {
          k.tahap = 'mengunduh';
          const file = await unduhBagian({ info: inf, mulai: k.mulai, durasi: k.durasi, dir, onProgres: (f) => { k.progres_unduh = f; } });
          k.tahap = 'memotong';
          const p = await teruskan(file, k, (vtt && subtitleRentang(vtt, k.mulai, k.durasi)) || { transkrip: '', kata: [] });
          k.proyek_id = p.id;
        } catch (e) {
          k.tahap = 'gagal';
          k.galat = e.message;
          if (!(e instanceof GalatYoutube) && !e.status) console.error('[youtube sorotan]', e);
        } finally {
          hapusDir(dir);
        }
      }
      if (job.klip.every((k) => k.tahap === 'gagal')) {
        job.tahap = 'gagal';
        job.galat = job.klip[0] ? job.klip[0].galat : 'Tidak ada bagian yang bisa dipilih.';
        job.kode = 'gagal';
      } else job.tahap = 'selesai';
    } catch (e) {
      job.tahap = 'gagal';
      job.galat = e.message;
      job.kode = e.kode || 'gagal';
      if (!(e instanceof GalatYoutube) && !e.status) console.error('[youtube sorotan]', e);
    } finally {
      unduhAktif -= 1;
    }
  })();
  return job;
}

const ambilJob = (id, pemilik) => {
  const j = jobs.get(String(id || ''));
  return j && j.pemilik === pemilik ? j : null;
};

// ---------- Pembatas laju sederhana (per pengguna/IP, di memori) ----------
function pembatasLaju({ jendelaMs, maks, nama }) {
  const catatan = new Map();
  return (req, res, next) => {
    const k = req.pengguna ? `u:${req.pengguna.id}` : `ip:${req.ip}`;
    const kini = Date.now();
    if (catatan.size > 5000) for (const [kk, arr] of catatan) if (!arr.length || kini - arr[arr.length - 1] > jendelaMs) catatan.delete(kk);
    const arr = (catatan.get(k) || []).filter((t) => kini - t < jendelaMs);
    if (arr.length >= maks) {
      const tunggu = Math.max(1, Math.ceil((jendelaMs - (kini - arr[0])) / 1000));
      res.set('Retry-After', String(tunggu));
      return res.status(429).json({ galat: `Terlalu banyak permintaan ${nama}. Coba lagi dalam ${tunggu} detik.` });
    }
    arr.push(kini);
    catatan.set(k, arr);
    return next();
  };
}

module.exports = {
  GalatYoutube, normalisasiUrl, uraiWaktu, formatWaktu, validasiRentang, klasifikasiGalat, potongVtt, kataVtt,
  info, infoPublik, pilihSubtitle, unduhBagian, unduhVtt, subtitleRentang, ambilSubtitle, buatJob, buatJobSorotan, ambilJob, pembatasLaju, bersihkanSisa, cariYtdlp, BATAS,
  _reset: () => { perintahCache = null; cacheInfo.clear(); jobs.clear(); unduhAktif = 0; },
};
