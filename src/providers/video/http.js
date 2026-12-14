// Adaptor HTTP generik untuk layanan image-to-video apa pun (atau proxy buatan sendiri).
// Kontrak:
//   POST {VIDEO_API_URL}        body {model, <image>, <prompt>, <duration>, webhook_url}  -> {id}
//   GET  {VIDEO_API_URL}/{id}   -> {id, status: queued|running|succeeded|failed, progress?, video_url?, error?}
//   Webhook (opsional) mengirim objek yang sama dengan respons GET.
const { VideoProvider, keDataUri, cariUrl } = require('./base');

const PETA = { queued: 'antre', pending: 'antre', running: 'berjalan', processing: 'berjalan', succeeded: 'berhasil', completed: 'berhasil', failed: 'gagal', error: 'gagal', canceled: 'gagal' };

class HttpProvider extends VideoProvider {
  get nama() { return 'http'; }

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.cfg.apiKey) h.Authorization = `Bearer ${this.cfg.apiKey}`;
    return h;
  }

  async kirim({ gambarPath, prompt, detik, negatif, webhookUrl }) {
    const body = { model: this.cfg.model, ...this.bangunInput({ gambarDataUri: keDataUri(gambarPath), prompt, detik, negatif }) };
    if (webhookUrl) body.webhook_url = webhookUrl;
    const j = await this.fetchJson(this.cfg.apiUrl, { method: 'POST', headers: this.headers(), body: JSON.stringify(body) });
    return { ref: { id: j.id } };
  }

  ubah(j) {
    const status = PETA[String(j.status || '').toLowerCase()] || 'berjalan';
    const p = Number(j.progress);
    return { status, progres: Number.isFinite(p) ? (p > 1 ? p / 100 : p) : status === 'berhasil' ? 1 : 0.4, urlHasil: j.video_url || cariUrl(j.output), galat: j.error || null };
  }

  async cekStatus(ref) {
    return this.ubah(await this.fetchJson(`${this.cfg.apiUrl.replace(/\/$/, '')}/${ref.id}`, { headers: this.headers() }));
  }

  parseWebhook(body) {
    if (!body || !body.id) return null;
    return { cocok: (ref) => ref && ref.id === body.id, ...this.ubah(body) };
  }
}

module.exports = HttpProvider;
