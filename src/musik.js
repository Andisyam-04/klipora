// Pustaka musik bebas royalti. Lagu bawaan dikomposisi secara prosedural oleh Klipora
// (sintesis gelombang sinus lewat FFmpeg) sehingga tidak memakai sampel/rekaman pihak ketiga
// dan dirilis sebagai CC0. Musik tambahan boleh didaftarkan di assets/music/library.json
// HANYA jika berlisensi (wajib isi "lisensi" dan "sumber").
const fs = require('fs');
const path = require('path');
const { ASSETS_DIR } = require('./config');
const ff = require('./ffmpeg');

const N = { C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88 };

const BAWAAN = [
  { id: 'ceria-pagi', judul: 'Ceria Pagi', suasana: ['ceria', 'hangat', 'promo'], bpm: 104, akor: [['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4']], petik: true, ketuk: false },
  { id: 'semangat-pasar', judul: 'Semangat Pasar', suasana: ['energik', 'semangat', 'diskon'], bpm: 120, akor: [['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4']], petik: true, ketuk: true },
  { id: 'teduh-senja', judul: 'Teduh Senja', suasana: ['tenang', 'minimalis', 'edukasi'], bpm: 70, akor: [['F3', 'A3', 'E4'], ['C4', 'E4', 'G4'], ['D3', 'F3', 'A3'], ['G3', 'B3', 'D4']], petik: false, ketuk: false },
  { id: 'anggun-tenun', judul: 'Anggun Tenun', suasana: ['elegan', 'tenang', 'testimoni'], bpm: 80, akor: [['D3', 'F3', 'C4'], ['G3', 'B3', 'F4'], ['C4', 'E4', 'B4'], ['A3', 'C4', 'G4']], petik: true, ketuk: false },
  { id: 'dapur-hangat', judul: 'Dapur Hangat', suasana: ['hangat', 'resep', 'ceria'], bpm: 92, akor: [['G3', 'B3', 'D4'], ['D3', 'F3', 'A3'], ['E3', 'G3', 'B3'], ['C4', 'E4', 'G4']], petik: true, ketuk: false },
];

const LISENSI_BAWAAN = 'CC0 1.0 (domain publik) — komposisi prosedural Klipora, tanpa sampel pihak ketiga';

function pustaka() {
  const lagu = BAWAAN.map((m) => ({ ...m, lisensi: LISENSI_BAWAAN, sumber: 'Dibuat otomatis oleh Klipora', bawaan: true }));
  const tambahan = path.join(ASSETS_DIR, 'music', 'library.json');
  if (fs.existsSync(tambahan)) {
    try {
      for (const m of JSON.parse(fs.readFileSync(tambahan, 'utf8'))) {
        if (!m.lisensi || !m.sumber || !m.file) continue; // tanpa lisensi jelas = tidak dipakai
        lagu.push({ ...m, suasana: m.suasana || [], bawaan: false });
      }
    } catch (e) {
      console.warn('library.json musik tidak valid:', e.message);
    }
  }
  return lagu;
}

function ekspresi(m) {
  const ketukan = 60 / m.bpm;
  const cd = ketukan * 4;
  const P = cd * m.akor.length;
  const lt = `mod(t,${cd.toFixed(4)})`;
  const env = `(1-exp(-5*${lt}))*(0.55+0.45*exp(-1.2*${lt}))*min(1,(${cd.toFixed(4)}-${lt})*5)`;
  const bagian = m.akor.map((akor, k) => {
    const f = akor.map((n) => N[n]);
    const gate = `gte(mod(t,${P.toFixed(4)}),${(k * cd).toFixed(4)})*lt(mod(t,${P.toFixed(4)}),${((k + 1) * cd).toFixed(4)})`;
    const pad = f.map((x) => `0.09*sin(2*PI*${x}*t)+0.03*sin(2*PI*${(x * 2).toFixed(2)}*t)`).join('+');
    const bass = `0.16*sin(2*PI*${(f[0] / 2).toFixed(2)}*t)`;
    let s = `(${pad}+${bass})*${env}`;
    if (m.petik) {
      const bt = `mod(t,${(ketukan / 2).toFixed(4)})`;
      const idx = `mod(floor(${lt}/${(ketukan / 2).toFixed(4)}),3)`;
      const F = `if(eq(${idx},0),${f[0] * 2},if(eq(${idx},1),${f[1] * 2},${f[2] * 2}))`;
      s += `+0.07*sin(2*PI*${F}*t)*exp(-9*${bt})`;
    }
    return `${gate}*(${s})`;
  });
  let e = bagian.join('+');
  if (m.ketuk) {
    const bt = `mod(t,${ketukan.toFixed(4)})`;
    e += `+0.30*sin(2*PI*(48+70*exp(-30*${bt}))*${bt})*exp(-10*${bt})`;
  }
  return e;
}

function pilih(suasana, gaya) {
  const daftar = pustaka();
  const kunci = [suasana, gaya].filter(Boolean).map((s) => String(s).toLowerCase());
  return daftar.find((m) => kunci.some((k) => m.suasana.includes(k))) || daftar[0];
}

// Hasilkan berkas musik untuk durasi tertentu (disimpan sebagai cache).
// Satu siklus progresi akor disintesis sekali lalu diulang; amplitudo di batas siklus ~0
// (selubung akor & ketukan meluruh) sehingga sambungan tidak terdengar.
async function render(lagu, detik) {
  if (!lagu.bawaan) return path.isAbsolute(lagu.file) ? lagu.file : path.join(ASSETS_DIR, 'music', lagu.file);
  const dir = path.join(ASSETS_DIR, 'music', 'cache');
  fs.mkdirSync(dir, { recursive: true });
  const d = Math.ceil(detik / 15) * 15;
  const out = path.join(dir, `${lagu.id}_${d}.m4a`);
  if (fs.existsSync(out)) return out;
  const siklus = (60 / lagu.bpm) * 4 * lagu.akor.length;
  const loop = path.join(dir, `${lagu.id}_siklus.wav`);
  if (!fs.existsSync(loop)) {
    const tmp = `${loop}.${process.pid}.tmp.wav`;
    await ff.run(['-f', 'lavfi', '-i', `aevalsrc=exprs='${ekspresi(lagu)}':s=44100:d=${siklus.toFixed(4)}`, '-c:a', 'pcm_s16le', tmp]);
    fs.renameSync(tmp, loop);
  }
  const af = `lowpass=f=3200,aecho=0.8:0.5:70:0.22,pan=stereo|c0=c0|c1=c0,afade=t=in:d=1,afade=t=out:st=${d - 1.5}:d=1.5,volume=3.2,alimiter=limit=0.9`;
  const tmp = `${out}.${process.pid}.tmp.m4a`;
  await ff.run(['-stream_loop', '-1', '-i', loop, '-t', String(d), '-af', af, '-c:a', 'aac', '-b:a', '128k', tmp]);
  fs.renameSync(tmp, out);
  return out;
}

module.exports = { pustaka, pilih, render, LISENSI_BAWAAN };
