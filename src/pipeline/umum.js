// Utilitas bersama pipeline: lokasi berkas proyek, jeda animasi, antrean render.
const fs = require('fs');
const path = require('path');
const db = require('../db');
const kantor = require('../kantor');
const { DATA_DIR } = require('../config');

// Jeda kecil agar animasi kantor sempat terlihat. STUDIO_PACE=0 untuk tes.
const PACE = process.env.STUDIO_PACE != null ? Number(process.env.STUDIO_PACE) : 1;
const jeda = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms * PACE)));
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

function dirProyek(id, sub = '') {
  const d = path.join(DATA_DIR, 'proyek', id, sub);
  fs.mkdirSync(d, { recursive: true });
  return d;
}
const abs = (rel) => (rel ? (path.isAbsolute(rel) ? rel : path.join(DATA_DIR, rel)) : null);
const rel = (file) => path.relative(DATA_DIR, file).split(path.sep).join('/');

function simpan(id, patch) {
  const p = db.update('proyek', id, patch);
  if (p) kantor.proyekBerubah(p);
  return p;
}

// Satu produksi berjalan dalam satu waktu; sisanya antre (tampil "antre" di Papan Tugas).
let antrean = Promise.resolve();
let jumlahAntre = 0;
function antreProduksi(fn) {
  jumlahAntre += 1;
  const jalan = antrean.then(fn, fn).finally(() => { jumlahAntre -= 1; });
  antrean = jalan.catch(() => {});
  return jalan;
}

// Penanda progres gabungan beberapa tahap (bobot) untuk proyek.
function pelacak(id, bobot) {
  const total = Object.values(bobot).reduce((a, b) => a + b, 0);
  const nilai = {};
  let terakhir = 0;
  return (tahap, frac, pesan) => {
    nilai[tahap] = Math.max(0, Math.min(1, frac));
    const prog = Object.entries(bobot).reduce((s, [k, w]) => s + w * (nilai[k] || 0), 0) / total;
    const pr = Math.round(prog * 100);
    if (pr !== terakhir || pesan) {
      terakhir = pr;
      simpan(id, pesan ? { progres: pr, pesan } : { progres: pr });
    }
  };
}

module.exports = { jeda, tidur, dirProyek, abs, rel, simpan, antreProduksi, pelacak, antreSaatIni: () => jumlahAntre };
