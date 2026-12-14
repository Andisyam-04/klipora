// Lapisan abstrak penyedia video generatif (image-to-video).
// Semua penyedia memakai antarmuka yang sama, jadi penyedia/model cukup diganti lewat .env.
const fs = require('fs');
const path = require('path');

class VideoProvider {
  constructor(cfg) {
    this.cfg = cfg;
  }
  get nama() { return 'abstrak'; }
  get demo() { return false; }

  info() {
    return {
      penyedia: this.nama,
      model: this.cfg.model || '(bawaan)',
      hargaPerDetik: this.cfg.pricePerSecond,
      mataUang: this.cfg.currency,
      durasiMaksKlip: this.cfg.maxClipSeconds,
      durasiDiizinkan: this.cfg.allowedDurations,
      demo: this.demo,
      alasanDemo: this.alasanDemo || null,
    };
  }

  // Durasi yang ditagih penyedia (beberapa model hanya menerima durasi tertentu, mis. 5 atau 10 detik).
  durasiTagihan(detik) {
    const maks = Math.max(1, this.cfg.maxClipSeconds);
    const allowed = (this.cfg.allowedDurations || []).filter((d) => d <= maks).sort((a, b) => a - b);
    if (allowed.length) return allowed.find((d) => d >= detik) || allowed[allowed.length - 1];
    return Math.min(maks, Math.ceil(detik));
  }

  /** @returns {Promise<{ref:any}>} */
  async kirim() { throw new Error('kirim() belum diimplementasikan'); }
  /** @returns {Promise<{status:'antre'|'berjalan'|'berhasil'|'gagal', progres:number, urlHasil?:string, galat?:string}>} */
  async cekStatus() { throw new Error('cekStatus() belum diimplementasikan'); }
  /** Ubah isi webhook menjadi {cocok(ref), status...}; null jika tidak dikenali. */
  parseWebhook() { return null; }

  async unduh(url, tujuan) {
    if (url.startsWith('file://')) {
      fs.copyFileSync(url.slice(7), tujuan);
      return tujuan;
    }
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Gagal mengunduh klip (${r.status})`);
    fs.writeFileSync(tujuan, Buffer.from(await r.arrayBuffer()));
    return tujuan;
  }

  bangunInput({ gambarDataUri, prompt, detik, negatif }) {
    const c = this.cfg;
    const input = { [c.inputImageKey]: gambarDataUri, [c.inputPromptKey]: prompt };
    if (c.inputDurationKey) input[c.inputDurationKey] = detik;
    if (c.inputNegativeKey && negatif) input[c.inputNegativeKey] = negatif;
    return input;
  }

  async fetchJson(url, opts = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 60000);
    try {
      const r = await fetch(url, { ...opts, signal: ctrl.signal });
      const txt = await r.text();
      let j;
      try { j = JSON.parse(txt); } catch (_) { j = { raw: txt }; }
      if (!r.ok) throw new Error(`${this.nama} HTTP ${r.status}: ${(j.detail || j.error || txt || '').toString().slice(0, 300)}`);
      return j;
    } finally {
      clearTimeout(t);
    }
  }
}

function keDataUri(file) {
  const ext = path.extname(file).toLowerCase().replace('.', '') || 'jpeg';
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  return `data:image/${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}

// Cari URL video pertama di dalam keluaran penyedia (string, array, atau objek bertingkat).
function cariUrl(x) {
  if (!x) return null;
  if (typeof x === 'string') return /^https?:\/\//.test(x) ? x : null;
  if (Array.isArray(x)) {
    for (const v of x) { const u = cariUrl(v); if (u) return u; }
    return null;
  }
  if (typeof x === 'object') {
    for (const k of ['video', 'url', 'video_url', 'videos', 'output']) {
      if (k in x) { const u = cariUrl(x[k]); if (u) return u; }
    }
    for (const v of Object.values(x)) { const u = cariUrl(v); if (u) return u; }
  }
  return null;
}

module.exports = { VideoProvider, keDataUri, cariUrl };
