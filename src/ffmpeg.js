const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;

// Satu proses render berat dalam satu waktu agar komputer tidak kewalahan.
let antrean = Promise.resolve();
function lajurRender(fn) {
  const hasil = antrean.then(fn, fn);
  antrean = hasil.catch(() => {});
  return hasil;
}

function run(args, { cwd, onProgress, total } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-nostdin', '-y', ...args], { cwd, windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => {
      const s = d.toString();
      err = (err + s).slice(-6000);
      if (onProgress && total) {
        const m = /time=(\d+):(\d+):(\d+\.\d+)/.exec(s);
        if (m) onProgress(Math.min(1, (+m[1] * 3600 + +m[2] * 60 + +m[3]) / total));
      }
    });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg gagal (kode ${code}): ${err.split('\n').slice(-6).join(' | ')}`));
    });
  });
}

function runBuffer(args, { cwd } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-nostdin', '-loglevel', 'error', ...args], { cwd, windowsHide: true });
    const chunks = [];
    let err = '';
    p.stdout.on('data', (d) => chunks.push(d));
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg: ' + err.slice(-500)))));
  });
}

function probe(file) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffprobePath, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], { windowsHide: true });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error('ffprobe: ' + err));
      const j = JSON.parse(out);
      const v = (j.streams || []).find((s) => s.codec_type === 'video');
      const a = (j.streams || []).find((s) => s.codec_type === 'audio');
      // Video ponsel sering disimpan mendatar dengan metadata rotasi ±90°: rasio tampil memperhitungkannya.
      const sd = v && (v.side_data_list || []).find((s) => s.rotation != null);
      const rot = Math.abs(Number(sd ? sd.rotation : v && v.tags && v.tags.rotate) || 0) % 180;
      resolve({
        durasi: parseFloat(j.format && j.format.duration) || 0,
        lebar: v ? v.width : 0,
        tinggi: v ? v.height : 0,
        rasio: v && v.width && v.height ? (rot === 90 ? v.height / v.width : v.width / v.height) : 0,
        adaVideo: !!v,
        adaAudio: !!a,
      });
    });
  });
}

// Ambil satu bingkai sebagai piksel mentah (untuk evaluasi kemiripan klip).
function ambilBingkai(file, detik, w, h, pixFmt = 'rgb24') {
  const args = [];
  if (detik > 0) args.push('-ss', String(detik));
  args.push('-i', file, '-frames:v', '1', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', pixFmt, 'pipe:1');
  return runBuffer(args);
}

module.exports = { run, runBuffer, probe, ambilBingkai, lajurRender, ffmpegPath };
