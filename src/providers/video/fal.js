// Adaptor fal.ai queue API (https://docs.fal.ai/model-endpoints/queue).
// VIDEO_MODEL = id endpoint, mis. "fal-ai/<model>/image-to-video".
const { VideoProvider, keDataUri, cariUrl } = require('./base');

class FalProvider extends VideoProvider {
  get nama() { return 'fal'; }

  headers() {
    return { Authorization: `Key ${this.cfg.apiKey}`, 'Content-Type': 'application/json' };
  }

  async kirim({ gambarPath, prompt, detik, negatif, webhookUrl }) {
    const input = this.bangunInput({ gambarDataUri: keDataUri(gambarPath), prompt, detik, negatif });
    let url = `https://queue.fal.run/${this.cfg.model}`;
    if (webhookUrl) url += `?fal_webhook=${encodeURIComponent(webhookUrl)}`;
    const j = await this.fetchJson(url, { method: 'POST', headers: this.headers(), body: JSON.stringify(input) });
    return { ref: { id: j.request_id, status_url: j.status_url, response_url: j.response_url } };
  }

  async cekStatus(ref) {
    const s = await this.fetchJson(ref.status_url, { headers: this.headers() });
    if (s.status === 'IN_QUEUE') return { status: 'antre', progres: 0.1 };
    if (s.status === 'IN_PROGRESS') return { status: 'berjalan', progres: 0.5 };
    if (s.status === 'COMPLETED') {
      const r = await this.fetchJson(ref.response_url, { headers: this.headers() });
      const url = cariUrl(r);
      return url ? { status: 'berhasil', progres: 1, urlHasil: url } : { status: 'gagal', progres: 0, galat: r.detail ? JSON.stringify(r.detail) : 'Tidak ada video di respons' };
    }
    return { status: 'gagal', progres: 0, galat: s.error || `status ${s.status}` };
  }

  parseWebhook(body) {
    if (!body || !body.request_id) return null;
    const ok = body.status === 'OK';
    return {
      cocok: (ref) => ref && ref.id === body.request_id,
      status: ok ? 'berhasil' : 'gagal',
      progres: ok ? 1 : 0,
      urlHasil: ok ? cariUrl(body.payload) : null,
      galat: ok ? null : JSON.stringify(body.error || body.payload || 'gagal'),
    };
  }
}

module.exports = FalProvider;
