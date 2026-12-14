// Registri penyedia video. Pilih lewat VIDEO_PROVIDER di .env.
// Untuk menambah penyedia baru: buat kelas turunan VideoProvider lalu panggil daftarkanPenyedia().
const { videoConfig } = require('../../config');
const { VideoProvider } = require('./base');

const registri = {
  demo: () => require('./demo'),
  replicate: () => require('./replicate'),
  fal: () => require('./fal'),
  http: () => require('./http'),
};

function daftarkanPenyedia(nama, muatKelas) {
  registri[nama.toLowerCase()] = muatKelas;
}

function buatPenyedia(cfg = videoConfig()) {
  const muat = registri[cfg.provider];
  if (!muat) throw new Error(`Penyedia video "${cfg.provider}" tidak dikenal. Pilihan: ${Object.keys(registri).join(', ')}`);
  let alasan = null;
  if (cfg.provider !== 'demo') {
    if (!cfg.apiKey && cfg.provider !== 'http') alasan = 'VIDEO_API_KEY belum diisi';
    else if (cfg.provider === 'http' && !cfg.apiUrl) alasan = 'VIDEO_API_URL belum diisi';
    else if (!cfg.model && cfg.provider !== 'http') alasan = 'VIDEO_MODEL belum diisi';
  } else {
    alasan = 'VIDEO_PROVIDER=demo';
  }
  if (alasan && cfg.provider !== 'demo') {
    const Demo = registri.demo();
    const p = new Demo({ ...cfg, provider: 'demo' });
    p.alasanDemo = `${alasan}; memakai mode demo`;
    return p;
  }
  const Kelas = muat();
  const p = new Kelas(cfg);
  if (alasan) p.alasanDemo = alasan;
  return p;
}

module.exports = { buatPenyedia, daftarkanPenyedia, VideoProvider, penyediaTersedia: () => Object.keys(registri) };
