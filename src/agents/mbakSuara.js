// Laras Wulandari — voice-over, musik bebas royalti, dan subtitle.
const fs = require('fs');
const path = require('path');
const ff = require('../ffmpeg');
const musik = require('../musik');
const { buatTts } = require('../providers/tts');

function waktuSrt(d) {
  const ms = Math.max(0, Math.round(d * 1000));
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  return `${h}:${m}:${s},${String(ms % 1000).padStart(3, '0')}`;
}

function bungkus(teks, maks) {
  const kata = String(teks).split(/\s+/).filter(Boolean);
  const baris = [];
  let cur = '';
  for (const k of kata) {
    if ((cur + ' ' + k).trim().length > maks && cur) { baris.push(cur); cur = k; } else cur = (cur + ' ' + k).trim();
  }
  if (cur) baris.push(cur);
  return baris;
}

/**
 * Bagi daftar kata menjadi n kelompok berurutan dengan kelompok terpanjang sekecil mungkin
 * (tidak ada kata yatim seperti "cm" atau "Selatan." sendirian). ukur(teks) = panjang kelompok.
 * jedaBonus: kelompok yang berakhir di tanda baca dianggap sedikit lebih pendek agar potongan mengikuti jeda kalimat.
 * Memutus tepat setelah angka ("40 | cm", "1–7 | April") dianggap lebih panjang agar angka tetap bersama satuannya.
 */
function bagiRata(kata, n, ukur = (s) => s.length, jedaBonus = 0) {
  const m = kata.length;
  n = Math.max(1, Math.min(n, m));
  if (n === 1) return [kata.join(' ')];
  const biaya = (i, j) => {
    const dasar = ukur(kata.slice(i, j).join(' '));
    if (j >= m) return dasar;
    if (/[.,!?;:]$/.test(kata[j - 1])) return dasar - jedaBonus;
    return /\d$/.test(kata[j - 1]) && /^\p{L}/u.test(kata[j]) ? dasar * 1.35 : dasar;
  };
  const f = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  const dari = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  f[0][0] = -Infinity;
  for (let k = 1; k <= n; k++) {
    for (let j = k; j <= m - (n - k); j++) {
      for (let i = k - 1; i < j; i++) {
        if (f[k - 1][i] === Infinity) continue;
        const v = Math.max(f[k - 1][i], biaya(i, j));
        if (v < f[k][j]) { f[k][j] = v; dari[k][j] = i; }
      }
    }
  }
  const hasil = [];
  let j = m;
  for (let k = n; k >= 1; k--) {
    const i = dari[k][j];
    hasil.unshift(kata.slice(i, j).join(' '));
    j = i;
  }
  return hasil;
}

/** Seperti bungkus(), dengan jumlah baris yang sama tetapi panjang baris dibuat serata mungkin. */
function bungkusSeimbang(teks, maks) {
  const n = bungkus(teks, maks).length;
  return n <= 1 ? bungkus(teks, maks) : bagiRata(String(teks).split(/\s+/).filter(Boolean), n);
}

// Pecah narasi satu adegan menjadi potongan subtitle (maks 2 baris), waktunya sebanding panjang teks.
// Kata dibagi rata antarpotongan dan antarbaris supaya tidak ada potongan berisi satu kata saja.
function pecahSubtitle(teks, mulai, durasi, maksBaris = 30) {
  const kata = String(teks).split(/\s+/).filter(Boolean);
  if (!kata.length) return [];
  let potong = [];
  for (let n = Math.ceil(bungkus(teks, maksBaris).length / 2); ; n++) {
    potong = bagiRata(kata, n, (s) => s.length, 4).map((g) => bungkusSeimbang(g, maksBaris));
    if (potong.every((p) => p.length <= 2) || n >= kata.length) break;
  }
  potong = potong.map((p) => p.join('\n'));
  const total = potong.reduce((s, p) => s + p.length, 0) || 1;
  let t = mulai;
  return potong.map((p) => {
    const d = (durasi * p.length) / total;
    const c = { mulai: +t.toFixed(2), selesai: +(t + d).toFixed(2), teks: p };
    t += d;
    return c;
  });
}

function buatSubtitle(cues) {
  return cues.map((c, i) => `${i + 1}\n${waktuSrt(c.mulai)} --> ${waktuSrt(c.selesai)}\n${c.teks}\n`).join('\n');
}

// transkripsi(video, teks): tanpa layanan speech-to-text, teks yang diberikan pengguna
// dibagi rata sepanjang durasi video.
function transkripsi(teks, durasi) {
  const kal = String(teks || '').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  if (!kal.length) return [];
  const total = kal.reduce((s, k) => s + k.length, 0);
  let t = 0;
  const cues = [];
  for (const k of kal) {
    const d = (durasi * k.length) / total;
    cues.push(...pecahSubtitle(k, t, d));
    t += d;
  }
  return cues;
}

/** buat_voiceover(naskah, suara) — naskah: [{no, narasi}] */
async function buatVoiceover(naskah, { bahasa = 'id', suara = '' } = {}, dir) {
  const tts = buatTts();
  fs.mkdirSync(dir, { recursive: true });
  const hasil = [];
  let karakter = 0;
  for (const a of naskah) {
    if (!a.narasi) continue;
    const out = path.join(dir, `vo_${a.no}.wav`);
    await tts.sintesis(a.narasi, { bahasa, suara }, out);
    const info = await ff.probe(out);
    karakter += a.narasi.length;
    hasil.push({ no: a.no, file: out, durasi: info.durasi });
  }
  return { segmen: hasil, demo: tts.demo, penyedia: tts.nama, karakter, biaya: tts.biaya('x'.repeat(karakter)), mataUang: tts.cfg.currency };
}

/** pilih_musik_bebas_royalti(suasana) */
function pilihMusikBebasRoyalti(suasana, gaya) {
  return musik.pilih(suasana, gaya);
}

module.exports = { buatVoiceover, pilihMusikBebasRoyalti, buatSubtitle, pecahSubtitle, transkripsi, bungkus, bungkusSeimbang, bagiRata, waktuSrt };
