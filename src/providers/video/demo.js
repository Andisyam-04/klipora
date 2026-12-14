// Penyedia demo: TIDAK memanggil AI. Membuat klip gerak halus dari bingkai awal (foto asli)
// dengan FFmpeg dan memberi label "DATA CONTOH". Dipakai saat API video belum dikonfigurasi.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { VideoProvider } = require('./base');
const ff = require('../../ffmpeg');
const { ASSETS_DIR, RENDER_W, RENDER_H, FPS } = require('../../config');

const jobs = new Map();
let urut = 0;

class DemoProvider extends VideoProvider {
  get nama() { return 'demo'; }
  get demo() { return true; }

  info() {
    return { ...super.info(), model: 'demo-lokal (bukan AI, data contoh)' };
  }

  apakahMelenceng() {
    const d = String(this.cfg.demoDrift || '0');
    if (d === '1' || d === 'selalu') return true;
    if (d === 'random') return Math.random() < 0.5;
    if (d === 'pertama') return urut % 2 === 1; // percobaan pertama melenceng, buat ulang berhasil
    return false;
  }

  async kirim({ gambarPath, detik }) {
    urut += 1;
    const id = `demo_${Date.now()}_${urut}`;
    const out = path.join(os.tmpdir(), `${id}.mp4`);
    const job = { id, mulai: Date.now(), selesai: false, galat: null, out };
    jobs.set(id, job);
    const frames = Math.round(detik * FPS);
    const melenceng = this.apakahMelenceng();
    // Melenceng = simulasi model yang mengubah warna & bentuk produk (untuk menguji evaluasi).
    const ubah = melenceng ? ',hue=h=150:s=1.8,hflip,crop=iw*0.6:ih*0.6,scale=' + RENDER_W + ':' + RENDER_H : '';
    const vf = [
      `scale=${RENDER_W * 2}:${RENDER_H * 2}`,
      `zoompan=z='1+0.06*on/${frames}':x='iw/2-(iw/zoom/2)+on*0.15':y='ih/2-(ih/zoom/2)':d=${frames}:s=${RENDER_W}x${RENDER_H}:fps=${FPS}`,
      `eq=brightness='0.025*sin(2*PI*t/2.5)':eval=frame${ubah}`,
      "drawtext=fontfile=Poppins-SemiBold.ttf:text='KLIP AI DEMO - DATA CONTOH':fontsize=22:fontcolor=white@0.85:box=1:boxcolor=black@0.45:boxborderw=8:x=w-tw-24:y=h-th-150",
      'format=yuv420p',
    ].join(',');
    ff.run(['-loop', '1', '-i', gambarPath, '-vf', vf, '-t', String(detik), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-an', out], { cwd: path.join(ASSETS_DIR, 'fonts') })
      .then(() => { job.selesai = true; })
      .catch((e) => { job.galat = e.message; });
    return { ref: { id } };
  }

  async cekStatus(ref) {
    const job = jobs.get(ref.id);
    if (!job) return { status: 'gagal', progres: 0, galat: 'Tugas demo tidak ditemukan (server dimulai ulang?)' };
    if (job.galat) return { status: 'gagal', progres: 0, galat: job.galat };
    const lewat = Date.now() - job.mulai;
    const progres = Math.min(0.95, lewat / Math.max(1, this.cfg.demoDelayMs));
    if (job.selesai && lewat >= this.cfg.demoDelayMs) return { status: 'berhasil', progres: 1, urlHasil: 'file://' + job.out };
    return { status: lewat < 500 ? 'antre' : 'berjalan', progres };
  }

  async unduh(url, tujuan) {
    await super.unduh(url, tujuan);
    try { fs.unlinkSync(url.slice(7)); } catch (_) { /* abaikan */ }
    return tujuan;
  }
}

module.exports = DemoProvider;
