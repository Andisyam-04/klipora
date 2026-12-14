// Adaptor Replicate (https://replicate.com/docs/reference/http).
// VIDEO_MODEL = "pemilik/nama-model" atau "pemilik/nama-model:versi".
const { VideoProvider, keDataUri, cariUrl } = require('./base');

const PETA = { starting: 'antre', processing: 'berjalan', succeeded: 'berhasil', failed: 'gagal', canceled: 'gagal' };

class ReplicateProvider extends VideoProvider {
  get nama() { return 'replicate'; }

  headers() {
    return { Authorization: `Bearer ${this.cfg.apiKey}`, 'Content-Type': 'application/json' };
  }

  async kirim({ gambarPath, prompt, detik, negatif, webhookUrl }) {
    const input = this.bangunInput({ gambarDataUri: keDataUri(gambarPath), prompt, detik, negatif });
    const [model, versi] = this.cfg.model.split(':');
    const url = versi ? 'https://api.replicate.com/v1/predictions' : `https://api.replicate.com/v1/models/${model}/predictions`;
    const body = versi ? { version: versi, input } : { input };
    if (webhookUrl) {
      body.webhook = webhookUrl;
      body.webhook_events_filter = ['completed'];
    }
    const j = await this.fetchJson(url, { method: 'POST', headers: this.headers(), body: JSON.stringify(body) });
    return { ref: { id: j.id } };
  }

  ubah(j) {
    const status = PETA[j.status] || 'berjalan';
    return { status, progres: status === 'berhasil' ? 1 : status === 'berjalan' ? 0.5 : 0.1, urlHasil: cariUrl(j.output), galat: j.error || null };
  }

  async cekStatus(ref) {
    const j = await this.fetchJson(`https://api.replicate.com/v1/predictions/${ref.id}`, { headers: this.headers() });
    return this.ubah(j);
  }

  parseWebhook(body) {
    if (!body || !body.id) return null;
    return { cocok: (ref) => ref && ref.id === body.id, ...this.ubah(body) };
  }
}

module.exports = ReplicateProvider;
